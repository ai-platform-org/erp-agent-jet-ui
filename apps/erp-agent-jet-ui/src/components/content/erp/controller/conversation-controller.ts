import type { Conversation, ConversationMessage, ConversationInteraction, Operation, InvestigationResultSnapshot, InteractionAnswer } from "../contracts/conversation";
import { ApiClient } from "../services/api-client";

export interface WorkspaceState {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  messages: ConversationMessage[];
  operation: Operation | null;
  interaction: ConversationInteraction | null;
  result: InvestigationResultSnapshot | null;
  loading: boolean;
  submitting: boolean;
  error: string | null;
}
export class ConversationController {
  constructor(private readonly api: ApiClient) {}
  async list(): Promise<Conversation[]> {
    return (await this.api.listConversations()).conversations;
  }
  async create(): Promise<Conversation> {
    return (await this.api.createConversation()).conversation;
  }
  async load(id: string): Promise<{ conversation: Conversation; messages: ConversationMessage[] }> {
    const result = await this.api.getConversation(id);
    return { conversation: result.conversation, messages: result.messages };
  }
  async send(conversationId: string, text: string): Promise<{ message: ConversationMessage; operation: Operation }> {
    const key = createIdempotencyKey();
    const response = await this.api.submitMessage(conversationId, text, key);
    return { message: response.message, operation: response.operation };
  }
  async continueFromResult(operationId: string, resultId: string, recordIds: string[], instruction: string): Promise<{ message: ConversationMessage; operation: Operation }> {
    const response = await this.api.continueFromResult(operationId, resultId, recordIds, instruction, createIdempotencyKey());
    return { message: response.message, operation: response.operation };
  }
  async poll(operationId: string): Promise<{ operation: Operation; assistant: ConversationMessage | null; interaction: ConversationInteraction | null; result: InvestigationResultSnapshot | null }> {
    const response = await this.api.getOperation(operationId);
    const result = response.result_id && response.operation.status === "completed"
      ? (await this.api.getResult(operationId)).result : null;
    return { operation: response.operation, assistant: response.assistant_message, interaction: response.pending_interaction, result };
  }
  async answer(operationId: string, interactionId: string, answers: Record<string, InteractionAnswer>): Promise<Operation> {
    await this.api.submitInteraction(operationId, interactionId, answers, createIdempotencyKey());
    return (await this.api.getOperation(operationId)).operation;
  }
  evidence(operationId: string, evidenceId: string): Promise<unknown> {
    return this.api.getEvidence(operationId, evidenceId);
  }
}
export function createIdempotencyKey(): string {
  const value = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  return `jet-${value}`;
}
