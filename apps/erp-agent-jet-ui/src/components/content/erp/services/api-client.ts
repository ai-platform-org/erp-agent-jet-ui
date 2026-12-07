import type {
  APIError, ConversationDetailResponse, ConversationListResponse, ConversationSummaryResponse, InteractionAnswer, OperationLookupResponse,
  Identifier, InteractionResponse, InvestigationResultResponse, MessageSubmissionResponse, OperationResponse
} from "../contracts/conversation";

export interface AccessTokenProvider {
  getAccessToken(): Promise<string>;
}
export class ApiClientError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = "ApiClientError";
  }
}
export class ApiClient {
  private readonly baseUrl: string;
  constructor(baseUrl: string, private readonly tokens: AccessTokenProvider | null) {
    const normalized = baseUrl.trim().replace(/\/$/, "");
    if (!normalized) throw new Error("ERP_AGENT_API_BASE_URL is required.");
    this.baseUrl = normalized;
  }
  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (this.tokens) {
      const token = await this.tokens.getAccessToken();
      if (!token?.trim()) throw new ApiClientError("The access-token provider did not return a token.", 401);
      headers.set("Authorization", `Bearer ${token}`);
    }
    headers.set("Accept", "application/json");
    if (init.body !== undefined) headers.set("Content-Type", "application/json");
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    } catch (cause) {
      throw new ApiClientError(
        cause instanceof Error ? `Unable to reach the ERP Agent API: ${cause.message}` : "Unable to reach the ERP Agent API.",
        0
      );
    }
    if (!response.ok) {
      let payload: APIError | undefined;
      try { payload = await response.json() as APIError; } catch { /* response may not be JSON */ }
      throw new ApiClientError(
        payload?.error?.message ?? payload?.detail ?? `ERP Agent API request failed (${response.status}).`,
        response.status,
        payload?.error?.code
      );
    }
    if (response.status === 204) return undefined as T;
    return await response.json() as T;
  }
  createConversation(title = "New AP investigation"): Promise<ConversationSummaryResponse> {
    return this.request("/api/v1/conversations", { method: "POST", body: JSON.stringify({ title }) });
  }
  listConversations(limit = 50): Promise<ConversationListResponse> {
    return this.request(`/api/v1/conversations?limit=${limit}`);
  }
  getConversation(id: Identifier): Promise<ConversationDetailResponse> {
    return this.request(`/api/v1/conversations/${encodeURIComponent(id)}`);
  }
  submitMessage(id: Identifier, text: string, key: string): Promise<MessageSubmissionResponse> {
    return this.request(`/api/v1/conversations/${encodeURIComponent(id)}/messages`, {
      method: "POST", headers: { "Idempotency-Key": key }, body: JSON.stringify({ text })
    });
  }
  continueFromResult(operationId: Identifier, resultId: Identifier, selectedRecordIds: Identifier[], instruction: string, key: string): Promise<MessageSubmissionResponse> {
    return this.request(`/api/v1/operations/${encodeURIComponent(operationId)}/continuations`, {
      method: "POST", headers: { "Idempotency-Key": key },
      body: JSON.stringify({ result_id: resultId, selected_record_ids: selectedRecordIds, instruction })
    });
  }
  findOperationForMessage(messageId: Identifier): Promise<OperationLookupResponse> {
    return this.request(`/api/v1/messages/${encodeURIComponent(messageId)}/operation`);
  }
  getOperation(id: Identifier): Promise<OperationResponse> {
    return this.request(`/api/v1/operations/${encodeURIComponent(id)}`);
  }
  getResult(id: Identifier): Promise<InvestigationResultResponse> {
    return this.request(`/api/v1/operations/${encodeURIComponent(id)}/result`);
  }
  getEvidence(operationId: Identifier, evidenceId: Identifier): Promise<unknown> {
    return this.request(`/api/v1/operations/${encodeURIComponent(operationId)}/evidence/${encodeURIComponent(evidenceId)}`);
  }
  submitInteraction(operationId: Identifier, interactionId: Identifier, answers: Record<string, InteractionAnswer>, key: string): Promise<InteractionResponse> {
    return this.request(`/api/v1/operations/${encodeURIComponent(operationId)}/interactions/${encodeURIComponent(interactionId)}/responses`, {
      method: "POST", headers: { "Idempotency-Key": key }, body: JSON.stringify({ answers })
    });
  }
}
