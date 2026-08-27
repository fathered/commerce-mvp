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
