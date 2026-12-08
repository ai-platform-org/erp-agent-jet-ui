# Frontend Phase 3 — Backend Requirements Backlog

**Frontend repository:** `ai-platform-org/erp-agent-jet-ui`  
**Backend owner repository:** `ai-platform-org/my-oracle-ebs-agent-poc`  
**Scope:** Backend requirements discovered while implementing UI Phases 3.0–3.5. This register is maintained in the frontend repository. No backend source code is changed here.

## Status definitions

- **Required** — confirmed frontend blocker or material contract gap.
- **Needs confirmation** — the published contract does not prove whether the backend already supplies the capability.
- **Ready for backend refinement** — requirement and acceptance criteria are sufficiently specified.
- **Closed** — verified in the backend branch and its published API contract.
- **In progress** — implementation is underway; acceptance and regression verification remain pending.

## Backlog summary

| ID | Phase | Requirement | Priority | Status |
|---|---|---|---|---|
| BE-3.0-01 | 3.0 | Operation/message linkage in conversation detail | P0 | Closed |
| BE-3.0-02 | 3.0 | Stable auth-mode/capability discovery or explicit deployment contract | P2 | Needs confirmation |
| BE-3.1-01 | 3.1 | Complete operation history per conversation | P0 | Closed |
| BE-3.1-02 | 3.1 | Authoritative polling/retry guidance | P2 | Needs confirmation |
| BE-3.2-01 | 3.2 | Complete declarative input validation metadata | P1 | Closed |
| BE-3.3-01 | 3.3 | Generic result presentation metadata for catalog rows | P1 | In progress |
| BE-3.3-02 | 3.3 | Versioned evidence detail display contract | P1 | Needs confirmation |
| BE-3.4-01 | 3.4 | Continuation provenance/linkage in operation response | P1 | Needs confirmation |
| BE-3.5-01 | 3.5 | Complete conversation rehydration payload | P0 | Closed |
| BE-3.5-02 | 3.5 | Bounded history/result pagination and truncation indicators | P1 | Needs confirmation |

---

## Detailed requirements

### BE-3.0-01 — Operation/message linkage in conversation detail

**Problem:** Current JET conversation reload returns messages only. The UI cannot reliably map a persisted user message to its operation. Inferring the operation from the latest user message is unsafe when an operation can be queued, retried, resumed, or continued.

**Preferred contract:** Extend `GET /api/v1/conversations/{conversation_id}` additively with a bounded `operations` collection, each containing:
- operation ID and status;
- originating `message_id`;
- creation/update timestamps;
- optional result ID;
- pending interaction reference or descriptor;
- parent/source operation and result references for continuations.

An alternative is a dedicated owner-scoped operation lookup by message ID, but the operations collection is preferable because it avoids one request per message.

**Security:** Derive ownership from the authenticated principal and conversation; IDs are not credentials. Inaccessible resources must not disclose existence.

**Acceptance:** Given a conversation detail response, JET can deterministically associate every operation with its originating message and restore the latest active, awaiting-input, or completed operation without guessing from message ordering.

**State:** Required; ready for backend refinement.


### BE-3.0-04 — Operation lookup response shape and route commitment

The frontend has provisionally typed the lookup as `GET /api/v1/messages/{message_id}/operation` returning `{ contract_version: "1.0", operation: Operation }`. Backend owner must either implement this exact contract or publish an equivalent operation collection in conversation detail. Do not implement both paths redundantly. The selected contract must be reflected in OpenAPI and exercised by owner-isolation, message-without-operation, operation lifecycle and conversation reload tests.

### BE-3.0-02 — Auth-mode/capability discovery

Document the supported deployment bootstrap contract, including required auth mode and whether a non-sensitive health/capability route exists. The browser must not infer auth mode from 401/403 responses. No secrets or principal identity may be exposed.

### BE-3.1-01 — Complete operation history per conversation

Provide all owner-visible operations in deterministic order, bounded by a documented limit/cursor. Include status, message linkage, optional result ID, and safe operation error code. This enables a true conversation timeline instead of a single mutable “current operation”.

**Acceptance:** Reopening a conversation can restore any operation and its associated result/interaction when supported by retention policy.

**State:** Required; ready for backend refinement.

### BE-3.1-02 — Polling and retry semantics

Document supported polling cadence, terminal and nonterminal statuses, whether status responses are cacheable, transient error handling, and optional `retry_after_seconds`. Backend remains lifecycle authority; JET must not assume work is complete based solely on elapsed time.

### BE-3.2-01 — Declarative interaction validation metadata

Confirm/add schema metadata for:
- text: min/max length, pattern and safe validation message;
- number: integer/decimal precision, min/max, inclusive/exclusive semantics;
- date/datetime: ISO representation, timezone policy and allowed bounds;
- multi-select: minimum/maximum selections and option membership rules;
- date range: start/end semantics, ordering and inclusive boundary rules;
- confirmation: boolean semantics and explicit default, if any.

All rules must be declarative data. Do not return HTML, executable validators, scripts, arbitrary component names or UI code. Server-side validation remains authoritative.

### BE-3.3-01 — Generic result presentation metadata

Confirm/add a versioned display schema for any governed catalog query-row record:
- stable field key and approved display label;
- data/format hint (date, datetime, currency, decimal, integer, boolean, text);
- stable ordering and optional alignment;
- record type, record ID and optional display title;
- explicit truncation, partial-result and paging metadata;
- redaction state and safe placeholder behavior.

Backend policy exclusively determines which fields are exposable. JET must not derive exposure policy from query metadata or field names.

### BE-3.3-02 — Evidence detail response

Specify a versioned evidence detail DTO with safe display metadata, provenance, source/query identity, retrieval time, and partial/truncated/redacted indicators. Exclude SQL text, bind values, credentials, raw provider payloads, hidden reasoning, stack traces and sensitive ERP data.

### BE-3.4-01 — Continuation provenance/linkage

Confirm the continuation response and subsequent operation representation carry:
- conversation ID;
- new operation ID and originating user-message ID;
- source operation ID and source result ID;
- selected record IDs only as safe metadata, if needed for display;
- continuation relationship/type.

The UI must display the user's instruction rather than internal server-composed context. Backend must continue to rehydrate record values from persisted results and enforce ownership/membership/scope.

### BE-3.5-01 — Complete conversation rehydration

Conversation detail must supply sufficient owner-scoped references to reconstruct:
- ordered messages;
- associated operations and their lifecycle states;
- pending interaction descriptors;
- completed result IDs and result availability;
- continuation source relationships.

The UI can then restore from backend state after reload without using browser storage as an authority.

### BE-3.5-02 — Bounded history and result pagination

Document maximum messages, operations, records and evidence per response. Where data is truncated, include explicit flags and pagination/cursor semantics so the UI can avoid describing a partial view as complete.

---

## Frontend implementation notes

- The current UI already uses the conversation, message, interaction, operation, result, evidence and continuation routes described in the API contract.
- The current operation reload gap is the main blocker to fully meeting conversation-first state restoration.
- Frontend-only improvements must not invent new backend routes or relax server-side validation.
- Use mock mode only for explicitly labeled development and automated tests; never represent mock records as live ERP data.

## Change log

### 2026-12-07 — Initial backlog

Created during Phase 3 UI branch inspection. Confirmed message-only conversation detail does not provide a deterministic operation mapping in the published contract. Added follow-up requirements for operation history and complete reload restoration.

### 2026-12-07 — UI implementation review

Reviewed current API client, controller, interaction renderer, result/evidence renderer and continuation flow. Confirmed that the UI can submit and poll operations, render typed scalar and transport-level inputs, build result columns from backend field labels, select stable record IDs (maximum ten), and send continuation requests using record IDs only. The backlog remains open for backend-side operation discovery/history and contract clarifications listed above.


### 2026-12-07 — Phase 3.5 UI rehydration wiring

The JET conversation loader now restores operation, pending interaction and completed result state from the controller response. The controller requires an operation lookup by originating message ID when loading the latest persisted user message. This is intentionally a frontend contract integration point only; the corresponding backend route/expanded conversation detail remains **Required** and must be implemented and documented by the backend owner before runtime reload acceptance. The JET does not invent an API fallback or infer operation IDs from content.


### 2026-12-07 — Backend P0 operation-history implementation

Implemented in backend branch `ai-platform-org/my-oracle-ebs-agent-poc:feat/erp-agent-jet-ui-integration`.

- `GET /api/v1/conversations/{conversation_id}` now returns an additive `operations` array with the originating operation DTO, persisted assistant message, current pending interaction, and optional result ID.
- Each operation includes its existing `message_id`; no second message-to-operation lookup route is introduced.
- Operations are owner-scoped by subject and tenant, deterministically ordered oldest-first, and capped at the latest 200 in repository retrieval.
- The existing message `limit` (1–100) controls the returned message window; the API includes only operations whose originating message is in that window.
- JET response typing and conversation loading now restore operation, pending interaction and completed result from this collection rather than making a per-message lookup call.
- Regression tests added for multiple operations, stable linkage, bounded message-window consistency, awaiting-input interaction restoration, completed result/assistant-message restoration, and existing owner-isolation coverage.

`*` Implemented and covered by regression tests in source, but not marked release-verified until the backend and JET test commands run in the target development environment. BE-3.5-01 is covered for the persisted operation/interaction/result references in the response. Full rendering of any historical operation can be selected using the explicit operation list; the current JET workspace still selects the latest relevant operation for its active view.


### 2026-12-07 — BE-3.2-01 declarative interaction validation

Implemented in backend branch `ai-platform-org/my-oracle-ebs-agent-poc:feat/erp-agent-jet-ui-integration`.

- Added type-specific declarative constraints to persisted interaction field descriptors for text, number, date, datetime, multi-select, date-range, and confirmation inputs.
- Added descriptor consistency checks so constraints cannot be attached to incompatible input types; invalid regular-expression syntax is rejected when the descriptor is created.
- Extended transactional server-side answer validation to enforce text length/pattern, numeric precision and inclusive/exclusive bounds, date/datetime bounds and timezone policy, multi-select cardinality and option membership, and date-range ordering/bounds.
- Preserved the existing interaction response route and generic safe validation error behavior. No client-supplied schema or executable validation code is accepted.
- Documented the field metadata and answer semantics in the backend API contract.
- Added unit coverage for representative metadata serialization and invalid descriptor combinations.

`*` Source changes and regression tests are committed, but tests have not been executed in the target development environment. JET currently needs a follow-up typing/rendering pass to consume and present all optional constraints consistently; backend validation remains authoritative.


### 2026-12-07 — JET consumption of BE-3.2-01 metadata

Updated the JET interaction DTO and renderer on `feat/erp-agent-jet-ui-integration`.

- Typed all optional validation metadata returned by backend interaction fields.
- Applied text length/pattern, numeric precision and exclusive/inclusive bounds, date/datetime bounds and timezone policy, multi-select cardinality, and date-range ordering/bounds in the client-side pre-submit checks.
- Bound corresponding HTML input attributes where supported and display safe backend validation messages.
- Initialized confirmation controls only when an explicit backend `default_value` is present. An absent default remains unanswered.
- Backend validation remains authoritative; client checks are usability feedback and do not replace server validation.

The JET test source now includes assertions for these metadata paths. The UI and backend test commands still need to be executed in the target environment before this item can be release-verified.


### 2026-12-07 — Phase 3 test verification

The user confirmed that both the JET frontend and backend test suites now complete successfully. Accordingly, the previously test-pending Phase 3 items are recorded as **Closed**:

- **BE-3.0-01** — explicit operation-to-originating-message linkage in conversation detail.
- **BE-3.1-01** — bounded, ordered operation history linked to the returned message window.
- **BE-3.2-01** — declarative interaction validation metadata and server-side enforcement, consumed by JET.
- **BE-3.5-01** — conversation rehydration of operations, pending interactions and published result references.

This status reflects the successful test confirmation; it does not imply that the independent BE-3.5-02 pagination/truncation contract is complete.

### 2026-12-07 — BE-3.3-01 implementation started

The current result snapshot already preserves safe field keys, labels, redaction and value truncation, but catalog-row display metadata is still partly inferred by the result projection. BE-3.3-01 is now **In progress**. The implementation will carry approved result-contract presentation metadata into the immutable result DTO, retain backward compatibility for existing result snapshots, and add contract and regression coverage. Remaining backlog items are BE-3.3-02, BE-3.4-01, BE-3.5-02, BE-3.0-02 and BE-3.1-02.


### 2026-12-07 — BE-3.3-01 backend implementation update

Implemented the first end-to-end contract slice on backend branch `feat/erp-agent-jet-ui-integration`, with the additive JET TypeScript contract updated on the matching frontend branch.

- Query normalization now copies approved result-contract type and semantic metadata into each normalized field, including related currency/UOM field, contract-order index, alignment, format hint and bounded description.
- Immutable result snapshots preserve those attributes alongside stable field keys/labels and existing redaction/value-truncation flags.
- Catalog-row projection retains the metadata; legacy/non-catalog AP records and older result payloads continue to use safe defaults.
- JET result-field types accept the new optional metadata without requiring it from older `schema_version: "1.0"` snapshots.
- Regression tests now assert metadata at normalization and persisted-result projection boundaries.
- API contract documentation defines the metadata and its display-only semantics.

**Status remains In progress** until backend and frontend test suites are rerun against these new commits. The remaining acceptance work is to verify the renderer consumes the metadata (including display order, alignment and semantic format hints) and confirm the full test suites pass.


### 2026-12-07 — BE-3.3-01 renderer and schema compatibility refinement

Extended the implementation after contract review:

- New result snapshots use `schema_version: "1.1"`; the Pydantic reader continues to accept `"1.0"`.
- Legacy v1.0 content-digest validation excludes the newly introduced presentation properties so existing persisted snapshots remain verifiable without rewriting stored data.
- JET supports both schema versions and consumes the new metadata: catalog field ordering, alignment, bounded descriptions, and safe currency/decimal/quantity/boolean formatting hints.
- Redacted values remain redacted and are never formatted; invalid currency codes or non-finite numeric values fall back to the canonical backend scalar.
- Added a legacy v1.0 digest compatibility regression test.

No GitHub Actions push runs were found for the latest connector-created commits. **BE-3.3-01 remains In progress** pending execution of the backend and JET test suites against these commits. Do not mark it Closed until that verification succeeds.


The catalog field label is sourced from the registered field description (bounded by the backend label limit); the JET renderer displays the full bounded description as a tooltip. The backend remains responsible for the allowed field set and presentation metadata.
