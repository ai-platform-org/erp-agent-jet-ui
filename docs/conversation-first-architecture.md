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
| POST | `/operations/{operation_id}/continuations` | Continue from selected records in a persisted result |

Message and interaction submissions require a unique `Idempotency-Key` header matching the backend's accepted format (8–128 characters; first character alphanumeric; remaining characters alphanumeric or `._:-`). The UI creates a fresh key per logical submission and retains it for retries of that same submission.

The client calls only the implemented, documented routes in this table; continuation is now part of the backend integration contract.

## 5. Typed interaction model

The existing backend input types are authoritative:

- `text`: bounded string input.
- `single_select`: one value selected from backend-supplied options.
- `confirmation`: boolean answer.
- `multi_select`: unique list of values from backend-supplied options.
- `date`: ISO `YYYY-MM-DD` string.
- `date_range`: `{start_date, end_date}` with an inclusive ordered range.
- `number`: finite JSON number, constrained by optional backend bounds.
- `datetime`: timezone-aware ISO-8601 timestamp.

The renderer reads each field's `name`, `label`, `description`, `required`, `max_length`, `input_type`, `options`, `minimum` and `maximum`. Browser validation improves usability; the backend validates every submitted value again. Unsupported input types fail closed and are never coerced into text.

## 6. Results and evidence

A result snapshot is not invoice-specific. The renderer supports the backend record types:

- `invoice`
- `invoice_hold`
- `po_receipt_match`
- `catalog_query_row`

Columns are derived from the union of each record's `display_fields` metadata (`name`, `label`, `value`, `redacted`, `value_truncated`). The UI preserves backend redaction and truncation indicators and never attempts to reconstruct hidden or truncated values.

Stable `record_id` is used for React/Preact identity. Evidence links resolve using evidence IDs through the operation-scoped evidence endpoint. Findings, result status, summary, query sources, partial/truncation state and human-review requirement remain visible.

## 7. Record selection and governed continuation

The result table exposes selection by stable `record_id`. The continuation request contains `result_id`, selected record IDs and a bounded follow-up instruction; it does not send record field values. The backend verifies that the source operation is completed, the result belongs to that operation and every selected ID exists in the persisted result. It rehydrates selected display fields and evidence references from the stored snapshot, applies a bounded context limit, and creates a new idempotent operation in the same conversation. Unknown, stale or cross-owner selections are rejected. The frontend clears selection when the result changes and never treats browser display values as authoritative.

## 8. Identity, security and deployment

For isolated local integration, the frontend may set `window.ERP_AGENT_CONFIG = { apiBaseUrl: "http://127.0.0.1:8000", authMode: "none" }` and omit the token provider. This must be paired with the backend loopback-only `EBS_LOCAL_AUTH_ENABLED=true` mock profile and an exact local CORS allowlist. This mode is not an authentication substitute for shared or production environments.


- Use an injectable `AccessTokenProvider`; never store long-lived credentials in source or local fixtures.
- The backend `PrincipalResolver` is the authority for subject and tenant identity. Default-deny remains the standard mode; the local bypass is explicitly gated and loopback-only.
- Do not trust identity headers or payload fields supplied by the browser.
- Configure backend CORS with explicit trusted origins; do not use wildcard origins with credentials.
- Use HTTPS outside local development.
- Do not log access tokens, raw sensitive result values or unredacted evidence.
- The actual identity provider integration is a deployment decision; this architecture does not assume a specific IdP.

## 9. Delivery milestones

### UI delivery 1 — existing backend contracts (implemented; user-reported build passed before continuation changes)

1. Retire simulation navigation, workbench, controller abstraction and synthetic fixtures.
2. Add typed API contracts and HTTP client for current conversation endpoints.
3. Add conversation list/create/open and persistent message composer.
4. Submit messages with idempotency keys and poll operation status.
5. Render current `text`, `single_select` and `confirmation` interactions; submit answers idempotently.
6. Render dynamic result records, findings, redaction/truncation and evidence.
7. Add error/loading/empty states and tests for transport, mapping and view state.

### Backend milestone — continuation + additional typed inputs (implemented on integration branch)

1. Add the idempotent `POST /operations/{operation_id}/continuations` contract.
2. Enforce owner, completed-operation, result linkage and selected-record membership checks.
3. Rehydrate bounded selected record context from the persisted result; do not accept client-supplied field values.
4. Extend typed interaction validation for `multi_select`, `date`, `date_range`, `number` and timezone-aware `datetime`.
5. Map catalog string, boolean, integer, decimal, date and timezone-aware datetime parameters to scalar, SQL-bindable interaction descriptors. Multi-select and date-range descriptors are supported by the transport/UI schema but are not generated from scalar catalog parameters until a governed query-binding contract exists.
6. Complete regression and integration verification before production rollout.

### UI delivery 2 — selection and expanded typed inputs (implemented on integration branch)

1. Add record selection keyed by backend `record_id`.
2. Add a continuation composer wired to the governed endpoint with a new idempotency key.
3. Add renderers for multi-select, date, date range, number and datetime inputs.
4. Clear stale selection on result changes and validate required typed values before submission.

### Acceptance

- UI data survives browser reload because conversation state is backend-persisted.
- All message/answer retries are idempotent.
- Cross-conversation and cross-principal data remain inaccessible.
- All UI results are backend-returned snapshots; no synthetic data is presented as live.
- Dynamic result fields and evidence work for all supported result record types.
- UI rejects unsupported interaction types rather than silently misrepresenting them.

## 10. Explicit non-goals

No simulation mode, mock invoice fixtures, browser-side SQL, direct Oracle connectivity, autonomous browser authorization, arbitrary tool dispatch, or client-side continuation based on record contents.
