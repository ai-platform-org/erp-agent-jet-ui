# Conversation-First Oracle EBS Agent UI Architecture

**Status:** Approved  
**Application:** `apps/erp-agent-jet-ui`  
**Frontend:** Oracle JET 16.1 VDOM, Preact, TypeScript 5.3  
**Backend:** `ai-platform-org/my-oracle-ebs-agent-poc`, conversation API v1

## 1. Architectural decision

The ERP Agent is a conversation-first application. A persistent backend conversation is the primary unit of user work. The UI presents user messages, assistant responses, pending typed interactions, operation progress, structured query results and evidence as a single coherent timeline.

The synthetic simulation workbench, mock invoice fixtures, simulation adapter and simulation navigation are retired. There is no simulation product mode and no frontend-only substitute for backend execution.

The JET application is a thin client. It does not contain EBS SQL, database credentials, Oracle connection logic, tool dispatch, trusted ERP scope derivation or business-rule execution. Those responsibilities remain in the FastAPI backend.

## 2. System context and trust boundaries

```mermaid
flowchart LR
  U[ERP user] --> J[Oracle JET conversation UI]
  J -->|HTTPS + access token| API[FastAPI conversation API]
  API --> ID[Principal resolver]
  API --> CS[Conversation service]
  CS --> DB[(Conversation / operation / result / evidence persistence)]
  CS --> W[Operation worker]
  W --> AP[AP investigator + governed catalog]
  AP --> EBS[(Oracle E-Business Suite)]
  API --> J
```

The browser is untrusted. It may submit message text, typed answers and opaque identifiers, but never trusted identity, tenant scope, operating-unit authorization or evidence values. The backend resolves the authenticated principal and rehydrates persisted records. Browser-provided record contents are not evidence.

## 3. Frontend module boundaries

The implementation should follow the existing Oracle JET VDOM conventions and avoid unnecessary abstraction. Responsibilities are:

| Area | Responsibility |
|---|---|
| `contracts/` | Strict TypeScript representations of backend v1 response/request contracts |
| `services/` | HTTP transport, conversation endpoints, operations, results and evidence |
| `auth/` | Injected access-token provider; no hard-coded identity or token |
| `controller/` | Coordinates conversation lifecycle, polling, interaction submission and error state |
| `conversation/` | Conversation navigation, message timeline, composer and operation status |
| `interactions/` | Metadata-driven renderer for backend-declared input fields |
| `results/` | Dynamic record table, result summaries, redaction/truncation and evidence links |

Components render from API metadata. They must not infer field meaning from labels or assume every result is an invoice.

## 4. Existing backend API contract (first delivery)

Base path: `/api/v1`.

| Method | Path | UI purpose |
|---|---|---|
| POST | `/conversations` | Create a persistent conversation |
| GET | `/conversations` | List the user's conversations |
| GET | `/conversations/{conversation_id}` | Load conversation and ordered messages |
| POST | `/conversations/{conversation_id}/messages` | Submit user message and enqueue operation |
| GET | `/operations/{operation_id}` | Poll status, assistant message, pending interaction and result ID |
| GET | `/operations/{operation_id}/result` | Retrieve structured result snapshot |
| GET | `/operations/{operation_id}/evidence/{evidence_id}` | Retrieve a single evidence item |
| POST | `/operations/{operation_id}/interactions/{interaction_id}/responses` | Submit typed clarification answers |

Message and interaction submissions require a unique `Idempotency-Key` header matching the backend's accepted format (8–128 characters; first character alphanumeric; remaining characters alphanumeric or `._:-`). The UI creates a fresh key per logical submission and retains it for retries of that same submission.

The first delivery uses only these existing contracts. No client call is made to a proposed route.

## 5. Typed interaction model

The existing backend input types are authoritative:

- `text`: bounded string input.
- `single_select`: one value selected from backend-supplied options.
- `confirmation`: boolean answer.

The renderer reads each field's `name`, `label`, `description`, `required`, `max_length`, `input_type` and `options`. Required-field validation is performed in the browser for usability and remains enforced by the backend. Unsupported future input types fail closed with a clear message; the client must not coerce them into text.

### Deferred backend contract extension

A subsequent backend milestone may add `multi_select`, `date`, `date_range` and `number`. This requires coordinated changes to Pydantic schemas, field validation, stored answer serialization, worker resumption, persistence migrations as needed, API tests and the OpenAPI contract. The UI should add renderers only after the backend publishes and validates those types.

## 6. Results and evidence

A result snapshot is not invoice-specific. The renderer supports the backend record types:

- `invoice`
- `invoice_hold`
- `po_receipt_match`
- `catalog_query_row`

Columns are derived from the union of each record's `display_fields` metadata (`name`, `label`, `value`, `redacted`, `value_truncated`). The UI preserves backend redaction and truncation indicators and never attempts to reconstruct hidden or truncated values.

Stable `record_id` is used for React/Preact identity. Evidence links resolve using evidence IDs through the operation-scoped evidence endpoint. Findings, result status, summary, query sources, partial/truncation state and human-review requirement remain visible.

## 7. Record selection and governed continuation

Record selection is a first-class future capability, but it is not enabled in the initial frontend delivery because the current result contract does not include an explicit selectable capability and the backend has no continuation endpoint.

The next backend milestone must define and implement a governed continuation request containing source operation ID, result ID, selected record IDs and a follow-up instruction. The backend must verify conversation ownership, operation/result relationship and that every selected record ID exists in that persisted result. It must rehydrate the records and evidence itself; client-submitted values are never trusted. Continuation must use idempotency protection and create a new operation in the same conversation.

Only after that contract lands should the UI expose selectable rows and a continuation composer. Selection state must be keyed by stable record IDs and survive sorting, filtering and pagination; stale selections must be revalidated when the source result changes.

## 8. Identity, security and deployment

- Use an injectable `AccessTokenProvider`; never store long-lived credentials in source or local fixtures.
- The backend `PrincipalResolver` is the authority for subject and tenant identity. Default-deny behavior remains.
- Do not trust identity headers or payload fields supplied by the browser.
- Configure backend CORS with explicit trusted origins; do not use wildcard origins with credentials.
- Use HTTPS outside local development.
- Do not log access tokens, raw sensitive result values or unredacted evidence.
- The actual identity provider integration is a deployment decision; this architecture does not assume a specific IdP.

## 9. Delivery milestones

### UI delivery 1 — existing backend contracts

1. Retire simulation navigation, workbench, controller abstraction and synthetic fixtures.
2. Add typed API contracts and HTTP client for current conversation endpoints.
3. Add conversation list/create/open and persistent message composer.
4. Submit messages with idempotency keys and poll operation status.
5. Render current `text`, `single_select` and `confirmation` interactions; submit answers idempotently.
6. Render dynamic result records, findings, redaction/truncation and evidence.
7. Add error/loading/empty states and tests for transport, mapping and view state.

### Backend milestone — continuation + additional typed inputs

1. Define a versioned continuation request/response contract and idempotent route.
2. Enforce ownership, operation/result linkage and record membership server-side.
3. Rehydrate selected records/evidence from persisted result artifacts.
4. Expand typed interaction input values with `multi_select`, `date`, `date_range` and `number`; validate and persist native types safely.
5. Add migration, service, worker-resumption, API and integration tests.
6. Publish updated OpenAPI and contract examples.

### UI delivery 2 — selection and expanded typed inputs

1. Enable record selection only where backend marks records selectable.
2. Add selected-record continuation UX wired to the governed endpoint.
3. Add renderers and validation for the newly supported backend input types.
4. Revalidate selection and pending-interaction state against refreshed API data.

### Acceptance

- UI data survives browser reload because conversation state is backend-persisted.
- All message/answer retries are idempotent.
- Cross-conversation and cross-principal data remain inaccessible.
- All UI results are backend-returned snapshots; no synthetic data is presented as live.
- Dynamic result fields and evidence work for all supported result record types.
- UI rejects unsupported interaction types rather than silently misrepresenting them.

## 10. Explicit non-goals

No simulation mode, mock invoice fixtures, browser-side SQL, direct Oracle connectivity, autonomous browser authorization, arbitrary tool dispatch, or client-side continuation based on record contents.
