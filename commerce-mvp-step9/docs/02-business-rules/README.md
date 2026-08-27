# Business Rules — Baseline

Critical rules:

1. Client-supplied price, inventory, point balance, role and payment/refund state are never authoritative.
2. Order creation revalidates product/SKU/price/stock/quantity/shipping/points.
3. One Order may have multiple Payment attempts, but V1 allows at most one successful Payment.
4. Payment confirmation and Refund commands are idempotent.
5. External timeout is an unknown result until the provider state is queried/reconciled.
6. Inventory reservation is atomic; never implement as unprotected `SELECT -> app check -> UPDATE`.
7. Refund is a new transaction. Payment history is not overwritten.
8. Points are ledger-based; balance may be a projection only.
9. Admin is not allowed to force impossible financial states.
10. Every critical admin mutation creates audit evidence.
