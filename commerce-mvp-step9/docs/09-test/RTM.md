# RTM — Executable Foundation

| Requirement/Risk | Evidence |
|---|---|
| NFR-REL: Worker API reachable | `tests/e2e/foundation.spec.ts` |
| NFR-REL: Domain transition guard | `worker/domain/order/state-machine.test.ts` |
| NFR-SEC: Commerce identity separated from auth identity | foundation migration + pgTAP |
| NFR-SEC: role tables not directly exposed | `001_foundation.test.sql` |
| NFR-SEC: explicit user RLS | foundation migration + pgTAP |
| DB-GOV: migrations source of truth | `supabase/migrations/` + CI |
| TEST-GOV: unit/db/e2e layers exist | Vitest + pgTAP + Playwright config |

Every Step 10+ vertical slice must add Requirement IDs and forward/reverse traceability here.

## Step 10: Catalog (public read-only)

No Requirement IDs are registered for Catalog or Inventory in `docs/01-product/PRD.md`
yet; the catalog migration references `PROD-001..007` informally. Traceability is
therefore evidence-only until the PRD registers real Requirement IDs — this is an
open item, not a satisfied one.

| Requirement/Risk | Evidence |
|---|---|
| Price range uses only active variants | `worker/domain/catalog/pricing.test.ts` |
| Public storefront sees ACTIVE products / active variants only | `supabase/tests/database/002_catalog.test.sql` |
| No client role can write catalog tables | `supabase/tests/database/002_catalog.test.sql` |
| `/api/v1/categories`, `/api/v1/products`, `/api/v1/products/:slug` behave correctly | `worker/routes/public/catalog.test.ts` |
| Repository failures are not leaked to the client | `worker/routes/public/catalog.test.ts` |

## Step 10: Inventory

| Requirement/Risk | Evidence |
|---|---|
| `available_stock >= 0` is enforced by the database, not application code | `inventory_reserved_within_on_hand` constraint + `supabase/tests/database/003_inventory.test.sql` |
| Reservation is atomic; no unprotected `SELECT -> check -> UPDATE` | single-statement claim in `private.reserve_inventory` + `003_inventory.test.sql` |
| Concurrent reservations cannot oversell | `scripts/verify-inventory-concurrency.sh` (`pnpm test:db:concurrency`) |
| Reserve/release/confirm commands are idempotent | `003_inventory.test.sql` (replayed key reuses the original reservation; repeated release does not double-credit) |
| Inventory movements are preserved; corrections are compensating rows | append-only triggers + `003_inventory.test.sql` |
| An adjustment cannot drop on-hand below reserved | `private.adjust_on_hand` guard + `003_inventory.test.sql` |
| Stock counts are not exposed to client roles | no table grants + `public.variants_in_stock` boolean projection, asserted in `003_inventory.test.sql` |
| Unknown availability is never treated as purchasable | `worker/domain/inventory/availability.test.ts`, `worker/routes/public/catalog.test.ts` |
| An inactive variant is never purchasable | `worker/routes/public/catalog.test.ts` |

### Verification status

- Vitest: 32 tests passing (`pnpm test`).
- pgTAP: 67 assertions passing across `001`/`002`/`003`.
- Concurrency: `scripts/verify-inventory-concurrency.sh` passing.
- pgTAP and the concurrency script were run against a local PostgreSQL 16 cluster
  with pgTAP, not against a full local Supabase stack (this environment's egress
  policy blocks the Supabase Docker images). Supabase-managed objects (`auth.users`,
  `auth.uid()`, the `anon`/`authenticated` roles) were stubbed for that run, so the
  results verify the migrations and RPC logic but **not** Supabase's own RLS/GRANT
  wiring end to end. Re-run `pnpm db:reset && pnpm test:db` on a machine that can
  start local Supabase before treating this as fully verified.
- Not covered: E2E coverage of the storefront still only asserts the Step 9
  foundation page; no Playwright test exercises the catalog or the sold-out states.
