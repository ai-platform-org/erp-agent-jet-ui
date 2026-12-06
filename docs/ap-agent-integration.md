# AP Agent Integration — Oracle JET Client

## Branch

This integration work is on branch erp-agent-jet-ui, created from phase2/application-shell. The simulation workbench and Oracle JET 16.1 application shell remain intact.

## Responsibility

This repository is the presentation client. It must not become a second AP agent implementation.

JET owns:
- Conversation, message, form, grid, evidence, and diagnostics presentation.
- Collection of user input and transient display state.
- Typed API client and safe transport/error handling.
- Accessibility, responsive behavior, navigation, and user feedback.

The backend owns:
- Authentication validation, user identity, roles, and trusted EBS scope.
- Conversation history, working context, memory, and operation lifecycle.
- Intent interpretation, clarification decisions, model reasoning, and tool calls.
- Catalog selection, query governance, Oracle access, evidence, continuation, audit, and diagnostics generation.

The browser must never call Oracle, a model endpoint, SQL, or agent tools directly.

## Architecture

~~~mermaid
flowchart TB
  USER[AP User] --> JET[Oracle JET 16.1]
  subgraph FRONTEND[erp-agent-jet-ui]
    JET --> SHELL[Application shell]
    JET --> CHAT[Conversation components]
    JET --> FORM[Generic interaction renderer]
    JET --> RESULT[Result and evidence renderer]
    JET --> TRACE[Diagnostics viewer]
    JET --> API[Typed REST client]
    SIM[Simulation adapter] --> PORT[Frontend service interface]
    API --> PORT
  end
  API -->|HTTPS JSON| FASTAPI[my-oracle-ebs-agent-poc FastAPI]
  FASTAPI --> STATE[Conversation and operation state]
  FASTAPI --> AGENT[AP Agent runtime]
  AGENT --> TOOLS[Governed AP tools and query engine]
  TOOLS --> EBS[(Oracle EBS)]
~~~

## Frontend design rules

1. Keep a narrow frontend service interface for conversation operations.
2. Simulation and REST adapters implement the same interface.
3. Components render backend-authored typed interaction descriptors; they do not infer AP business rules.
4. Backend operation state is authoritative. Local state is presentation-only.
5. Conversation reload must fetch state from the backend rather than rely on browser storage.
6. Diagnostics are loaded separately and only when the backend says they are available and the current user is authorized.
7. Do not persist access tokens or sensitive ERP data in local storage.
8. Do not retry non-idempotent message submissions without the same Idempotency-Key.

## Planned frontend modules

~~~text
src/components/content/erp/
  contracts/
    conversation.ts
    interaction.ts
    result.ts
  services/
    ap-agent-client.ts
    conversation-service.ts
    simulation-conversation-service.ts
  controller/
    conversation-controller.ts
  chat/
    conversation-workspace.tsx
    message-list.tsx
    message-composer.tsx
  interactions/
    interaction-renderer.tsx
  results/
    investigation-result.tsx
    evidence-panel.tsx
  diagnostics/
    operation-diagnostics.tsx
~~~

Names may be adjusted to fit existing component conventions. Avoid duplicating the simulation-specific invoice workbench while the generic conversation path is introduced.

## API coordination

The backend contract is maintained in my-oracle-ebs-agent-poc/docs/jet-ui-api-contract.md. The frontend must consume the published OpenAPI/schema artifacts rather than independently inventing payload fields. Keep contract version explicit.

## Integration sequence

1. Implement backend conversation contracts and durable repository.
2. Implement backend message/operation lifecycle and first mock-backed AP flow.
3. Add frontend REST adapter and API client tests.
4. Share generic conversation/interaction/result renderers between simulation and REST.
5. Add durable record selection and continuation.
6. Add authorized diagnostics viewer.
7. Add identity integration and deployment hardening.

## Non-goals

No frontend agent orchestration, SQL, direct Oracle access, arbitrary tool dispatch, semantic memory, vector DB, SSE in the first slice, or replacement of the Oracle JET framework.