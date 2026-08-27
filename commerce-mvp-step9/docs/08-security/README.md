# Security Baseline

Defense in depth:

1. Authentication
2. Commerce API authorization
3. Input allow-list validation
4. Domain state machine
5. PostgreSQL GRANT
6. RLS
7. DB constraints/unique indexes
8. Audit and reconciliation

Never expose to browser code:
- Supabase service-role/secret keys
- DB passwords
- Toss secret keys

Critical transaction tables are server-write-only.

`ADMIN` is an application role, not `service_role`.

RLS and GRANT are separate controls and both must be tested.
