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
| BE-3.0-02 | 3.0 | Stable auth-mode/capability discovery or explicit deployment contract | P2 | Closed |
| BE-3.1-01 | 3.1 | Complete operation history per conversation | P0 | Closed |
| BE-3.1-02 | 3.1 | Authoritative polling/retry guidance | P2 | Closed |
| BE-3.2-01 | 3.2 | Complete declarative input validation metadata | P1 | Closed |
| BE-3.3-01 | 3.3 | Generic result presentation metadata for catalog rows | P1 | Closed |
| BE-3.3-02 | 3.3 | Versioned evidence detail display contract | P1 | Closed |
| BE-3.4-01 | 3.4 | Continuation provenance/linkage in operation response | P1 | In progress — verification pending |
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

**State: Closed — explicit deployment contract documented and checked against both codebases.**

The backend API contract now defines deployment bootstrap without adding a discovery
endpoint:

- Shared/production JET deployments explicitly configure `authMode: "required"`,
  an API base URL, and a token provider. The client sends the provider's token as a
  Bearer Authorization header.
- The backend requires an injected `PrincipalResolver` that validates identity and
  derives subject/tenant. The repository's default resolver rejects unauthenticated
  conversation requests with 401. A production identity-provider implementation is
  not included and remains a deployment integration responsibility.
- Local no-token mode is restricted to loopback mock development with
  `EBS_LOCAL_AUTH_ENABLED=true`; it is not a production or multi-user identity mode.
- `/healthz` is liveness only. `/readyz` is non-sensitive readiness and reports
  Oracle/model as `not_checked`; neither endpoint negotiates auth mode or proves
  identity-provider readiness.
- No capability-discovery endpoint exists or is required. JET receives auth mode and
  token-provider configuration out of band and must never switch modes after 401/403.

No secrets, tokens, caller identity, tenant identifiers, or roles are exposed by the
health/readiness responses. See the backend
`docs/jet-ui-api-contract.md` section **Authentication and deployment bootstrap
(BE-3.0-02)** for the authoritative contract.

### BE-3.1-01 — Complete operation history per conversation

Provide all owner-visible operations in deterministic order, bounded by a documented limit/cursor. Include status, message linkage, optional result ID, and safe operation error code. This enables a true conversation timeline instead of a single mutable “current operation”.

**Acceptance:** Reopening a conversation can restore any operation and its associated result/interaction when supported by retention policy.

**State:** Required; ready for backend refinement.

### BE-3.1-02 — Polling and retry semantics

**State: Closed — contract discovery and documentation complete.**

The backend status route and SQLite lifecycle implementation were inspected. The
authoritative status values are `queued`, `running`, `awaiting_input`, `completed`,
`failed`, `cancelled`, and `expired`. Completed, failed, cancelled, and expired
are terminal; awaiting_input is suspended and resumes as queued after a valid answer.
Pending interactions expire after 15 minutes.

The contract now defines bounded client polling (1, 2, 4, 8, then at most 15 seconds,
with up to 20% jitter), visibility behavior, stop conditions, and HTTP retry
classification. Network failures and 5xx status reads may be retried within a bounded
window; 401/403/404/422 stop polling. POST recovery must reuse the original idempotency
key and identical payload. No `retry_after_seconds`, `Retry-After`, 429 policy,
ETag, or SSE contract exists and none is implied.

The current backend does not emit an explicit Cache-Control header for operation
status. The JET contract requires browser caching to be disabled and deployment/proxy
caching not to cache authenticated mutable operation responses. SQLite worker lease
recovery is documented as at-least-once queue recovery, not an HTTP retry signal.
Cancellation is not currently exposed as a JET action.

No new endpoint or response field was required for this contract milestone. The
authoritative details are in `docs/jet-ui-api-contract.md`, section
`Operation status and polling/retry semantics (BE-3.1-02)`, in the backend repository.
 Backend remains lifecycle authority; JET must not assume work is complete based solely on elapsed time.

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

### BE-3.3-02 — Versioned evidence detail response

**Current-state finding:** The backend already exposes
`GET /api/v1/operations/{operation_id}/evidence/{evidence_id}`. It returns the persisted
`ResultEvidence` object directly (without a dedicated response envelope or evidence-detail
contract version). The result snapshot also embeds a bounded `evidence[]` collection.
The current provenance object includes source category/reference, optional field and display
value, provenance text, query ID/version, catalog release, execution ID, manifest digest,
retrieval timestamp, row index, field names, scope-applied, and partial/truncated flags.
It does not currently declare an explicit redaction state for the display value or a
dedicated safe display label. Ownership is enforced through the authenticated operation.

**Required refinement:** Keep the existing route and owner-scoping behavior. Add an explicit,
versioned response envelope rather than creating a second evidence route:

- `contract_version: "1.0"`
- `evidence: EvidenceDetail`

The versioned `EvidenceDetail` must retain the existing opaque `evidence_id` and safe
provenance fields, and add an explicit display section with:
- a bounded display label (nullable when no approved label exists);
- an optional display value (nullable when not approved for presentation);
- an explicit value redaction state, distinguishing redacted from not-redacted;
- an explicit value truncation state;
- no raw payload or implicit fallback to source identifiers as display text.

The evidence DTO must continue to expose source category/reference, query ID/version,
catalog release, execution identity, retrieval time, row/field identity, scope-applied,
and partial/truncated state. The response must make clear that truncation or partial
retrieval means the evidence is incomplete; it must never imply completeness when either
flag is true. If the source cannot establish whether a value is redacted, the contract
must represent that state as unknown rather than asserting that it is safe.

**Security and data minimization:**
- Never include SQL text, bind values, credentials, connection details, raw Oracle rows,
  raw provider payloads, prompts, hidden reasoning, stack traces, or unrestricted ERP data.
- Only backend-approved display values may be returned. Redaction is enforced before
  serialization; the browser is not a redaction boundary.
- Preserve principal/tenant/operation ownership checks. An evidence ID is not an
  authorization token. Missing, stale, cross-operation, or cross-owner evidence must
  return the same non-disclosing 404 behavior.
- Keep response models strict, immutable, bounded, and reject unknown fields.

**Compatibility:** Keep evidence embedded in existing result snapshots compatible with
schema versions 1.0 and 1.1. The standalone evidence-detail response version is independent
of the result snapshot schema version. Do not mutate historical result snapshots or change
their canonical content digests merely to add the detail envelope.

**Acceptance criteria:**
1. OpenAPI publishes the exact envelope and nested DTO, including field bounds, nullability,
   redaction/truncation semantics, and the independent contract version.
2. The existing evidence route returns the envelope; JET's API client and evidence dialog
   consume the nested `evidence` object using typed fields rather than rendering arbitrary
   raw JSON.
3. Result-embedded evidence remains readable for existing 1.0 and 1.1 snapshots.
4. Unit tests cover valid/unknown redaction state, redacted values never carrying display
   text, bounded labels/values, partial/truncated combinations, and strict extra-field
   rejection.
5. Integration tests cover successful evidence retrieval, missing evidence, cross-operation
   evidence IDs, cross-owner isolation, and safe 404 behavior.
6. Tests prove forbidden internals (SQL, bind values, credentials, raw provider payloads,
   stack traces and hidden reasoning) are absent from both standalone and embedded evidence.
7. The API contract documentation and JET TypeScript types describe the same versioned shape.

**Implementation boundary:** This item is a contract and safe-projection change, not a new
evidence retrieval subsystem. Preserve the immutable result snapshot as the source of truth;
the endpoint may project a versioned detail DTO from the already-persisted evidence entry.

### BE-3.4-01 — Continuation provenance/linkage

**Implementation state: Complete; regression verification pending.**

Source inspection confirms that the additive, typed `continuation` object is present
on the canonical operation and contains:
- relationship type (`result_continuation`);
- source operation ID and source result ID;
- one to ten unique selected record IDs.

The continuation submission response, operation lookup, and conversation rehydration
all use the same persisted operation DTO. SQLite schema version 6 stores nullable
provenance and server-derived continuation context; existing operation rows remain
compatible. The visible user message contains only the normalized instruction.
The server derives selected-record context from the immutable source result and the
worker reads it only while holding a valid operation lease. Redacted fields are omitted.
The request schema rejects client-supplied record values. Continuation idempotency binds
the instruction, provenance, and server-derived context, while ordinary message
idempotency retains its established text hash.

JET's result technical-details view consumes the typed provenance and displays the
source operation, source result, and selected record IDs. The timeline displays the
clean user instruction rather than serialized record context.

**Regression coverage inspected:** end-to-end coverage verifies immutable source-result
selection, rejection of client-supplied record values, duplicate replay, conflicting
idempotency payloads, worker use of server-verified context, redaction exclusion,
operation lookup, conversation rehydration after application restart, and foreign-owner
read isolation. Additional assertions were added for cross-operation result reuse and
a foreign principal's attempt to submit a continuation against another owner's source.

**Remaining acceptance:** execute the backend test suite and JET build/test suite against
the current feature branches. Do not mark this item Closed until those checks succeed.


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


### 2026-12-07 — BE-3.3-01 verification and BE-3.3-02 refinement

The user confirmed that the complete backend test suite is now clean and that the JET
frontend verification is successful after the BE-3.3-01 commits. **BE-3.3-01 is therefore
Closed.** This is based on user-reported test execution; no local test run is claimed here.

Inspected the backend API route, service, immutable result/evidence models, API contract,
and JET evidence types/renderer for BE-3.3-02. The existing owner-scoped evidence endpoint
already returns persisted `ResultEvidence`, but the response has no standalone contract
envelope/version, no explicit display label, and no explicit redaction-state field for
`display_value`. The detailed scope and acceptance criteria above are now **Ready for
backend refinement**. The implementation should extend the existing endpoint and preserve
the 1.0/1.1 result snapshot compatibility boundary.


### BE-3.3-02 implementation update (2026-12-07)

Backend implementation is committed on `my-oracle-ebs-agent-poc`
(`feat/erp-agent-jet-ui-integration`):
- Added a strict immutable `EvidenceDetail` allow-list and
  `EvidenceDetailResponse` envelope with independent `contract_version: "1.0"`.
- Preserved the existing owner-scoped evidence route and changed its response to the
  versioned envelope.
- Legacy persisted evidence has no explicit display approval/redaction metadata.
  Accordingly, the projection returns `display_value_redaction: "unknown"` and
  withholds both display value and display label. It does not infer that a legacy
  value is safe or use a source identifier as a label.
- Added unit validation for unknown/redacted values, strict unknown-field rejection,
  and partial/truncation consistency; updated the API integration assertion for the
  envelope and non-disclosing missing-evidence response.
- Updated the API contract documentation.

JET implementation is committed on `erp-agent-jet-ui`
(`feat/erp-agent-jet-ui-integration`):
- Added typed `EvidenceDetail` and `EvidenceDetailResponse` contracts.
- Typed the API client response.
- Replaced arbitrary JSON rendering in the evidence dialog with an explicit,
  allow-listed provenance view and visible redaction/partial warnings.

**Verification pending:** the assistant did not execute backend pytest or the JET
build in this environment. Keep BE-3.3-02 In progress until both are run successfully
against these commits. Additional source-level display approval metadata, if needed,
must be introduced as an explicit governed source contract rather than inferred by
the evidence projection.


### 2026-12-08 — BE-3.3-02 verification and closure

The user confirmed that both the backend test suite and JET frontend verification now
complete successfully after the versioned evidence-detail implementation and the E2E
test assertion update. **BE-3.3-02 is Closed.**

The backend E2E test now asserts the versioned evidence response envelope
(`contract_version` plus nested `evidence`) both during the initial retrieval and
after application restart. This aligns the test with the published API contract; it
does not change the evidence projection or relax its conservative redaction behavior.

Closure is based on the user's reported successful test execution. No local test run
or CI run is claimed here.


### 2026-12-08 — BE-3.4-01 implementation update

Implementation is underway on backend and JET branches.

- Added strict `ContinuationProvenance` metadata to the canonical operation DTO.
- Added SQLite schema version 6 with nullable provenance and server-derived continuation-context columns; existing rows migrate without rewriting.
- Continuation requests now persist only the user's normalized instruction as the user message. Selected record values and evidence references are serialized separately from the immutable source result and reloaded by the worker under its active lease.
- The AP adapter passes the selected context into the existing investigator request path. Redacted fields are excluded.
- Continuation idempotency includes the instruction, provenance and server-derived context. Ordinary message idempotency keeps the established text hash, and message content digests remain hashes of the visible message only.
- JET types continuation provenance and displays source operation/result and selected record IDs in result technical details.
- API contract documentation updated.

**Verification pending:** regression and end-to-end tests have been updated, but backend tests and JET build/tests have not yet been run against these commits. Keep BE-3.4-01 In progress until the user confirms both suites are clean.


### 2026-12-12 — BE-3.0-02 authentication/deployment contract

Inspected the backend settings, application composition, principal resolvers, health
routes, and JET client factory/API client. Documented the explicit deployment contract
in the backend API contract and closed BE-3.0-02 without introducing a new endpoint.

The contract distinguishes the required Bearer-token integration for shared/production
deployments from the fixed-principal, loopback-only mock development profile. It also
records that `/healthz` and `/readyz` are not auth/capability discovery endpoints and
that a production identity provider must be supplied by deployment composition.


### 2026-12-12 — BE-3.1-02 contract closed

Closed BE-3.1-02 as a contract/documentation milestone after inspecting the backend
operation state machine, SQLite lease recovery, API error handling, and JET API client.
No backend endpoint, response schema, or database migration was added. The API has no
`retry_after_seconds` / `Retry-After` / 429 contract and currently sets no explicit
operation-status `Cache-Control` header; these limitations are recorded rather than
inventing server behavior. The JET polling and retry policy is documented in the
backend API contract.


### 2026-12-14 — BE-3.4-01 implementation review

Reviewed the existing continuation path end to end across the API contract, strict
request/operation DTOs, service validation, SQLite persistence/idempotency, worker
lease-scoped context loading, AP adapter, E2E tests, JET TypeScript contracts, and
result technical-details rendering.

The implementation satisfies the documented provenance and server-derived-context
design by source inspection. Added E2E assertions for rejecting a result ID when it
belongs to a different operation and rejecting a foreign principal's attempt to submit
a continuation against another owner's source operation. These assertions have not
been executed in this environment. BE-3.4-01 remains In progress pending backend and
JET verification.
