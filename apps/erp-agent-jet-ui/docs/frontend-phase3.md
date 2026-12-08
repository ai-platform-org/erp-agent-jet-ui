# Oracle JET ERP Agent — Frontend Phase 3 Delivery

## Scope boundary

This application is a thin presentation client for `my-oracle-ebs-agent-poc`. Frontend Phase 3 work is implemented only in this repository. Any required API/backend changes are recorded in [backend-phase3-requirements.md](./backend-phase3-requirements.md) and must be implemented in the backend repository separately.

## Phase plan and branch status

| Phase | Scope | Frontend implementation state | Remaining acceptance |
|---|---|---|---|
| 3.0 | API, identity and interaction contract readiness | REST DTOs, strict API error mapping, idempotency headers, auth-mode configuration and local-mode URL guardrails exist | Align operation-history contract with backend backlog |
| 3.1 | REST client and conversation controller | Typed API client/controller, conversation list/create/load, message submission, operation polling and evidence retrieval exist | Full integration run; operation rehydration depends on backend linkage |
| 3.2 | Dynamic clarification renderer | Backend-descriptor-driven text, select, confirmation, number, date, datetime, multi-select and date-range renderers exist; client validation added for bounds, option membership, integer values and date ordering | Verify all descriptor variants against live backend schemas |
| 3.3 | Dynamic result and evidence renderer | Result columns are derived from returned display fields; redaction/truncation, findings, evidence links and evidence detail are rendered | Validate generic catalog record types and evidence display schema with backend |
| 3.4 | Record selection and continuation | Stable `record_id` selection, ten-record limit, continuation instruction, idempotency key and ID-only request are implemented | Verify backend linkage and end-to-end behavior |
| 3.5 | End-to-end acceptance | Acceptance test harness and workflow documentation added | Requires backend operation-history support and local JET runtime/build/browser verification |
| 3.6 | Contextual conversation UI | Continuation and technical details are collapsed by default; clarification is rendered only for a pending backend interaction; result-level actions are accessible on demand | Local test/typecheck/build and browser verification required |
| 3.6.1 | Conversation UI polish | Duplicate assistant/result summaries are suppressed; continuation is visually primary and technical details secondary; continuation eligibility remains backend-authoritative | Local test/typecheck/build and browser verification required |
| 3.7 | UX and accessibility hardening | Responsive conversation layouts, visible keyboard focus, reduced-motion support, accessible status/validation announcements, busy-state semantics and keyboard dismissal for evidence dialog | Local test/typecheck/build plus desktop/mobile and keyboard/screen-reader browser verification required |

The branch contains prior implementation of many Phase 3 features; this delivery hardens and documents that implementation rather than duplicating it.

## Architectural invariants

1. Conversation is the primary state model. Browser state is transient presentation state only.
2. Backend owns all AP business execution, identity, authorization, scope, operation lifecycle and persistence.
3. Clarification fields are driven by backend interaction descriptors; the UI does not decide AP clarification policy.
4. Result columns are generated from backend result display data; the UI does not assume invoice-only fields.
5. Record selection uses stable backend record IDs.
6. Continuation submits result ID, selected record IDs and the user instruction only. The backend must verify membership and rehydrate record content.
7. Reload must recover conversation and operation state from FastAPI. The UI must not rely on local storage as an authority.
8. Mock data may be used for isolated development and automated tests only, with explicit labeling. It must never be represented as live ERP data.

## Frontend changes in this delivery

- Removed the undefined OAuth `authClient` reference and machine-specific API hostname from the checked-in HTML bootstrap. Deployments supply an authenticated token provider and API URL.
- Validated absolute HTTP(S) API URLs, disallowed URL-embedded credentials, and restricted `authMode: "none"` to loopback addresses.
- Labeled local mode separately from authenticated API mode.
- Added client-side declarative validation for numeric limits/integer-only values, date-range ordering, and selected-option membership. Backend validation remains authoritative.
- Added explicit failed/expired/cancelled operation messaging using safe backend error codes only.
- Improved live-region semantics for processing and operation status.
- Added frontend tests for interaction lifecycle, ID-only continuation payload shape, auth-mode URL guardrails, field validation guards and terminal-state rendering.
- Phase 3.6 adds progressive disclosure for result actions: record selection and continuation inputs are hidden until requested; technical diagnostics are hidden until requested; both disclosures reset when a new result is loaded. The operation header now shows status without exposing the full operation identifier.
- Clarification remains automatically visible only while the backend supplies an interaction with `status: pending`; the frontend does not infer clarification requirements.
- Added `npm run test:ui`, `npm run typecheck` and `npm run build` scripts.

## Backend requirement boundary

See [backend-phase3-requirements.md](./backend-phase3-requirements.md). The primary blocker is deterministic message-to-operation linkage and a bounded operation history in conversation detail. Without this, the UI cannot restore the latest awaiting-input or completed result state after reloading a conversation. Do not invent a route or infer operation identity from message ordering.

## Local verification

From `apps/erp-agent-jet-ui`:

```bash
npm install
npm run test:ui
npm run typecheck
npm run build
```

Then start FastAPI in isolated mock mode and run the browser acceptance flow in [phase3-acceptance.md](./phase3-acceptance.md). This connector session can inspect and commit GitHub source but cannot execute the local Node/JET runtime, so successful build/test status must be recorded only after those commands run in a development environment.


## Latest source review — 2026-12-07

The Phase 3 UI branch has been hardened with: local-mode loopback URL enforcement, removal of the undefined auth SDK placeholder and developer-host URL from the HTML bootstrap, explicit local-vs-authenticated mode labeling, declarative client-side validation for numeric bounds/integer-only, selected option membership and date-range ordering, and visible terminal operation error states. The conversation view now consumes operation/interaction/result data from its controller load result.

The frontend controller/API client now define a typed operation lookup by message ID. The corresponding route is **not yet confirmed in the backend** and is tracked as BE-3.0-01. Therefore reload restoration is source-wired but not runtime-complete until the backend implements and publishes the route (or an equivalent operations collection).

The test suite was expanded for interaction, continuation ID-only payloads, API auth configuration and renderer validation. Runtime execution, TypeScript compilation, Oracle JET build and browser acceptance have not been run in this tool session.


## Phase 3.6 — Contextual conversation UI

The conversation view uses progressive disclosure to keep normal agent responses compact:

- The result summary, findings, records and supporting evidence remain visible.
- Record-selection checkboxes and the continuation instruction form are hidden until the user selects **Continue with records**.
- Technical diagnostics are hidden until the user selects **Technical details**. The panel exposes operation/result identifiers, status, schema version, timestamps, content hash, catalog release, record/evidence counts, truncation flags and query-source identifiers.
- The operation header shows the status only; the full operation ID is available in technical details.
- Clarification controls are not hidden behind a manual disclosure. They appear automatically only when the API supplies a pending interaction.
- Disclosure state is local presentation state, resets when a new result is loaded, and does not alter backend contracts or persist workflow state.

This is a frontend-only change. It does not introduce backend routes, DTO fields, persistence, or business-policy decisions.


## Phase 3.6.1 — Conversation UI polish

- When the latest assistant message is textually equivalent to the loaded result summary (whitespace-normalized), only that latest duplicate assistant message is suppressed; older assistant messages remain visible. The result card remains the authoritative detailed presentation.
- **Continue with records** is styled as the primary contextual action. **Technical details** is visually secondary.
- Continuation copy explicitly states that the backend revalidates selected records and reloads record details from the persisted result.
- The frontend does not infer business continuation eligibility from result status. It exposes the action when records are present; the backend remains authoritative for validating and accepting/rejecting the continuation request. A future API eligibility field may improve affordance accuracy, but no API contract change is included in this UI-only milestone.
- Selected record IDs and the continuation instruction remain owned by the conversation view, so collapsing and reopening the result panel does not clear them. They reset when a different result is loaded.


## Phase 3.7 — UX and accessibility hardening

Frontend-only refinements:

- Added consistent high-visibility keyboard focus indicators for interactive controls.
- Added responsive conversation layout behavior for tablet/mobile widths, including a constrained message viewport, sticky composer, mobile-friendly action targets, and horizontally scrollable result tables.
- Added reduced-motion handling for users who request reduced motion.
- Exposed operation status changes and conversation activity through appropriate live-region/busy semantics.
- Added accessible naming for clarification forms, explicit announcement of validation errors, and programmatic association of composer instructions.
- Improved evidence dialog semantics with a labelled dialog, initial focus on its close control, and Escape-key dismissal.
- Added regression assertions for the accessibility contracts.

No API routes, DTOs, backend behavior, persistence, or business rules changed. Automated source-level assertions do not replace browser-based keyboard, screen-reader, responsive viewport, or color-contrast verification.
