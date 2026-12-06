import type { ContinuationResult, InvestigationCriteria, InvoiceRecord, SimulationResult } from "../contracts/investigation";
import { mockInvoices } from "./mock-invoices";
import type { InvestigationAdapter } from "../controller/investigation-controller";

const wait = (milliseconds: number) => new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

export class SimulationAdapter implements InvestigationAdapter {
  async investigate(criteria: InvestigationCriteria): Promise<SimulationResult> {
    await wait(450);
    const records = mockInvoices.filter((invoice) => {
      const unitMatches = !criteria.operatingUnit || invoice.operatingUnitId === criteria.operatingUnit;
      const supplierMatches = criteria.suppliers.length === 0 || criteria.suppliers.includes(invoice.supplierId);
      const numberMatches = !criteria.invoiceNumber || invoice.invoiceNumber.toLowerCase().includes(criteria.invoiceNumber.toLowerCase());
      const fromMatches = !criteria.fromDate || invoice.invoiceDate >= criteria.fromDate;
      const toMatches = !criteria.toDate || invoice.invoiceDate <= criteria.toDate;
      return unitMatches && supplierMatches && numberMatches && fromMatches && toMatches;
    });
    return {
      investigationId: `SIM-${Date.now()}`,
      records,
      summary: `The simulation returned ${records.length} invoice record(s). These are synthetic records, not Oracle EBS data.`
    };
  }

  async continueWithSelection(records: InvoiceRecord[], instruction: string): Promise<ContinuationResult> {
    await wait(400);
    return {
      continuationId: `SIM-CONT-${Date.now()}`,
      selectedInvoiceIds: records.map((record) => record.invoiceId),
      summary: `Simulated continuation for ${records.length} selected invoice(s): “${instruction}”`,
      findings: [
        { title: "Approval routing review", detail: "The selected records would be checked against approval workflow history and current approver assignments.", severity: "info" },
        { title: "Supporting evidence", detail: "The live service would return evidence references and execution provenance. No database query was executed in this simulation.", severity: "warning" }
      ]
    };
  }
}
