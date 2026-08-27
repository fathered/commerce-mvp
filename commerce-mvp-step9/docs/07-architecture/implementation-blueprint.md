# Implementation Blueprint — Step 9

Dependency direction:

`HTTP Route -> Application Use Case -> Domain`

Infrastructure is accessed through adapters. Domain code must not import React, Hono, Cloudflare, Supabase, or Toss.

Technology:
- React 19 + TypeScript + Vite
- Cloudflare Workers + Hono
- Supabase PostgreSQL/Auth/Storage
- Toss Payments
- Zod
- Vitest / pgTAP / Playwright
- GitHub Actions

Cross-table atomic mutations should use explicit PostgreSQL transactions/functions/RPC rather than assuming multiple client-library calls form one transaction.

## TypeScript compatibility pin

Although TypeScript 7 is the current npm latest, this foundation pins TypeScript 6.0.3
because the current stable `typescript-eslint` support range is `<6.1.0`.
Upgrade the compiler only after the lint toolchain officially supports the target version.
