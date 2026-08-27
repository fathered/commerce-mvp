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

No Requirement IDs are registered for Catalog in `docs/01-product/PRD.md` yet; the
migration comment references `PROD-001..007` informally. Do not treat the row below as
satisfying traceability — it is evidence-only until real Requirement IDs exist.

| Requirement/Risk | Evidence |
|---|---|
| Price range uses only active variants | `worker/domain/catalog/pricing.test.ts` |
| Public storefront sees ACTIVE products / active variants only | `supabase/migrations/20260827000100_catalog.sql` RLS policies (not yet pgTAP-tested) |
| `/api/v1/categories`, `/api/v1/products`, `/api/v1/products/:slug` respond correctly | manual verification only — no automated route/integration test yet |
