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
