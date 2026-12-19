# 0001: One repo for frontend and backend (monorepo)

- **Status:** Accepted
- **Date:** 2026-12-19
- **Sprint:** 0

## Context
CVision has a React frontend and a FastAPI backend. One developer builds both, and most features change both sides at once (a new API field plus the page that shows it).

## Options
1. **Monorepo:** one repo with `CVision-Frontend/` and `CVision-Backend/`.
2. **Two repos:** one per app.

## Decision
**Monorepo.**

## Why
- A feature lands in one commit or PR, so the API and UI never drift apart.
- One place for issues, the roadmap and CI.
- Two repos pay off when separate teams own each side, which isn't our situation.

## Consequences
- CI must run frontend and backend checks separately, triggered by which folder changed.
- Each app still deploys on its own (frontend host and backend host), and a monorepo doesn't prevent that.
