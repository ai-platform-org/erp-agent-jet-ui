import { h } from "preact";
import { useMemo, useState } from "preact/hooks";
import type { ContinuationResult, InvestigationCriteria, InvoiceRecord, SimulationStatus } from "./contracts/investigation";
import { SimulationAdapter } from "./simulation/simulation-adapter";
import { InvestigationController } from "./controller/investigation-controller";

const controller = new InvestigationController(new SimulationAdapter());
const supplierOptions = [
  { label: "Acme Corporation", value: "SUP-1001" },
  { label: "Global Supplies Inc.", value: "SUP-1002" },
  { label: "ABC Technologies", value: "SUP-1003" },
  { label: "Northstar Components", value: "SUP-1004" },
  { label: "Summit Office Products", value: "SUP-1005" }
];
const unitOptions = [
  { label: "Vision Operations", value: "OU-204" },
  { label: "Vision Services", value: "OU-205" },
  { label: "US Business Group", value: "OU-206" }
];
const initialCriteria: InvestigationCriteria = { operatingUnit: "", suppliers: ["SUP-1001"], invoiceNumber: "", fromDate: "", toDate: "" };
const money = (amount: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);

export function SimulationWorkbench() {
  const [status, setStatus] = useState<SimulationStatus>("idle");
  const [query, setQuery] = useState("Find invoices pending approval for Acme Corporation.");
  const [criteria, setCriteria] = useState<InvestigationCriteria>(initialCriteria);
  const [records, setRecords] = useState<InvoiceRecord[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [instruction, setInstruction] = useState("Explain why these invoices are pending approval.");
  const [continuation, setContinuation] = useState<ContinuationResult | null>(null);
  const pageSize = 8;

  const filtered = useMemo(() => records.filter((record) => {
    const text = `${record.invoiceNumber} ${record.supplier} ${record.description}`.toLowerCase();
    return text.includes(search.toLowerCase()) && (statusFilter === "all" || record.status === statusFilter);
  }), [records, search, statusFilter]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const selectedRecords = records.filter((record) => selected.includes(record.invoiceId));
  const allVisibleSelected = visible.length > 0 && visible.every((record) => selected.includes(record.invoiceId));

  const updateCriteria = <K extends keyof InvestigationCriteria,>(key: K, value: InvestigationCriteria[K]) => {
    setCriteria((current) => ({ ...current, [key]: value }));
  };

  const begin = () => {
    if (!query.trim()) { setError("Enter an investigation question first."); return; }
    setError("");
    setContinuation(null);
    setStatus("clarification");
  };

  const runInvestigation = async (event: Event) => {
    event.preventDefault();
    if (!criteria.operatingUnit) { setError("Select an Operating Unit to continue."); return; }
    if (criteria.fromDate && criteria.toDate && criteria.fromDate > criteria.toDate) { setError("The start date must be on or before the end date."); return; }
    setBusy(true); setError("");
    try {
      const result = await controller.run(criteria);
      setRecords(result.records); setSelected([]); setPage(0); setSearch(""); setStatusFilter("all"); setStatus("results");
    } catch { setError("The simulation could not complete the investigation."); }
    finally { setBusy(false); }
  };

  const toggleRecord = (id: string) => setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const toggleVisible = () => setSelected((current) => allVisibleSelected
    ? current.filter((id) => !visible.some((record) => record.invoiceId === id))
    : Array.from(new Set([...current, ...visible.map((record) => record.invoiceId)])));

  const continueInvestigation = async (event: Event) => {
    event.preventDefault();
    if (!selectedRecords.length) { setError("Select at least one invoice record."); return; }
    if (!instruction.trim()) { setError("Enter a follow-up instruction."); return; }
    setBusy(true); setError("");
    try {
      const result = await controller.continue(selectedRecords, instruction.trim());
      setContinuation(result); setStatus("continued");
    } catch { setError("The simulated continuation failed."); }
    finally { setBusy(false); }
  };

  return <section class="erp-simulation">
    <div class="erp-sim-heading">
      <div><div class="erp-eyebrow">INTERACTIVE TEST ENVIRONMENT</div><h1>Investigation simulation</h1>
        <p>Exercise clarification, dynamic inputs, invoice browsing, multi-record selection and investigation continuation without connecting to Oracle EBS.</p></div>
      <span class="erp-sim-mode">● SIMULATION MODE</span>
    </div>

    <div class="erp-sim-steps">
      {(["idle", "clarification", "results", "continued"] as SimulationStatus[]).map((step, index) =>
        <div class={"erp-sim-step" + (status === step ? " active" : "") + ((["idle", "clarification", "results", "continued"].indexOf(status) > index) ? " complete" : "")} key={step}>
          <span>{index + 1}</span><b>{["Question", "Clarification", "Results & selection", "Continuation"][index]}</b>
        </div>
      )}
    </div>

    {status === "idle" && <div class="erp-sim-card">
      <div class="erp-sim-card-title"><span class="erp-sim-icon">✧</span><div><h2>Start an AP investigation</h2><p>Enter a natural-language request. The simulation will identify missing inputs.</p></div></div>
      <label class="erp-field-label" for="sim-query">Investigation request</label>
      <textarea id="sim-query" class="erp-sim-textarea" rows={3} value={query} onInput={(event) => setQuery((event.currentTarget as HTMLTextAreaElement).value)} />
      {error && <div class="erp-sim-error" role="alert">{error}</div>}
      <div class="erp-sim-actions"><button class="erp-button erp-button-primary" onClick={begin}>Analyze request <span>→</span></button></div>
    </div>}

    {status === "clarification" && <div class="erp-sim-card">
      <div class="erp-sim-card-title"><span class="erp-sim-icon">?</span><div><h2>Additional information required</h2><p>The simulated agent needs bind values before it can run the invoice search.</p></div><span class="erp-sim-required">INPUT REQUIRED</span></div>
      <div class="erp-sim-query"><span>YOUR REQUEST</span><p>{query}</p></div>
      <form onSubmit={runInvestigation}>
        <div class="erp-sim-form-grid">
          <div class="erp-sim-field"><label class="erp-field-label" for="sim-ou">Operating Unit <i>Required</i></label>
            <select id="sim-ou" value={criteria.operatingUnit} onChange={(event) => updateCriteria("operatingUnit", (event.currentTarget as HTMLSelectElement).value)}>
              <option value="">Select an Operating Unit</option>{unitOptions.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}
            </select><small>Single-value list of values (LOV)</small>
          </div>
          <div class="erp-sim-field"><div class="erp-field-label" id="sim-supplier-label">Suppliers <span>Optional · multi-select</span></div>
            <div class="erp-sim-multiselect" role="group" aria-labelledby="sim-supplier-label">
              {supplierOptions.map((item) => {
                const isSelected = criteria.suppliers.includes(item.value);
                return <button type="button" class={"erp-sim-multiselect-option" + (isSelected ? " selected" : "")} key={item.value}
                  aria-pressed={isSelected} onClick={() => updateCriteria("suppliers", isSelected
                    ? criteria.suppliers.filter((value) => value !== item.value)
                    : [...criteria.suppliers, item.value])}>
                  <span class="erp-sim-multiselect-check" aria-hidden="true">{isSelected ? "✓" : ""}</span>
                  <span>{item.label}</span>
                  {isSelected && <span class="erp-sim-multiselect-state">Selected</span>}
                </button>;
              })}
            </div>
            <small>Click a supplier to select it; click it again to remove it. Leave all unselected for all suppliers.</small>
          </div>
          <div class="erp-sim-field"><label class="erp-field-label" for="sim-invoice">Invoice number <span>Optional · free-form</span></label>
            <input id="sim-invoice" value={criteria.invoiceNumber} onInput={(event) => updateCriteria("invoiceNumber", (event.currentTarget as HTMLInputElement).value)} placeholder="e.g. INV-10021" /><small>Text bind variable; partial matches are supported.</small>
          </div>
          <div class="erp-sim-field"><label class="erp-field-label" for="sim-from">Invoice date from <span>Optional</span></label>
            <input id="sim-from" type="date" value={criteria.fromDate} onInput={(event) => updateCriteria("fromDate", (event.currentTarget as HTMLInputElement).value)} />
          </div>
          <div class="erp-sim-field"><label class="erp-field-label" for="sim-to">Invoice date to <span>Optional</span></label>
            <input id="sim-to" type="date" value={criteria.toDate} onInput={(event) => updateCriteria("toDate", (event.currentTarget as HTMLInputElement).value)} />
          </div>
        </div>
        {error && <div class="erp-sim-error" role="alert">{error}</div>}
        <div class="erp-sim-actions"><button type="button" class="erp-button erp-button-secondary" onClick={() => { setStatus("idle"); setError(""); }}>Back</button><button type="submit" class="erp-button erp-button-primary" disabled={busy}>{busy ? "Searching…" : "Run investigation →"}</button></div>
      </form>
    </div>}

    {(status === "results" || status === "continued") && <div class="erp-sim-card">
      <div class="erp-sim-card-title"><span class="erp-sim-icon">▤</span><div><h2>Invoice search results</h2><p>{records.length} synthetic invoice records returned by the simulation.</p></div><button class="erp-button erp-button-secondary erp-sim-reset" onClick={() => { setStatus("idle"); setSelected([]); setContinuation(null); }}>New simulation</button></div>
      <div class="erp-sim-toolbar"><input aria-label="Search invoice results" placeholder="Search invoice, supplier or description…" value={search} onInput={(event) => { setSearch((event.currentTarget as HTMLInputElement).value); setPage(0); }} />
        <select aria-label="Filter by invoice status" value={statusFilter} onChange={(event) => { setStatusFilter((event.currentTarget as HTMLSelectElement).value); setPage(0); }}>
          <option value="all">All statuses</option><option>Pending approval</option><option>Approved</option><option>On hold</option>
        </select>
      </div>
      <div class="erp-sim-table-wrap"><table class="erp-sim-table">
        <thead><tr><th><input type="checkbox" aria-label="Select all visible invoices" checked={allVisibleSelected} onChange={toggleVisible} /></th><th>Invoice</th><th>Supplier</th><th>Operating Unit</th><th>Invoice date</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>{visible.map((record) => <tr key={record.invoiceId} class={selected.includes(record.invoiceId) ? "selected" : ""}>
          <td><input type="checkbox" aria-label={"Select " + record.invoiceNumber} checked={selected.includes(record.invoiceId)} onChange={() => toggleRecord(record.invoiceId)} /></td>
          <td><strong>{record.invoiceNumber}</strong><small>{record.description}</small></td><td>{record.supplier}</td><td>{record.operatingUnit}</td><td>{record.invoiceDate}</td><td class="erp-sim-amount">{money(record.amount, record.currency)}</td>
          <td><span class={"erp-invoice-status " + record.status.toLowerCase().replace(/\s+/g, "-")}>{record.status}</span></td>
        </tr>)}
        {visible.length === 0 && <tr><td colSpan={7} class="erp-sim-no-results">No records match the current search and filters.</td></tr>}</tbody>
      </table></div>
      <div class="erp-sim-table-footer"><span>{filtered.length ? `Showing ${page * pageSize + 1}–${Math.min((page + 1) * pageSize, filtered.length)} of ${filtered.length}` : "0 results"} · {selected.length} selected across all pages</span>
        <div><button class="erp-button erp-button-secondary" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</button><span>Page {page + 1} of {pageCount}</span><button class="erp-button erp-button-secondary" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}>Next</button></div>
      </div>
      <div class="erp-sim-selection"><div><strong>{selected.length} invoice(s) selected</strong><p>Selection is retained when you search, filter or change pages.</p></div><button class="erp-button erp-button-secondary" disabled={!selected.length} onClick={() => setSelected([])}>Clear selection</button></div>
      {status === "results" && <form class="erp-sim-followup" onSubmit={continueInvestigation}>
        <label class="erp-field-label" for="sim-followup">Continue investigation with selected invoices</label>
        <textarea id="sim-followup" class="erp-sim-textarea" rows={2} value={instruction} onInput={(event) => setInstruction((event.currentTarget as HTMLTextAreaElement).value)} />
        {error && <div class="erp-sim-error" role="alert">{error}</div>}
        <div class="erp-sim-actions"><button class="erp-button erp-button-primary" type="submit" disabled={busy || selected.length === 0}>{busy ? "Continuing…" : `Continue with ${selected.length} selected →`}</button></div>
      </form>}
      {continuation && <div class="erp-sim-continuation">
        <div class="erp-sim-card-title"><span class="erp-sim-icon">✓</span><div><h2>Continuation completed (simulation)</h2><p>{continuation.summary}</p></div></div>
        <div class="erp-sim-findings">{continuation.findings.map((finding) => <div class="erp-sim-finding" key={finding.title}><span class={finding.severity === "warning" ? "warning" : ""}>{finding.severity === "warning" ? "!" : "i"}</span><div><strong>{finding.title}</strong><p>{finding.detail}</p></div></div>)}</div>
        <div class="erp-sim-provenance"><strong>Simulation provenance</strong><span>Continuation ID: {continuation.continuationId}</span><span>Selected record IDs: {continuation.selectedInvoiceIds.join(", ")}</span><span>No Oracle EBS connection or SQL execution occurred.</span></div>
      </div>}
    </div>}

    <div class="erp-sim-disclaimer"><strong>Simulation only.</strong> All suppliers, operating units, invoices, statuses and findings are synthetic fixtures. No Oracle EBS data is accessed and no database query is executed.</div>
  </section>;
}
