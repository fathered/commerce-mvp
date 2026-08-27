# Decision Register — Step 9 Baseline

Status vocabulary: `BASELINE`, `PROVISIONAL`, `OPEN`.

| ID | Decision | Value | Status |
|---|---|---|---|
| DEC-001 | Business model | Single-vendor | PROVISIONAL |
| DEC-003 | Client | Responsive Web + PWA | PROVISIONAL |
| DEC-004 | Hosting | Cloudflare Workers | PROVISIONAL |
| DEC-005 | DB | Supabase PostgreSQL | PROVISIONAL |
| DEC-006 | Auth | Supabase Auth | PROVISIONAL |
| DEC-007 | Storage | Supabase Storage | PROVISIONAL |
| DEC-008 | PG | Toss Payments | PROVISIONAL |
| DEC-073 | Frontend | React + TypeScript + Vite | BASELINE |
| DEC-074 | Backend | Cloudflare Workers + Hono | BASELINE |
| DEC-075 | Data/Auth | Supabase | BASELINE |
| DEC-076 | Package manager | pnpm | BASELINE |
| DEC-077 | Repo | Single application repository | BASELINE |
| DEC-078 | Cross-table atomic mutation | PostgreSQL function/RPC | BASELINE |
| DEC-079 | Tests | Vitest + pgTAP + Playwright | BASELINE |
| DEC-080 | Delivery model | Vertical Slice | BASELINE |

## OPEN decisions

Do not hard-code these until explicitly approved:

- Naver login in V1
- base shipping fee
- free-shipping threshold
- customer-fault return shipping fee
- point earning rate
- point expiry
- minimum point use
- automatic purchase-confirmation period
- partial-refund point allocation
- free-shipping recalculation after partial refund
- review image count/size limits
- guest-order lookup UX details
- API rate limits
- admin PII masking
- reconciliation schedule
