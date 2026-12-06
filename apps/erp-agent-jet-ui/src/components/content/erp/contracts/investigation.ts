export type SimulationStatus = "idle" | "clarification" | "results" | "continued";

export interface InvoiceRecord {
  invoiceId: string;
  invoiceNumber: string;
  supplier: string;
  supplierId: string;
  operatingUnit: string;
  operatingUnitId: string;
  invoiceDate: string;
  amount: number;
  currency: string;
  status: "Pending approval" | "Approved" | "On hold";
  description: string;
}

export interface ClarificationField {
  name: "operatingUnit" | "suppliers" | "invoiceNumber" | "fromDate" | "toDate";
  label: string;
  required: boolean;
  kind: "select" | "multi-select" | "text" | "date";
  options?: Array<{ label: string; value: string }>;
}

export interface InvestigationCriteria {
  operatingUnit: string;
  suppliers: string[];
  invoiceNumber: string;
  fromDate: string;
  toDate: string;
}

export interface SimulationResult {
  investigationId: string;
  records: InvoiceRecord[];
  summary: string;
}

export interface ContinuationResult {
  continuationId: string;
  selectedInvoiceIds: string[];
  summary: string;
  findings: Array<{ title: string; detail: string; severity: "info" | "warning" }>;
}
