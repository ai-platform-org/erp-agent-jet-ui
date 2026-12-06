import type { ContinuationResult, InvestigationCriteria, InvoiceRecord, SimulationResult } from "../contracts/investigation";

export interface InvestigationAdapter {
  investigate(criteria: InvestigationCriteria): Promise<SimulationResult>;
  continueWithSelection(records: InvoiceRecord[], instruction: string): Promise<ContinuationResult>;
}

/**
 * Orchestrates investigation operations independently of the transport.
 * The UI depends on this controller rather than a concrete simulation or REST adapter.
 */
export class InvestigationController {
  constructor(private readonly adapter: InvestigationAdapter) {}

  run(criteria: InvestigationCriteria): Promise<SimulationResult> {
    return this.adapter.investigate(criteria);
  }

  continue(records: InvoiceRecord[], instruction: string): Promise<ContinuationResult> {
    if (records.length === 0) {
      return Promise.reject(new Error("At least one invoice must be selected."));
    }
    if (!instruction.trim()) {
      return Promise.reject(new Error("A continuation instruction is required."));
    }
    return this.adapter.continueWithSelection(records, instruction.trim());
  }
}
