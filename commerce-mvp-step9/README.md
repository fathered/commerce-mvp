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
- Order/Payment/Refund/Point domain persistence
- Toss integration
- PWA service worker/offline policy implementation

Those begin at Step 10 and must be delivered vertical-slice by vertical-slice.

## Step 10 progress: Catalog + Inventory vertical slices

### Catalog (public, read-only storefront)

- `GET /api/v1/categories`, `GET /api/v1/products`, `GET /api/v1/products/:slug`
- Supabase-backed `CatalogRepository` (`worker/infrastructure/catalog/`), relying on
  RLS for ACTIVE/`is_active` visibility rather than query-side filtering
- Product list page (category filter, search, pagination) and product detail page
  (`src/features/catalog/`)

### Inventory

- `inventory`, `inventory_reservations`, `inventory_movements`
  (`supabase/migrations/20260827000200_inventory.sql`)
- `available_quantity` is a generated column and a CHECK constraint keeps reserved
  within on-hand, so `available_stock >= 0` holds without trusting application code
- Reserve / release / confirm / adjust are `private.*` RPCs. The availability check
  lives inside the UPDATE predicate, so there is no `SELECT -> check -> UPDATE`
  window. Commands are idempotent via `idempotency_key`
- `inventory_movements` is append-only: UPDATE and DELETE are rejected by trigger,
  corrections are compensating rows
- Inventory tables carry no client grants. The storefront reads availability only
  through `public.variants_in_stock`, which returns a boolean per variant and never
  a stock count
- The storefront shows a 품절 badge on sold-out products and disables sold-out options

Deliberately deferred, with no value invented (see the Decision Register):
- reservation TTL — `expires_at` is caller-supplied, there is no default
- whether the storefront may display exact remaining stock
- admin catalog/stock management API (no writer exists, so no write grants exist)
- cart quantity limits — this is why Cart is not the next slice

## Verification

`pnpm check` (lint + typecheck + 32 Vitest tests) passes.

pgTAP (67 assertions) and `pnpm test:db:concurrency` pass, but were run against a
local PostgreSQL 16 cluster with Supabase-managed objects stubbed, because this
environment cannot pull the Supabase Docker images. Re-run `pnpm db:reset`,
`pnpm test:db` and `pnpm test:db:concurrency` against real local Supabase before
treating the RLS/GRANT wiring as verified end to end. See `docs/09-test/RTM.md`.

## Human review required

- `docs/01-product/PRD.md` registers no Requirement IDs for Catalog or Inventory, so
  RTM traceability is evidence-only
- The Step 9 README claimed a CI workflow, but the repository contains no
  `.github/workflows` — nothing runs these checks automatically yet
- No Playwright coverage of the storefront or the sold-out states
