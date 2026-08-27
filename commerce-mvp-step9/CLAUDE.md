# Commerce-MVP Engineering Constitution

## Mission

Build a production-oriented single-vendor ecommerce MVP for responsive web/PWA.
Correctness of money, inventory, points, authorization, and transaction history
takes precedence over feature velocity.

## Source-of-truth priority

Before implementation read, in order:

1. `docs/00-governance/decision-register.md`
2. `docs/01-product/PRD.md`
3. `docs/02-business-rules/`
4. `docs/04-domain/state-machines.md`
5. `docs/05-data/`
6. `docs/06-api/openapi.yaml`
7. `docs/08-security/`
8. `docs/09-test/RTM.md`
9. implementation code

If documents and code conflict, report the inconsistency. Do not silently choose one.

## Never invent business policy

Do not silently invent unresolved values for shipping, points, return fees,
purchase confirmation, refund allocation, quantity limits, review-image limits,
or rate limits. Check the Decision Register.

## Architecture

Dependency direction:

`HTTP Route -> Application Use Case -> Domain`

Domain code must not depend directly on React, Hono, Cloudflare, Supabase,
or Toss Payments.

## Trust boundary

Frontend validation is UX validation only.

Never trust client-supplied:
- price
- discount
- shipping fee
- inventory
- point balance
- payable amount
- role
- payment/refund state

The server is authoritative.

## Order

Preserve OrderItem snapshots.
Order and Payment states are separate.
Never perform generic direct status updates.

## Payment

- An Order may have multiple payment attempts.
- V1 permits at most one successful payment.
- Never mark PAID without authoritative PG confirmation.
- Provider amount must equal the server-authoritative Order payable amount.
- Confirmation is idempotent.
- Network timeout is not proof of failure.
- Query/reconcile uncertain provider state.
- Never delete payment history.

## Refund

- Refund is a new transaction, not a rewrite of Payment.
- Support `Payment 1:N Refund`.
- Preserve partial-refund and partial-quantity-refund capability.
- Never exceed successful payment amount or ordered quantity.
- Do not mark an Order CANCELLED before required refund succeeds.
- Refund commands are idempotent.

## Inventory

- Inventory is SKU/variant based.
- Never allow negative availability or invalid reserved/on-hand relationships.
- Reservation and confirmation must be atomic.
- Never use an unprotected `SELECT -> app check -> UPDATE` pattern.
- Preserve inventory movements; correct with compensating movements.

## Points

- Points are ledger-based.
- Balance may be a projection/cache only.
- Point consumption must be atomic.
- Do not rewrite historical PointTransactions; use compensating entries.

## Transaction boundary

Multiple `supabase-js` calls are not assumed to form one DB transaction.
Use an explicit transactional mechanism such as PostgreSQL function/RPC for
cross-table atomic mutations.

Do not unnecessarily hold DB transactions open across PG network calls.
Prefer prepare -> external call -> transactional internal commit -> reconciliation.

## Database

- Every schema change requires a migration.
- Money uses integer KRW amounts in V1.
- Transaction timestamps use `timestamptz`.
- Do not cascade-delete transaction history.
- Use DB constraints whenever they safely enforce invariants.

## Database function security

Prefer `SECURITY INVOKER`.
Use `SECURITY DEFINER` only when necessary, with empty `search_path`,
schema-qualified references, restricted EXECUTE grants, and documented rationale.

## Supabase security

RLS and GRANT are separate controls.
Never put service-role/secret credentials in browser code.
RLS must be tested.

## Admin

`ADMIN` is a Commerce application role, not a PostgreSQL `service_role`.
Admin does not mean unrestricted financial mutation.
Admins must not force Payment PAID or Refund COMPLETED or rewrite ledgers.

## API

Endpoints represent business operations, not generic table CRUD.
Each endpoint must define requirement, actor, auth/authz, request/response,
errors, business rule, state transition, idempotency, and tests.

## Input validation

Use allow-listed request schemas. Prevent mass assignment.
Never pass arbitrary request objects directly into database updates.

## Webhooks

Assume duplicate, delayed, reordered and retried delivery.
Handlers must be idempotent and provider state should be reverified when needed.

## Logging

Never log passwords, JWTs, Authorization headers, service keys, Toss secrets,
raw guest lookup tokens, or unnecessary full PII.

## Testing

Every Requirement maps to tests; meaningful tests map back to Requirements/Risks.
Critical commerce flows need applicable Unit, DB, Integration, Authorization,
Concurrency, Failure, E2E and UAT evidence.

Never weaken assertions merely to make CI pass.
Every forbidden state transition needs a negative test.

## Definition of Done

A screen working is not DONE.

DONE requires consistency across:
Requirement -> Acceptance Criteria -> Business Rule -> Domain Model ->
DB/API -> Tests -> Security review -> RTM -> Documentation.

## Prohibited actions

Do not:
- invent OPEN decisions
- bypass failing tests
- disable RLS to fix auth bugs
- expose secrets
- rewrite financial/stock/point history
- bypass migrations
- silently perform destructive DB operations
- force impossible state transitions
- deploy Production without explicit human approval
- use real customer data as test fixtures

## Working procedure

Before coding:
1. identify Requirement IDs
2. read Decision Register
3. read applicable rules/state machines
4. inspect DB/API contracts
5. inspect tests
6. identify impact scope

After coding:
1. review diff
2. run required tests
3. update RTM
4. update impacted docs
5. report assumptions/unverified areas
6. identify human-review requirements

## Completion report

### Requirements
- ...

### Implemented
- ...

### Files changed
- ...

### Tests passed
- ...

### Tests not run / not verified
- ...

### Open decisions
- ...

### Risks
- ...

### Human review required
- ...

Never report DONE if required verification has not been performed.
