# Phase 3.5 — Frontend Acceptance Checklist

**Scope:** UI-only acceptance. Use FastAPI mock mode only for development/test. Do not enable live Oracle for this suite until separately approved.

## Preconditions

- [ ] Backend mock API started with the explicit local-development profile.
- [ ] JET configured with the loopback API base URL and `authMode: "none"`.
- [ ] UI displays the local-development label and does not call an identity token provider.
- [ ] CORS permits only the exact JET development origin.
- [ ] Test data is visibly identified as mock/test data and never shown as live ERP output.

## Phase 3.0 — Contract/configuration

- [ ] API base URL must be an absolute HTTP(S) URL.
- [ ] URL-embedded credentials are rejected.
- [ ] Unauthenticated mode is rejected for non-loopback hosts.
- [ ] Authenticated mode requires a token provider.
- [ ] API errors are surfaced without dumping raw internal exception details.

## Phase 3.1 — Conversation workflow

- [ ] List and create conversations.
- [ ] Open persisted conversation and render ordered message history.
- [ ] Submit a natural-language message with an idempotency key.
- [ ] Poll queued/running operation with bounded polling.
- [ ] Stop polling while awaiting input and for terminal states.
- [ ] Verify operation state can be restored after reload (blocked until BE-3.0-01/BE-3.1-01 are implemented).

## Phase 3.2 — Clarifications

- [ ] Render text, single-select, confirmation, number, date and datetime.
- [ ] Render multi-select and date range when supplied by the API contract.
- [ ] Enforce required fields and declared text bounds.
- [ ] Enforce numeric min/max and integer-only constraints on the client.
- [ ] Enforce option membership and valid date-range order.
- [ ] Submit only values; backend revalidates and resumes the original operation.

## Phase 3.3 — Results/evidence

- [ ] Render backend summary and findings.
- [ ] Derive result table columns dynamically from returned records/fields.
- [ ] Render redacted and truncated fields without trying to recover the original value.
- [ ] Render partial-result indicators.
- [ ] Load evidence details from the backend.
- [ ] Verify evidence DTO contains no SQL, bind values, credentials, hidden reasoning or sensitive fields.

## Phase 3.4 — Record selection/continuation

- [ ] Select records by stable `record_id`.
- [ ] Enforce maximum ten selected IDs in UI.
- [ ] Submit source result ID, selected IDs and user instruction only.
- [ ] Verify no record display fields are included in the request body.
- [ ] Verify each continuation receives a fresh idempotency key.
- [ ] Backend rejects stale, cross-result, cross-operation, cross-owner and over-limit identifiers.
- [ ] New operation belongs to the same conversation and is linked to the source operation.

## Phase 3.5 — Reload and regression

- [ ] Reload restores messages and active operation state from backend.
- [ ] Pending clarification is restored.
- [ ] Completed result/evidence is restored.
- [ ] Continuation history is visible and the user-facing message contains the actual follow-up instruction, not internal composed context.
- [ ] Existing API contracts are unchanged and no JET code calls Oracle directly.
- [ ] All local tests, typecheck and JET build pass.
- [ ] Browser console has no uncaught errors or unhandled promise rejections.

## Exit criteria

Phase 3.5 is accepted only when all required checks pass in the development environment and required backend changes are closed in the linked backlog. A commit or source-level inspection is not proof of runtime acceptance.


## Phase 3.6 — Contextual conversation UI

- [ ] Result summary, findings and evidence remain visible without opening additional panels.
- [ ] Record-selection controls are hidden until **Continue with records** is selected.
- [ ] Continuation instruction form is collapsed by default and opens on demand.
- [ ] Closing and reopening continuation preserves the current record selection and instruction.
- [ ] Technical details are collapsed by default and open independently of continuation.
- [ ] Technical details include operation/result identifiers and available provenance metadata without exposing raw backend internals.
- [ ] Both disclosure panels reset when a different result is loaded.
- [ ] Operation header shows status without displaying the full operation identifier.
- [ ] Clarification form appears automatically for a pending backend interaction and is absent when no pending interaction exists.
- [ ] Keyboard focus, accessible names and expanded/collapsed state are announced correctly.


## Phase 3.6.1 — Conversation UI polish

- [ ] When an assistant message duplicates the loaded result summary (ignoring whitespace differences), only the result-card copy is displayed.
- [ ] Non-duplicate assistant messages remain visible.
- [ ] **Continue with records** has primary visual emphasis.
- [ ] **Technical details** has secondary visual emphasis.
- [ ] Closing and reopening continuation preserves selected record IDs and the instruction text.
- [ ] Changing the loaded result resets prior result-specific selection and disclosure state.
- [ ] The frontend does not infer continuation eligibility from result status; the backend validates every continuation request.
- [ ] No backend routes, DTOs, API contracts or business rules are changed by this milestone.


## Phase 3.7 — UX and accessibility hardening

- [ ] Conversation workspace remains usable at desktop, tablet and narrow mobile viewport widths.
- [ ] Result tables remain readable through horizontal scrolling without breaking the page layout.
- [ ] Composer remains reachable on mobile while conversation messages scroll.
- [ ] All interactive controls expose a visible keyboard focus indicator.
- [ ] Keyboard-only users can navigate navigation, conversation list, composer, clarification, result actions and evidence links in a logical order.
- [ ] Operation status and loading changes are announced without repeatedly interrupting users.
- [ ] Clarification form has an accessible name; validation failures are announced.
- [ ] Composer helper text is programmatically associated with the message input.
- [ ] Evidence dialog has an accessible title, receives initial focus, traps Tab/Shift+Tab within the dialog, restores focus to the invoking evidence control, closes with Escape, and can be closed using its visible close control.
- [ ] Reduced-motion preference disables nonessential animation and transition effects.
- [ ] Touch targets remain practical on mobile.
- [ ] Verify color contrast and screen-reader behavior in a real browser with at least one supported screen reader.
- [ ] No uncaught browser errors, unhandled promise rejections or layout overflow at supported breakpoints.
- [ ] All local tests, typecheck and Oracle JET build pass.
