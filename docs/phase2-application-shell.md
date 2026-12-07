# Phase 2 — ERP Application Shell (Historical)

## Purpose
Establish the first ERP-specific workspace UI on top of the Oracle JET 16.1 VDOM scaffold.

## Historical delivery
The original Phase 2 shell contained a local-only conversation preview and a synthetic invoice simulation workbench. Those artifacts have been retired by the approved conversation-first architecture.

## Current application direction
See [Conversation-First Oracle EBS Agent UI Architecture](conversation-first-architecture.md).

The active application now uses a persistent backend conversation model. Simulation mode and synthetic invoice fixtures are not supported features.

## Current UI integration scope
The first conversation UI delivery consumes the existing FastAPI conversation API v1:
- conversation create/list/load;
- idempotent message submission;
- operation polling;
- current typed interaction fields: text, single-select and confirmation;
- dynamic result records and evidence retrieval.

The current backend does not yet expose record-selectability metadata or a continuation endpoint. Record-driven continuation and expanded typed input types are deferred to a subsequent backend milestone.

## Local development

```bash
cd apps/erp-agent-jet-ui
npm install
npx ojet build
npx ojet serve
```

The deployment must provide `window.ERP_AGENT_CONFIG.apiBaseUrl` and `window.ERP_AGENT_ACCESS_TOKEN_PROVIDER.getAccessToken()`. The application does not contain an identity or token simulation.
