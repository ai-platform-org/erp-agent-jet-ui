import { h } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type {
  Conversation, ConversationMessage, ConversationInteraction, InteractionField, InteractionAnswer,
  EvidenceDetail, InvestigationResultSnapshot, Operation, ResultDisplayField, ResultRecord
} from "./erp/contracts/conversation";
import { ApiClientError } from "./erp/services/api-client";
import { createApiClient } from "./erp/services/client-factory";
import { ConversationController } from "./erp/controller/conversation-controller";

type Section = "overview" | "conversations" | "invoices" | "investigations" | "evidence" | "settings";
type Props = Readonly<{ appName?: string }>;

const navigation: Array<{ id: Section; label: string; icon: string; group: string }> = [
  { id: "overview", label: "Overview", icon: "◫", group: "WORKSPACE" },
  { id: "conversations", label: "Conversations", icon: "▤", group: "WORKSPACE" },
  { id: "invoices", label: "Invoices", icon: "▧", group: "ORACLE PAYABLES" },
  { id: "investigations", label: "Investigations", icon: "⌕", group: "ORACLE PAYABLES" },
  { id: "evidence", label: "Evidence & execution", icon: "▥", group: "GOVERNANCE" },
  { id: "settings", label: "Settings", icon: "⚙", group: "ADMINISTRATION" }
];
const suggestions = [
  { icon: "▧", title: "Invoice status", description: "Find an invoice and review its current status.", prompt: "Help me investigate an AP invoice." },
  { icon: "✓", title: "Approval activity", description: "Understand approval progress and pending actions.", prompt: "Show me invoice approval activity." },
  { icon: "⌕", title: "Invoice holds", description: "Identify holds and review their supporting details.", prompt: "Help me investigate invoice holds." }
];
const isProcessing = (status: Operation["status"]) => status === "queued" || status === "running";

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div class="erp-page-heading"><div><div class="erp-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div></div>;
}
function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div class="erp-api-error" role="alert" aria-live="assertive"><span>{message}</span>{onRetry && <button type="button" class="erp-button erp-button-secondary" onClick={onRetry}>Retry</button>}</div>;
}
function OperationStatus({ operation }: { operation: Operation }) {
  return <div class="erp-operation-status" role="status" aria-live="polite" aria-label={`Operation status: ${operation.status.replaceAll("_", " ")}`}><span class={"erp-status-indicator " + operation.status} aria-hidden="true" /><strong>{operation.status.replaceAll("_", " ")}</strong></div>;
}
function InteractionRenderer({ interaction, busy, onSubmit }: { interaction: ConversationInteraction; busy: boolean; onSubmit: (answers: Record<string, InteractionAnswer>) => void }) {
  const [values, setValues] = useState<Record<string, InteractionAnswer | undefined>>({});
  const [validation, setValidation] = useState("");
  useEffect(() => {
    const defaults: Record<string, InteractionAnswer> = {};
    interaction.fields.forEach((field) => {
      if (field.input_type === "confirmation" && field.default_value !== undefined && field.default_value !== null) {
        defaults[field.name] = field.default_value;
      }
    });
    setValues(defaults);
    setValidation("");
  }, [interaction.id]);
  const update = (name: string, value: InteractionAnswer | undefined) => setValues((current) => ({ ...current, [name]: value }));
  const submit = (event: Event) => {
    event.preventDefault();
    const invalid = interaction.fields.find((field) => {
      const value = values[field.name];
      const empty = value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
      if (field.required && empty) return true;
      if (empty) return false;
      if (field.input_type === "text" && typeof value === "string") {
        if (value.length > field.max_length || (field.min_length != null && value.length < field.min_length)) return true;
        if (field.pattern) {
          try { if (!new RegExp(field.pattern).test(value) || !new RegExp("^(?:" + field.pattern + ")$").test(value)) return true; }
          catch { return true; }
        }
      }
      if (field.input_type === "number") {
        if (typeof value !== "number" || !Number.isFinite(value)) return true;
        if (field.integer_only && !Number.isInteger(value)) return true;
        if (field.minimum != null && (field.minimum_inclusive === false ? value <= Number(field.minimum) : value < Number(field.minimum))) return true;
        if (field.maximum != null && (field.maximum_inclusive === false ? value >= Number(field.maximum) : value > Number(field.maximum))) return true;
        if (field.precision != null && Math.max(0, (String(value).split(".")[1] || "").length) > field.precision) return true;
      }
      if (field.input_type === "date" && typeof value === "string") {
        if (field.minimum_date && value < field.minimum_date) return true;
        if (field.maximum_date && value > field.maximum_date) return true;
      }
      if (field.input_type === "datetime" && typeof value === "string") {
        const timestamp = Date.parse(value);
        if (!Number.isFinite(timestamp)) return true;
        if (field.minimum_datetime && timestamp < Date.parse(field.minimum_datetime)) return true;
        if (field.maximum_datetime && timestamp > Date.parse(field.maximum_datetime)) return true;
        if (field.timezone_policy === "required" && !/(Z|[+-]\\d{2}:?\\d{2})$/i.test(value)) return true;
        if (field.timezone_policy === "forbidden" && /(Z|[+-]\\d{2}:?\\d{2})$/i.test(value)) return true;
      }
      if (field.input_type === "date_range") {
        if (typeof value !== "object" || Array.isArray(value) || !value.start_date || !value.end_date) return true;
        if (field.allow_same_day_range === false ? value.start_date >= value.end_date : value.start_date > value.end_date) return true;
        if (field.minimum_date && value.start_date < field.minimum_date) return true;
        if (field.maximum_date && value.end_date > field.maximum_date) return true;
      }
      if (field.input_type === "multi_select" && Array.isArray(value)) {
        const allowed = new Set(field.options.map((option) => option.value));
        const min = field.min_selections ?? (field.required ? 1 : 0);
        const max = field.max_selections ?? 100;
        if (value.length < min || value.length > max || new Set(value).size !== value.length || value.some((item) => !allowed.has(item))) return true;
      }
      if (field.input_type === "single_select" && typeof value === "string" && !field.options.some((option) => option.value === value)) return true;
      if (field.input_type === "confirmation" && typeof value !== "boolean") return true;
      return false;
    });
    if (invalid) { setValidation(invalid.validation_message || `Check the value entered for: ${invalid.label}.`); return; }
    setValidation("");
    onSubmit(Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Record<string, InteractionAnswer>);
  };
  return <form class="erp-interaction-card" aria-labelledby={`interaction-title-${interaction.id}`} aria-busy={busy} onSubmit={submit}>
    <div class="erp-interaction-header"><span class="erp-interaction-icon" aria-hidden="true">?</span><div><strong id={`interaction-title-${interaction.id}`}>{interaction.title}</strong><p>{interaction.message}</p></div></div>
    {interaction.fields.map((field) => <InteractionFieldView key={field.name} field={field} value={values[field.name]} onChange={(value) => update(field.name, value)} />)}
    {validation && <div class="erp-api-error" role="alert" aria-live="assertive">{validation}</div>}
    <div class="erp-form-actions"><span>Requested by the ERP Agent</span><button class="erp-button erp-button-primary" type="submit" disabled={busy} aria-disabled={busy}>{busy ? "Submitting answers…" : "Submit answers"}</button></div>
  </form>;
}
function InteractionFieldView({ field, value, onChange }: { field: ConversationInteraction["fields"][number]; value: InteractionAnswer | undefined; onChange: (value: InteractionAnswer | undefined) => void }) {
  const id = "interaction-" + field.name;
  const range = typeof value === "object" && !Array.isArray(value) && value !== null ? value as { start_date: string; end_date: string } : undefined;
  const dateTimeValue = typeof value === "string" ? value.slice(0, 16) : "";
  return <div class="erp-interaction-field">
    <label class="erp-field-label" for={id}>{field.label}{field.required ? <span class="erp-required">Required</span> : <span class="erp-optional">Optional</span>}</label>
    {field.description && <small>{field.description}</small>}
    {field.input_type === "text" && <input id={id} type="text" minLength={field.min_length ?? undefined} maxLength={field.max_length} pattern={field.pattern ?? undefined} required={field.required} value={typeof value === "string" ? value : ""} onInput={(event) => onChange((event.currentTarget as HTMLInputElement).value)} />}
    {field.input_type === "single_select" && <select id={id} required={field.required} value={typeof value === "string" ? value : ""} onChange={(event) => onChange((event.currentTarget as HTMLSelectElement).value)}>
      <option value="">Select an option</option>{field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>}
    {field.input_type === "multi_select" && <><select id={id} multiple size={Math.min(6, Math.max(3, field.options.length))} value={Array.isArray(value) ? value : []} onChange={(event) => onChange(Array.from((event.currentTarget as HTMLSelectElement).selectedOptions).map((option) => option.value))}>
      {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select><small class="erp-field-hint">Select {field.min_selections ?? (field.required ? 1 : 0)}–{field.max_selections ?? 100} option(s).</small></>}
    {field.input_type === "confirmation" && <label class="erp-confirmation-input"><input id={id} type="checkbox" checked={value === true} onChange={(event) => onChange((event.currentTarget as HTMLInputElement).checked)} /> Confirm</label>}
    {field.input_type === "date" && <input id={id} type="date" required={field.required} min={field.minimum_date ?? undefined} max={field.maximum_date ?? undefined} value={typeof value === "string" ? value : ""} onChange={(event) => onChange((event.currentTarget as HTMLInputElement).value || undefined)} />}
    {field.input_type === "datetime" && <><input id={id} type="datetime-local" required={field.required} value={dateTimeValue} onChange={(event) => { const raw = (event.currentTarget as HTMLInputElement).value; onChange(raw ? (field.timezone_policy === "forbidden" ? raw : new Date(raw).toISOString()) : undefined); }} /><small class="erp-field-hint">Datetime values use ISO 8601 {field.timezone_policy === "forbidden" ? "without a timezone" : "with a timezone offset"}.</small></>}
    {field.input_type === "date_range" && <><div class="erp-date-range"><input aria-label={field.label + " start date"} type="date" required={field.required} min={field.minimum_date ?? undefined} max={field.maximum_date ?? undefined} value={range?.start_date ?? ""} onChange={(event) => onChange({ start_date: (event.currentTarget as HTMLInputElement).value, end_date: range?.end_date ?? "" })} /><input aria-label={field.label + " end date"} type="date" required={field.required} min={range?.start_date || field.minimum_date || undefined} max={field.maximum_date ?? undefined} value={range?.end_date ?? ""} onChange={(event) => onChange({ start_date: range?.start_date ?? "", end_date: (event.currentTarget as HTMLInputElement).value })} /></div><small class="erp-field-hint">Range boundaries: start {field.range_start_inclusive === false ? "exclusive" : "inclusive"}, end {field.range_end_inclusive === false ? "exclusive" : "inclusive"}{field.allow_same_day_range === false ? "; start and end must differ" : ""}.</small></>}
    {field.input_type === "number" && <input id={id} type="number" step={field.integer_only ? "1" : field.precision != null ? String(1 / Math.pow(10, field.precision)) : "any"} required={field.required} min={field.minimum == null ? undefined : field.minimum_inclusive === false ? Number(field.minimum) + Number.EPSILON : Number(field.minimum)} max={field.maximum == null ? undefined : field.maximum_inclusive === false ? Number(field.maximum) - Number.EPSILON : Number(field.maximum)} value={typeof value === "number" ? String(value) : ""} onChange={(event) => { const raw = (event.currentTarget as HTMLInputElement).value; onChange(raw === "" ? undefined : Number(raw)); }} />}
    {field.input_type === "number" && field.precision != null && <small class="erp-field-hint">Maximum {field.precision} decimal places.</small>}
  </div>;
}
function ResultsView({ result, operation, onEvidence, selectedRecordIds, onToggleRecord, continuationInstruction, onInstructionChange, onContinue, busy }: {
  result: InvestigationResultSnapshot; operation: Operation; onEvidence: (evidenceId: string) => void;
  selectedRecordIds: string[]; onToggleRecord: (recordId: string) => void;
  continuationInstruction: string; onInstructionChange: (value: string) => void;
  onContinue: () => void; busy: boolean;
}) {
  const [continuationExpanded, setContinuationExpanded] = useState(false);
  const [technicalDetailsExpanded, setTechnicalDetailsExpanded] = useState(false);
  useEffect(() => {
    setContinuationExpanded(false);
    setTechnicalDetailsExpanded(false);
  }, [result.result_id]);
  const columns = useMemo(() => {
    const fields = new Map<string, ResultDisplayField>();
    result.records.forEach((record) => record.display_fields.forEach((field) => {
      if (!fields.has(field.name)) fields.set(field.name, field);
    }));
    return Array.from(fields.values()).sort((left, right) =>
      (left.display_order ?? Number.MAX_SAFE_INTEGER) - (right.display_order ?? Number.MAX_SAFE_INTEGER)
    );
  }, [result]);
  return <section class="erp-result-card">
    <div class="erp-result-heading"><div><div class="erp-eyebrow">INVESTIGATION RESULT</div><h3>{result.summary}</h3></div><span class={"erp-result-status " + result.status}>{result.status.replaceAll("_", " ")}</span></div>
    {result.findings.map((finding) => <div class="erp-finding" key={finding.finding_id}><strong>{finding.kind.replaceAll("_", " ")}</strong><p>{finding.statement}</p>{finding.missing_information.length > 0 && <small>Missing: {finding.missing_information.join(", ")}</small>}</div>)}
    <div class="erp-result-actions" role="group" aria-label="Result actions">
      {result.records.length > 0 && <button type="button" class="erp-context-action erp-context-action-primary" aria-expanded={continuationExpanded} onClick={() => setContinuationExpanded((value) => !value)}>
        <span aria-hidden="true">↗</span>{continuationExpanded ? "Close record continuation" : "Continue with records"}
        {selectedRecordIds.length > 0 && <span class="erp-context-count">{selectedRecordIds.length}</span>}
      </button>}
      <button type="button" class="erp-context-action erp-context-action-secondary" aria-expanded={technicalDetailsExpanded} onClick={() => setTechnicalDetailsExpanded((value) => !value)}>
        <span aria-hidden="true">ⓘ</span>{technicalDetailsExpanded ? "Hide technical details" : "Technical details"}
      </button>
    </div>
    {technicalDetailsExpanded && <section class="erp-technical-details" aria-label="Technical details" aria-live="polite">
      <dl>
        <div><dt>Operation ID</dt><dd>{operation.id}</dd></div>
        <div><dt>Operation status</dt><dd>{operation.status.replaceAll("_", " ")}</dd></div>
        <div><dt>Operation created</dt><dd>{operation.created_at}</dd></div>
        <div><dt>Operation updated</dt><dd>{operation.updated_at}</dd></div>
        <div><dt>Safe error code</dt><dd>{operation.safe_error_code || "None"}</dd></div>
        {operation.continuation && <>
          <div><dt>Operation type</dt><dd>Continuation from investigation result</dd></div>
          <div><dt>Source operation</dt><dd>{operation.continuation.source_operation_id}</dd></div>
          <div><dt>Source result</dt><dd>{operation.continuation.source_result_id}</dd></div>
          <div><dt>Selected source records</dt><dd>{operation.continuation.selected_record_ids.join(", ")}</dd></div>
        </>}
        <div><dt>Result ID</dt><dd>{result.result_id}</dd></div>
        <div><dt>Investigation ID</dt><dd>{result.investigation_id}</dd></div>
        <div><dt>Schema version</dt><dd>{result.schema_version}</dd></div>
        <div><dt>Created</dt><dd>{result.created_at}</dd></div>
        <div><dt>Content SHA-256</dt><dd>{result.content_sha256}</dd></div>
        <div><dt>Catalog release</dt><dd>{result.catalog_release_id || "Not supplied"}</dd></div>
        <div><dt>Records / evidence</dt><dd>{result.records.length} / {result.evidence.length}</dd></div>
        <div><dt>Truncation</dt><dd>{result.records_truncated ? "Records truncated" : "Records complete"}; {result.evidence_truncated ? "evidence truncated" : "evidence complete"}</dd></div>
        <div><dt>Query sources</dt><dd>{result.query_sources.length ? result.query_sources.map((source) => source.query_id + "@" + source.query_version).join(", ") : "None"}</dd></div>
      </dl>
    </section>}
    {result.records.length > 0 && <>
      <div class="erp-result-meta">{result.records.length} records · {result.records_truncated ? "result truncated" : "complete record set"}{continuationExpanded ? ` · ${selectedRecordIds.length} selected` : ""}</div>
      <div class="erp-result-table-wrap"><table class="erp-result-table"><thead><tr>{continuationExpanded && <th>Select</th>}{columns.map((field) => <th key={field.name} class={"erp-result-align-" + (field.alignment ?? "left")} title={field.description || undefined}>{field.label}</th>)}<th>Evidence</th></tr></thead>
        <tbody>{result.records.map((record) => <ResultRow key={record.record_id} record={record} columns={columns} onEvidence={onEvidence} selectable={continuationExpanded} selected={selectedRecordIds.includes(record.record_id)} onToggle={() => onToggleRecord(record.record_id)} />)}</tbody></table></div>
      {continuationExpanded && <div class="erp-continuation-panel"><strong>Continue with selected records</strong><p>The backend revalidates selected records and reloads their details from this persisted result.</p>
        <textarea value={continuationInstruction} onInput={(event) => onInstructionChange((event.currentTarget as HTMLTextAreaElement).value)} rows={2} maxLength={2000} placeholder="What would you like the agent to investigate about these records?" />
        <button class="erp-button erp-button-primary" disabled={busy || selectedRecordIds.length === 0 || !continuationInstruction.trim()} onClick={onContinue}>{busy ? "Submitting…" : `Continue investigation (${selectedRecordIds.length})`}</button>
      </div>}
    </>}
    <div class="erp-evidence-list"><strong>Supporting evidence</strong>{result.evidence.map((item) => <button class="erp-evidence-link" key={item.evidence_id} onClick={() => onEvidence(item.evidence_id)}>{item.source_category} · {item.source_ref} <span>View →</span>{item.partial && <em>Partial</em>}{item.truncated && <em>Truncated</em>}</button>)}</div>
    <div class="erp-result-footer">Human review required · {result.confidence ? `Confidence: ${result.confidence}` : "Confidence not assigned"} · {result.query_sources.length} governed query source(s)</div>
  </section>;
}
function ResultRow({ record, columns, onEvidence, selectable, selected, onToggle }: { record: ResultRecord; columns: ResultDisplayField[]; onEvidence: (id: string) => void; selectable: boolean; selected: boolean; onToggle: () => void }) {
  const fields = new Map(record.display_fields.map((field) => [field.name, field]));
  return <tr>{selectable && <td><input type="checkbox" aria-label={`Select record ${record.record_id}`} checked={selected} onChange={onToggle} /></td>}{columns.map((column) => {
    const field = fields.get(column.name);
    return <td key={column.name} class={"erp-result-align-" + (field?.alignment ?? column.alignment ?? "left")}><DisplayValue field={field} recordFields={fields} /></td>;
  })}
    <td>{record.evidence_ids.map((id) => <button class="erp-inline-link" key={id} onClick={() => onEvidence(id)}>Evidence</button>)}</td></tr>;
}
function DisplayValue({ field, recordFields }: { field?: ResultDisplayField; recordFields: Map<string, ResultDisplayField> }) {
  if (!field) return <span class="erp-muted-value">—</span>;
  if (field.redacted) return <span class="erp-redacted" title="Value redacted by backend policy">Redacted</span>;
  let displayValue = field.value;
  if (field.format_hint === "currency" && field.related_field) {
    const currency = recordFields.get(field.related_field)?.value;
    const amount = Number(field.value);
    if (currency && /^[A-Z]{3}$/.test(currency) && Number.isFinite(amount)) {
      try {
        displayValue = new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
      } catch { /* Preserve the backend's canonical scalar when a runtime lacks the currency. */ }
    }
  } else if (["integer", "decimal", "quantity"].includes(field.format_hint ?? "") && field.value.trim() !== "") {
    const numeric = Number(field.value);
    if (Number.isFinite(numeric)) displayValue = new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(numeric);
  } else if (field.format_hint === "quantity" && field.related_field) {
    const unit = recordFields.get(field.related_field)?.value;
    if (unit && !recordFields.get(field.related_field)?.redacted) displayValue = `${displayValue} ${unit}`;
  } else if (field.format_hint === "boolean") {
    const normalized = field.value.trim().toLowerCase();
    if (["true", "1", "yes"].includes(normalized)) displayValue = "Yes";
    else if (["false", "0", "no"].includes(normalized)) displayValue = "No";
  }
  return <span>{displayValue}{field.value_truncated && <em class="erp-truncated" title="Value truncated by backend">… truncated</em>}</span>;
}

export function Content({ appName = "ERP Agent" }: Props) {
  const authMode = window.ERP_AGENT_CONFIG?.authMode ?? "required";
  const localAuthMode = authMode === "none";
  const [activeSection, setActiveSection] = useState<Section>("overview");
  const [prompt, setPrompt] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [client, setClient] = useState<ConversationController | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [interaction, setInteraction] = useState<ConversationInteraction | null>(null);
  const [result, setResult] = useState<InvestigationResultSnapshot | null>(null);
  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  const [continuationInstruction, setContinuationInstruction] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [evidenceDialog, setEvidenceDialog] = useState<{ id: string; payload: EvidenceDetail } | null>(null);
  const evidenceReturnFocusRef = useRef<HTMLElement | null>(null);
  const activeItem = useMemo(() => navigation.find((item) => item.id === activeSection), [activeSection]);
  const filteredConversations = useMemo(() => conversations.filter((item) => item.title.toLowerCase().includes(search.toLowerCase())), [conversations, search]);
  const latestAssistantMessageId = [...messages].reverse().find((message) => message.role === "assistant")?.id;
  useEffect(() => { setSelectedRecordIds([]); setContinuationInstruction(""); }, [result?.result_id]);
  useEffect(() => {
    if (!evidenceDialog && evidenceReturnFocusRef.current) {
      evidenceReturnFocusRef.current.focus();
      evidenceReturnFocusRef.current = null;
    }
  }, [evidenceDialog]);

  useEffect(() => {
    try { setClient(new ConversationController(createApiClient())); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "ERP Agent API configuration is unavailable."); }
  }, []);
  useEffect(() => {
    if (!client) return;
    let cancelled = false;
    setLoading(true);
    client.list().then((items) => { if (!cancelled) setConversations(items); })
      .catch((cause) => { if (!cancelled) setError(errorMessage(cause)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [client]);
  useEffect(() => {
    // awaiting_input is a suspended operation, not active work. Stop polling
    // until the user submits the pending interaction and the controller requeues it.
    if (!client || !operation || !isProcessing(operation.status)) return;
    let cancelled = false;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const state = await client.poll(operation.id);
        if (cancelled) return;
        setOperation(state.operation);
        setInteraction(state.interaction);
        if (state.assistant) setMessages((current) => mergeMessage(current, state.assistant!));
        if (state.result) setResult(state.result);
        if (isProcessing(state.operation.status)) timer = window.setTimeout(poll, 1500);
        else if (state.operation.status !== "completed" && state.operation.status !== "awaiting_input") {
          setError(`Operation ended with status: ${state.operation.status}.`);
        }
      } catch (cause) {
        if (!cancelled) { setError(errorMessage(cause)); timer = window.setTimeout(poll, 4000); }
      }
    };
    timer = window.setTimeout(poll, 800);
    return () => { cancelled = true; if (timer !== undefined) window.clearTimeout(timer); };
  }, [client, operation?.id, operation?.status]);

  const selectSection = (section: Section) => { setActiveSection(section); setSidebarOpen(false); };
  const openConversation = async (conversation: Conversation) => {
    if (!client) return;
    setLoading(true); setError(""); setResult(null); setOperation(null); setInteraction(null); setActiveConversation(null); setMessages([]);
    try {
      const loaded = await client.load(conversation.id);
      setActiveConversation(loaded.conversation);
      setMessages(loaded.messages);
      setOperation(loaded.latestOperation);
      setInteraction(loaded.interaction);
      setResult(loaded.result);
      setActiveSection("conversations");
      setSidebarOpen(false);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setLoading(false); }
  };
  const createConversation = async () => {
    if (!client) return;
    setLoading(true); setError("");
    try {
      const conversation = await client.create();
      setConversations((current) => [conversation, ...current]);
      setActiveConversation(conversation); setMessages([]); setOperation(null); setInteraction(null); setResult(null);
      setActiveSection("conversations");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setLoading(false); }
  };
  const submitPrompt = async (event: Event) => {
    event.preventDefault();
    const text = prompt.trim();
    if (!client || !text || submitting) return;
    setSubmitting(true); setError("");
    try {
      let conversation = activeConversation;
      if (!conversation) {
        conversation = await client.create();
        setConversations((current) => [conversation!, ...current]);
        setActiveConversation(conversation);
      }
      const submitted = await client.send(conversation.id, text);
      setMessages((current) => mergeMessage(current, submitted.message));
      setOperation(submitted.operation); setInteraction(null); setResult(null); setPrompt("");
      setConversations((current) => current.map((item) => item.id === conversation!.id
        ? { ...item, updated_at: submitted.message.created_at }
        : item).sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
      setActiveSection("conversations");
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setSubmitting(false); }
  };
  const submitAnswers = async (answers: Record<string, InteractionAnswer>) => {
    if (!client || !operation || !interaction) return;
    setSubmitting(true); setError("");
    try {
      await client.answer(operation.id, interaction.id, answers);
      setInteraction(null);
      setOperation({ ...operation, status: "queued", updated_at: new Date().toISOString() });
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setSubmitting(false); }
  };
  const toggleRecord = (recordId: string) => {
    if (selectedRecordIds.includes(recordId)) {
      setSelectedRecordIds((current) => current.filter((id) => id !== recordId));
      return;
    }
    if (selectedRecordIds.length >= 10) {
      setError("Select no more than 10 records for one continuation.");
      return;
    }
    setSelectedRecordIds((current) => [...current, recordId]);
  };
  const submitContinuation = async () => {
    if (!client || !operation || !result || !continuationInstruction.trim() || selectedRecordIds.length === 0 || submitting) return;
    setSubmitting(true); setError("");
    try {
      const submitted = await client.continueFromResult(operation.id, result.result_id, selectedRecordIds, continuationInstruction.trim());
      setMessages((current) => mergeMessage(current, submitted.message));
      setOperation(submitted.operation); setInteraction(null); setResult(null);
      setSelectedRecordIds([]); setContinuationInstruction("");
      setConversations((current) => current.map((item) => item.id === submitted.message.conversation_id
        ? { ...item, updated_at: submitted.message.created_at }
        : item).sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setSubmitting(false); }
  };
  const openEvidence = async (evidenceId: string) => {
    if (!client || !operation) return;
    evidenceReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    try { const response = await client.evidence(operation.id, evidenceId); setEvidenceDialog({ id: evidenceId, payload: response.evidence }); }
    catch (cause) { setError(errorMessage(cause)); }
  };
  const startSuggestion = (value: string) => { setPrompt(value); setActiveSection("conversations"); };

  return <div class="erp-shell">
    {sidebarOpen && <button class="erp-mobile-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <aside class={"erp-sidebar" + (sidebarOpen ? " erp-sidebar-open" : "")}>
      <div class="erp-brand"><div class="erp-brand-mark">E</div><div class="erp-brand-copy"><strong>{appName}</strong><span>ORACLE E-BUSINESS SUITE</span></div>
        <button class="erp-sidebar-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}>×</button></div>
      <div class="erp-workspace-picker"><div class="erp-workspace-avatar">AP</div><div><strong>Accounts Payable</strong><span>ERP workspace</span></div><span class="erp-picker-chevron">⌄</span></div>
      <nav class="erp-navigation" aria-label="Main navigation">
        {(["WORKSPACE", "ORACLE PAYABLES", "GOVERNANCE", "ADMINISTRATION"] as const).map((group) =>
          <div class="erp-nav-group" key={group}><div class="erp-nav-label">{group}</div>
            {navigation.filter((item) => item.group === group).map((item) => <button key={item.id} class={"erp-nav-item" + (activeSection === item.id ? " erp-nav-item-active" : "")}
              onClick={() => selectSection(item.id)} aria-current={activeSection === item.id ? "page" : undefined}>
              <span class="erp-nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
              {item.id === "conversations" && <span class="erp-nav-count">{conversations.length}</span>}
            </button>)}
          </div>)}
      </nav>
      <div class="erp-sidebar-bottom"><div class="erp-environment"><span class="erp-status-dot" /><div><strong>{client ? "API client configured" : "Integration required"}</strong><span>{client ? (localAuthMode ? "Local development mode" : "Authenticated API mode") : "Backend connection unavailable"}</span></div></div>
        <div class="erp-user"><div class="erp-user-avatar">EA</div><div class="erp-user-copy"><strong>{localAuthMode ? "Local developer" : "Authenticated user"}</strong><span>{localAuthMode ? "Fixed local development principal" : "Identity resolved by API"}</span></div></div></div>
    </aside>

    <main class="erp-main"><header class="erp-topbar"><div class="erp-topbar-left">
      <button class="erp-menu-toggle" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}>☰</button>
      <div class="erp-breadcrumb"><span>ERP Agent</span><span>/</span><strong>{activeItem?.label ?? "Overview"}</strong></div></div>
      <div class="erp-topbar-actions"><label class="erp-search"><span aria-hidden="true">⌕</span><input aria-label="Search conversations" value={search} onInput={(event) => setSearch((event.currentTarget as HTMLInputElement).value)} placeholder="Search conversations" /><kbd>⌘ K</kbd></label>
        <div class="erp-topbar-avatar" title="Authenticated user">EA</div></div></header>

      <div class="erp-content">
        {error && <ErrorNotice message={error} onRetry={() => { setError(""); if (client) client.list().then(setConversations).catch((cause) => setError(errorMessage(cause))); }} />}
        {activeSection === "overview" && <section class="erp-overview">
          <div class="erp-welcome"><div class="erp-welcome-copy"><div class="erp-eyebrow">ACCOUNTS PAYABLE WORKSPACE</div>
            <h1>Good work starts with<br /><span>the right questions.</span></h1>
            <p>Investigate invoices, understand approval activity and explore supporting evidence with your ERP Agent.</p></div>
            <div class="erp-welcome-art" aria-hidden="true"><div class="erp-art-orbit erp-art-orbit-one" /><div class="erp-art-orbit erp-art-orbit-two" />
              <div class="erp-art-core"><span>✧</span></div><div class="erp-art-chip erp-art-chip-one">AP</div><div class="erp-art-chip erp-art-chip-two">✓</div><div class="erp-art-chip erp-art-chip-three">⌕</div></div></div>
          <div class="erp-chat-card"><div class="erp-chat-card-heading"><div class="erp-agent-avatar">✧</div><div><strong>Ask your ERP Agent</strong><span>Start with a question in natural language</span></div><span class="erp-preview-pill">{localAuthMode ? "LOCAL MOCK API" : "CONNECTED API"}</span></div>
            <Composer prompt={prompt} setPrompt={setPrompt} onSubmit={submitPrompt} submitting={submitting} /></div>
          <div class="erp-section-intro"><div><h2>What would you like to do?</h2><p>Choose a starting point for your investigation.</p></div><span class="erp-section-note">SUGGESTED TASKS</span></div>
          <div class="erp-task-grid">{suggestions.map((item) => <button class="erp-task-card" key={item.title} onClick={() => startSuggestion(item.prompt)}>
            <span class="erp-task-icon">{item.icon}</span><strong>{item.title}</strong><span class="erp-task-description">{item.description}</span><span class="erp-task-arrow">Explore <b>→</b></span></button>)}</div>
          <div class="erp-notice"><span class="erp-notice-icon">i</span><p><strong>Backend governed execution</strong> — All investigation execution, identity, scope, results and evidence are owned by the authenticated FastAPI service.</p></div>
        </section>}

        {activeSection === "conversations" && <section class="erp-conversation-layout" aria-label="Conversation workspace">
          <aside class="erp-conversation-sidebar"><div class="erp-list-heading"><strong>Conversations</strong><button class="erp-button erp-button-primary" onClick={createConversation} disabled={!client || loading}>+ New</button></div>
            {filteredConversations.map((item) => <button class={"erp-conversation-item" + (item.id === activeConversation?.id ? " active" : "")} key={item.id} onClick={() => openConversation(item)}>
              <strong>{item.title}</strong><small>{formatTime(item.updated_at)}</small></button>)}
            {loading && <p class="erp-sidebar-empty" role="status" aria-live="polite">Loading conversations…</p>}
            {!loading && filteredConversations.length === 0 && <p class="erp-sidebar-empty">No conversations yet. Start with a message.</p>}
          </aside>
          <section class="erp-conversation-main"><div class="erp-conversation-title"><div><div class="erp-eyebrow">PERSISTENT WORKSPACE</div><h2>{activeConversation?.title ?? "Start a conversation"}</h2></div>
            {operation && <OperationStatus operation={operation} />}</div>
            <div class="erp-message-scroll" aria-label="Conversation messages" aria-busy={loading || submitting}>
              {messages.length === 0 && <div class="erp-empty-state"><div class="erp-empty-icon">✧</div><h2>Your conversation starts here</h2><p>Ask about an invoice, approval workflow or invoice hold. Your conversation is persisted by the backend.</p></div>}
              {messages.filter((message) => !(message.id === latestAssistantMessageId && message.role === "assistant" && result && normalizeMessageText(displayMessageContent(message.content)) === normalizeMessageText(result.summary))).map((message) => <div class={"erp-message erp-message-" + message.role} key={message.id}><div class="erp-message-avatar">{message.role === "assistant" ? "✧" : "You"}</div>
                <div><span class="erp-message-role">{message.role === "assistant" ? "ERP Agent" : "You"}</span><p>{displayMessageContent(message.content)}</p><time>{formatTime(message.created_at)}</time></div></div>)}
              {operation && isProcessing(operation.status) && <div class="erp-operation-wait" role="status" aria-live="polite"><span class="erp-loading-spinner" />The ERP Agent is processing this request…</div>}
              {operation && (operation.status === "failed" || operation.status === "expired" || operation.status === "cancelled") && <div class="erp-operation-terminal" role="alert"><strong>Investigation {operation.status.replaceAll("_", " ")}</strong><p>{operation.safe_error_code ? `Reference code: ${operation.safe_error_code}` : "The backend could not complete this operation."} Start a new message or return to the conversation history.</p></div>}
              {interaction && interaction.status === "pending" && <InteractionRenderer interaction={interaction} busy={submitting} onSubmit={submitAnswers} />}
              {result && operation && <ResultsView result={result} operation={operation} onEvidence={openEvidence} selectedRecordIds={selectedRecordIds} onToggleRecord={toggleRecord} continuationInstruction={continuationInstruction} onInstructionChange={setContinuationInstruction} onContinue={submitContinuation} busy={submitting} />}
            </div>
            <Composer prompt={prompt} setPrompt={setPrompt} onSubmit={submitPrompt} submitting={submitting} />
          </section>
        </section>}

        {activeSection !== "overview" && activeSection !== "conversations" && <EmptyWorkspace section={activeSection} onStart={() => selectSection("conversations")} />}
        {evidenceDialog && <div class="erp-dialog-scrim" role="presentation" onClick={() => setEvidenceDialog(null)}><section class="erp-evidence-dialog" role="dialog" aria-modal="true" aria-labelledby="erp-evidence-dialog-title" onKeyDown={(event) => {
            if (event.key === "Escape") { event.stopPropagation(); setEvidenceDialog(null); return; }
            if (event.key === "Tab") {
              const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
              const first = focusable[0];
              const last = focusable[focusable.length - 1];
              if (!first || !last) { event.preventDefault(); return; }
              if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
              else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }
          }} onClick={(event) => event.stopPropagation()}>
          <div class="erp-evidence-dialog-heading"><strong id="erp-evidence-dialog-title">Evidence detail</strong><button type="button" autoFocus onClick={() => setEvidenceDialog(null)} aria-label="Close evidence">×</button></div>
          <div class="erp-evidence-detail">
            <dl>
              <dt>Evidence ID</dt><dd>{evidenceDialog.payload.evidence_id}</dd>
              <dt>Source category</dt><dd>{evidenceDialog.payload.source_category}</dd>
              <dt>Source reference</dt><dd>{evidenceDialog.payload.source_ref}</dd>
              <dt>Display label</dt><dd>{evidenceDialog.payload.display_label ?? "Not provided by an approved display contract"}</dd>
              <dt>Display value</dt><dd>{evidenceDialog.payload.display_value_redaction === "redacted" ? "Redacted" : evidenceDialog.payload.display_value_redaction === "unknown" ? "Withheld — redaction status is unknown" : evidenceDialog.payload.display_value ?? "No display value available"}</dd>
              <dt>Redaction state</dt><dd>{evidenceDialog.payload.display_value_redaction.replaceAll("_", " ")}</dd>
              <dt>Provenance</dt><dd>{evidenceDialog.payload.provenance ?? "Not provided"}</dd>
              <dt>Query</dt><dd>{evidenceDialog.payload.query_id ? evidenceDialog.payload.query_id + " · " + evidenceDialog.payload.query_version : "Not applicable"}</dd>
              <dt>Catalog release</dt><dd>{evidenceDialog.payload.catalog_release_id ?? "Not available"}</dd>
              <dt>Execution</dt><dd>{evidenceDialog.payload.execution_id ?? "Not available"}</dd>
              <dt>Retrieved</dt><dd>{formatTime(evidenceDialog.payload.retrieved_at)}</dd>
              <dt>Row index</dt><dd>{evidenceDialog.payload.row_index ?? "Not applicable"}</dd>
              <dt>Fields</dt><dd>{evidenceDialog.payload.field_names.length ? evidenceDialog.payload.field_names.join(", ") : "Not available"}</dd>
              <dt>Scope applied</dt><dd>{evidenceDialog.payload.scope_applied === null ? "Unknown" : evidenceDialog.payload.scope_applied ? "Yes" : "No"}</dd>
            </dl>
            {(evidenceDialog.payload.partial || evidenceDialog.payload.truncated) && <p class="erp-evidence-warning" role="note">This evidence is partial or truncated. Do not treat it as a complete representation of the source.</p>}
          </div></section></div>}
      </div>
    </main>
  </div>;
}

function Composer({ prompt, setPrompt, onSubmit, submitting }: { prompt: string; setPrompt: (value: string) => void; onSubmit: (event: Event) => void; submitting: boolean }) {
  return <form class="erp-prompt-form" onSubmit={onSubmit}>
    <textarea value={prompt} disabled={submitting} aria-describedby="erp-composer-hint" onInput={(event) => setPrompt((event.currentTarget as HTMLTextAreaElement).value)}
      onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); onSubmit(event); } }}
      placeholder="For example, find invoice 12345 and explain its approval status…" rows={2} aria-label="Message the ERP Agent" />
    <div class="erp-prompt-footer"><span id="erp-composer-hint">Enter to send · Shift + Enter for a new line</span><button class="erp-send-button" type="submit" disabled={!prompt.trim() || submitting} aria-label="Send message">{submitting ? "…" : "↑"}</button></div>
  </form>;
}
function EmptyWorkspace({ section, onStart }: { section: Exclude<Section, "overview" | "conversations">; onStart: () => void }) {
  const views = {
    invoices: { eyebrow: "ORACLE PAYABLES", title: "Invoices", description: "Invoice records are shown within investigation results.", icon: "▧", detail: "Start or open a conversation to retrieve governed invoice query results." },
    investigations: { eyebrow: "ORACLE PAYABLES", title: "Investigations", description: "Track invoice investigations, clarifications and their outcomes.", icon: "⌕", detail: "Operation and investigation state are available in each conversation timeline." },
    evidence: { eyebrow: "GOVERNANCE", title: "Evidence & execution", description: "Review query provenance, execution details and supporting evidence.", icon: "▥", detail: "Evidence is linked directly from persisted result snapshots." },
    settings: { eyebrow: "ADMINISTRATION", title: "Settings", description: "Configure the ERP Agent workspace and its service connections.", icon: "⚙", detail: "API URL and token provider are supplied by the deployment environment." }
  };
  const item = views[section];
  return <section class="erp-section-page"><PageHeading eyebrow={item.eyebrow} title={item.title} description={item.description} />
    <div class="erp-empty-state"><div class="erp-empty-icon">{item.icon}</div><h2>Conversation-backed workspace</h2><p>{item.detail}</p>
      <button class="erp-button erp-button-primary" onClick={onStart}>Open conversations <span>→</span></button></div></section>;
}
function mergeMessage(current: ConversationMessage[], next: ConversationMessage): ConversationMessage[] {
  if (current.some((item) => item.id === next.id)) return current;
  return [...current, next].sort((a, b) => a.sequence - b.sequence);
}
function errorMessage(cause: unknown): string {
  if (cause instanceof ApiClientError) {
    if (cause.status === 401) return "Authentication is required. Configure a valid access-token provider and sign in.";
    if (cause.status === 403) return "You do not have permission to access this ERP Agent resource.";
    if (cause.status === 404) return "The requested conversation, operation or evidence is no longer available.";
    return cause.message;
  }
  return cause instanceof Error ? cause.message : "An unexpected ERP Agent API error occurred.";
}
function normalizeMessageText(content: string): string {
  return content.replace(/\\s+/g, " ").trim();
}
function displayMessageContent(content: string): string {
  const marker = "\nSelected records from persisted result ";
  const markerIndex = content.indexOf(marker);
  if (markerIndex < 0) return content;
  const prefix = content.slice(0, markerIndex);
  const match = prefix.match(/^Investigate invoice .+?\. Follow-up request: ([\s\S]+)$/);
  return match ? match[1] : prefix;
}
function formatTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}
