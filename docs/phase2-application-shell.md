# Phase 2 — ERP Application Shell

## Purpose

Establish the first ERP-specific workspace UI on top of the clean Oracle JET 16.1 VDOM scaffold. This phase deliberately delivers a frontend shell only; it does not connect to the FastAPI backend or represent sample responses as live ERP data.

## Branch lineage

- Base: `phase1/jet-standalone-baseline`
- Implementation: `phase2/application-shell`
- Application path: `apps/erp-agent-jet-ui`

## Delivered

- ERP Agent workspace identity and Accounts Payable workspace selector.
- Responsive left navigation for Overview, Conversations, Invoices, Investigations, Evidence & execution, and Settings.
- Workspace header with search field and user affordance.
- Overview landing page with natural-language prompt composer and suggested AP tasks.
- Conversation preview with local-only message state and explicit notice that backend integration is pending.
- Honest empty states for invoice, investigation, evidence and settings workspaces.
- Responsive mobile navigation drawer.
- Application readiness continues to use the Oracle JET busy-context bootstrap.

## Intentionally not included

- FastAPI connectivity, authentication or authorization.
- Oracle EBS data, SQL execution, invoice records or approval actions.
- Persistent conversation history.
- Search execution, notifications or user profile integration.

## Run locally

```bash
cd apps/erp-agent-jet-ui
npm install
npx ojet build
npx ojet serve
```

The JET development server uses its configured default port unless overridden by the local tooling configuration.

## Next

The next implementation phase should add a typed REST client for the existing FastAPI health and investigation endpoints, then replace the local preview messaging with real backend request/response state.


## Interactive simulation

The application now includes a **Simulation mode** workspace backed by synthetic fixtures and a replaceable adapter boundary.

### Module layout

```text
src/components/content/erp/
├── contracts/
│   └── investigation.ts
├── controller/
│   └── investigation-controller.ts
├── simulation/
│   ├── mock-invoices.ts
│   └── simulation-adapter.ts
└── simulation-workbench.tsx
```

The controller depends on the `InvestigationAdapter` interface. The current `SimulationAdapter` implements that interface. A future REST adapter can implement the same contract without changing the UI's clarification, selection, or continuation components.

### Simulation scenarios and behavior

1. Enter a natural-language AP invoice request.
2. Review the clarification form: required Operating Unit LOV, optional supplier multi-select, free-form invoice number, and invoice date range.
3. Validate mandatory Operating Unit and date-range ordering before running the simulation.
4. Browse synthetic invoice results with text search, status filtering, pagination, row selection, and visible-page select-all.
5. Preserve selected record identities while searching, filtering, and paging.
6. Submit a follow-up instruction with selected invoice records.
7. Review simulated findings and continuation provenance.

All simulation results are explicitly synthetic. The simulation adapter does not call FastAPI, access Oracle EBS, or execute SQL.

### Local validation checklist

- [ ] `npx ojet build` completes without TypeScript errors.
- [ ] Simulation mode appears in the workspace navigation.
- [ ] Missing Operating Unit prevents investigation submission.
- [ ] Supplier multi-select and free-form invoice number filter the fixture results.
- [ ] Invalid date range is rejected.
- [ ] Search, status filter, pagination, individual selection, and visible-page selection work.
- [ ] Selected invoice identities persist when changing pages and filters.
- [ ] Continuation requires at least one selected invoice and a non-empty instruction.
- [ ] The UI displays the simulation-only disclaimer and synthetic provenance.
