# JET API Client — Implementation Contract

## Source of truth

The backend API contract is maintained at my-oracle-ebs-agent-poc/docs/jet-ui-api-contract.md on branch feat/erp-agent-jet-ui-integration. Backend OpenAPI is authoritative. Do not copy or independently evolve schemas without contract coordination.

## Client responsibilities

- Read API base URL from environment/build configuration; never hardcode a developer machine URL.
- Use HTTPS outside local development.
- Attach the current identity token through a replaceable authentication provider.
- Generate one Idempotency-Key per logical message submission and reuse it for retries of that same submission.
- Propagate x-request-id when available and expose it in support diagnostics.
- Enforce request timeout and response-size limits.
- Map backend error codes to safe user messages; do not display raw response bodies or exception details.
- Cancel stale reads when a conversation changes.
- Poll long-running operation status with bounded exponential backoff and stop on terminal states.
- Never automatically retry a message POST with a new idempotency key.
- Never store credentials, raw invoice data, or conversation transcripts in local storage.

## Frontend service boundary

Components depend on a conversation service interface, not fetch calls. Implementations:
- REST service for FastAPI.
- Simulation service for deterministic local demonstration and UI tests.

Both return the same frontend domain contracts. Backend DTOs are mapped at the service boundary; UI components must not depend on transport-specific response details.

## Expected service operations

- createConversation()
- listConversations()
- getConversation(conversationId)
- submitMessage(conversationId, message, idempotencyKey)
- getOperation(operationId)
- continueInvestigation(investigationId, selectedRecordIds, instruction)
- getOperationDiagnostics(operationId)

Reference-data lookup methods are added when the backend endpoints are implemented.

## Acceptance tests

- Correct base URL and auth header behavior.
- Correlation ID propagation.
- Stable idempotency key on retry.
- Timeout, cancellation, network failure, 401/403, 404, 409, 422, 429, 5xx mapping.
- Bounded polling and terminal-state handling.
- No secret or sensitive payload logging.
- Simulation mode remains functional when backend is unavailable.
- Oracle JET build and existing simulation behavior remain unchanged.