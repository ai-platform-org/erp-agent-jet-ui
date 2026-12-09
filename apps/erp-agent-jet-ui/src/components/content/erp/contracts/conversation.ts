export type Identifier = string;
export type MessageRole = "user" | "assistant";
export type ConversationStatus = "active" | "archived";
export type OperationStatus = "queued" | "running" | "awaiting_input" | "completed" | "failed" | "cancelled" | "expired";
export type InteractionInputType = "text" | "single_select" | "confirmation" | "multi_select" | "date" | "date_range" | "number" | "datetime";
export type InteractionAnswer = string | boolean | number | string[] | { start_date: string; end_date: string };

export interface Conversation {
  id: Identifier;
  title: string;
  status: ConversationStatus;
  created_at: string;
  updated_at: string;
}
export interface ConversationMessage {
  id: Identifier;
  conversation_id: Identifier;
  role: MessageRole;
  content: string;
  created_at: string;
  sequence: number;
}
export interface ContinuationProvenance {
  type: "result_continuation";
  source_operation_id: Identifier;
  source_result_id: Identifier;
  selected_record_ids: Identifier[];
}
export interface Operation {
  id: Identifier;
  conversation_id: Identifier;
  message_id: Identifier;
  status: OperationStatus;
  safe_error_code: string | null;
  continuation?: ContinuationProvenance | null;
  created_at: string;
  updated_at: string;
}
export interface InteractionOption { value: string; label: string }
export interface InteractionField {
  name: string;
  label: string;
  description?: string | null;
  input_type: InteractionInputType;
  required: boolean;
  min_length?: number | null;
  max_length: number;
  pattern?: string | null;
  validation_message?: string | null;
  options: InteractionOption[];
  minimum?: string | number | null;
  maximum?: string | number | null;
  minimum_inclusive?: boolean;
  maximum_inclusive?: boolean;
  precision?: number | null;
  integer_only?: boolean;
  min_selections?: number | null;
  max_selections?: number | null;
  minimum_date?: string | null;
  maximum_date?: string | null;
  minimum_datetime?: string | null;
  maximum_datetime?: string | null;
  timezone_policy?: "required" | "forbidden";
  range_start_inclusive?: boolean;
  range_end_inclusive?: boolean;
  allow_same_day_range?: boolean;
  default_value?: boolean | null;
}
export interface ConversationInteraction {
  id: Identifier;
  operation_id: Identifier;
  conversation_id: Identifier;
  contract_version: "1.0";
  title: string;
  message: string;
  fields: InteractionField[];
  status: "pending" | "answered" | "expired" | "cancelled";
  created_at: string;
  expires_at: string;
}
export interface ResultDisplayField {
  name: string;
  label: string;
  value: string;
  redacted: boolean;
  value_truncated: boolean;
  /** Approved catalog result-contract metadata; optional for legacy snapshots. */
  value_type?: "string" | "integer" | "decimal" | "boolean" | "date" | "datetime";
  semantic_type?: "generic" | "currency_code" | "unit_of_measure" | "decimal_amount" | "decimal_quantity";
  related_field?: string | null;
  display_order?: number;
  alignment?: "left" | "center" | "right";
  format_hint?: "text" | "integer" | "decimal" | "currency" | "quantity" | "boolean" | "date" | "datetime" | "currency_code" | "unit_of_measure";
  description?: string;
}
export interface ResultRecord {
  record_id: Identifier;
  record_type: "invoice" | "invoice_hold" | "po_receipt_match" | "catalog_query_row";
  display_fields: ResultDisplayField[];
  evidence_ids: Identifier[];
  query_id?: string | null;
  query_version?: string | null;
  row_index?: number | null;
}
export interface ResultEvidence {
  evidence_id: Identifier;
  source_category: string;
  source_ref: string;
  field_name?: string | null;
  display_value?: string | null;
  provenance?: string | null;
  query_id?: string | null;
  query_version?: string | null;
  catalog_release_id?: string | null;
  execution_id?: string | null;
  retrieved_at: string;
  row_index?: number | null;
  field_names: string[];
  scope_applied?: boolean | null;
  partial: boolean;
  truncated: boolean;
}
export type EvidenceValueRedaction = "redacted" | "not_redacted" | "unknown";
export interface EvidenceDetail {
  evidence_id: Identifier;
  source_category: string;
  source_ref: string;
  display_label: string | null;
  display_value: string | null;
  display_value_redaction: EvidenceValueRedaction;
  display_value_truncated: boolean;
  provenance: string | null;
  query_id: string | null;
  query_version: string | null;
  catalog_release_id: string | null;
  execution_id: string | null;
  manifest_sha256: string | null;
  retrieved_at: string;
  row_index: number | null;
  field_names: string[];
  scope_applied: boolean | null;
  partial: boolean;
  truncated: boolean;
}
export interface EvidenceDetailResponse {
  contract_version: "1.0";
  evidence: EvidenceDetail;
}
export interface InvestigationResultSnapshot {
  result_id: Identifier;
  schema_version: "1.0" | "1.1";
  operation_id: Identifier;
  investigation_id: Identifier;
  invoice_key: string;
  status: "complete" | "partial" | "insufficient_evidence" | "no_match" | "unavailable";
  summary: string;
  findings: Array<{ finding_id: string; kind: "finding" | "hypothesis" | "insufficient_evidence"; statement: string; evidence_ids: string[]; missing_information: string[] }>;
  records: ResultRecord[];
  records_truncated: boolean;
  evidence: ResultEvidence[];
  evidence_truncated: boolean;
  catalog_release_id?: string | null;
  query_sources: Array<{ query_id: string; query_version: string }>;
  confidence?: "low" | "medium" | "high" | null;
  requires_human_review: true;
  recommended_steps: Array<{ step_id: string; instruction: string; evidence_ids: string[] }>;
  missing_information: string[];
  created_at: string;
  content_sha256: string;
}
export interface ConversationSummaryResponse { contract_version: "1.0"; conversation: Conversation }
export interface ConversationListResponse { contract_version: string; conversations: Conversation[] }
export interface ConversationDetailResponse { contract_version: string; conversation: Conversation; messages: ConversationMessage[]; operations: Array<{ operation: Operation; assistant_message: ConversationMessage | null; pending_interaction: ConversationInteraction | null; result_id: Identifier | null }> }
export interface MessageSubmissionResponse { contract_version: "1.0"; message: ConversationMessage; operation: Operation; duplicate: boolean }
export interface ContinueFromResultRequest { result_id: Identifier; selected_record_ids: Identifier[]; instruction: string }
export interface OperationResponse {
  contract_version: "1.0";
  operation: Operation;
  assistant_message: ConversationMessage | null;
  pending_interaction: ConversationInteraction | null;
  result_id: Identifier | null;
}
export interface InvestigationResultResponse { contract_version: "1.0"; result: InvestigationResultSnapshot }
export interface InteractionResponse {
  contract_version: "1.0";
  interaction: ConversationInteraction;
  answer_message_id: Identifier;
  operation_status: OperationStatus;
  duplicate: boolean;
}
export interface APIError {
  error?: { code?: string; message?: string; request_id?: string };
  detail?: string;
}
