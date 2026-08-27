# Commerce-MVP — Step 9 Executable Foundation

This repository turns the Step 1–8 design baseline into an executable project shell.

## Stack

- React + TypeScript + Vite
- Cloudflare Workers + Hono
- Supabase PostgreSQL/Auth/Storage
- Vitest + pgTAP + Playwright
- pnpm

## Prerequisites

- Node.js 22+ (see `.node-version`)
- pnpm 11.x
- Docker-compatible container runtime for local Supabase

## Install

The generated archive cannot contain a trustworthy fabricated lockfile. On the first
networked run:

```bash
corepack enable
pnpm install
```

Commit the generated `pnpm-lock.yaml`, then replace CI's `--no-frozen-lockfile`
with `--frozen-lockfile`.


## Start Supabase

```bash
pnpm supabase:start
pnpm db:reset
```

Generate DB types after the local stack is up:

```bash
pnpm db:types
```

## Start app

```bash
pnpm dev
```

Open `http://127.0.0.1:5173`.

Health endpoint:

```text
GET /api/v1/health
```

## Verification

Fast checks:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Database:

```bash
pnpm db:lint
pnpm test:db
```

E2E:

```bash
pnpm exec playwright install --with-deps
pnpm test:e2e
```

## Reset local DB

```bash
pnpm db:reset
```

This replays migrations and seed data. Never use a destructive reset command
against a linked production project.

## Docs entry point

Read `CLAUDE.md` first for AI-assisted work.

Design baselines are under `docs/`.

## Step 9 scope

Implemented:
- full-stack React/Worker scaffold
- `/api/v1/health`
- request IDs and safe generic error response
- initial Commerce identity/role migration
- explicit RLS/GRANT baseline
- pgTAP database test skeleton
- order state-machine unit test
- Playwright foundation E2E
- OpenAPI skeleton
- CI workflow

Not yet implemented:
- Auth UI/bootstrap flow
- Cart
- inventory transactions
- Order/Payment/Refund/Point domain persistence
- Toss integration
- PWA service worker/offline policy implementation

Those begin at Step 10 and must be delivered vertical-slice by vertical-slice.

## Step 10 progress: Catalog vertical slice

Implemented (public, read-only storefront):
- `GET /api/v1/categories`, `GET /api/v1/products`, `GET /api/v1/products/:slug`
- Supabase-backed `CatalogRepository` (`worker/infrastructure/catalog/`), relying on RLS
  (see `supabase/migrations/20260827000100_catalog.sql`) for ACTIVE/`is_active` visibility
- Product list page (category filter, search, pagination) and product detail page
  (`src/features/catalog/`)

Not yet covered — human review required before this slice is considered done per
`CLAUDE.md`'s Definition of Done:
- No route/integration tests for the new endpoints (only the pre-existing domain unit
  test for `priceRangeFromVariants` runs)
- No pgTAP test asserting the catalog RLS policies
- No admin/catalog-management write API (intentionally deferred, see the migration's
  own comment)
- RTM not yet backed by real Requirement IDs (`docs/09-test/RTM.md` notes this)
