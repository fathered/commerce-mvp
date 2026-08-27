# Data Model — Step 9 Baseline

The full physical model is implemented incrementally by vertical slice.

Foundation already includes:
- `public.users`
- `public.roles`
- `public.user_roles`
- `private` helper schema

Planned domain tables:
- categories/products/product_categories/product_images/product_variants
- inventory/inventory_reservations/inventory_movements
- carts/cart_items
- orders/order_items
- payments/payment_events
- refunds/refund_items
- shipments/shipment_items
- point_balances/point_transactions
- reviews/review_media
- business_policies/admin_audit_logs

Rules:
- UUID business PKs.
- KRW money uses integer/bigint, not floating point.
- transaction timestamps use `timestamptz`.
- no cascade deletion of transaction history.
- migrations are the schema source of truth.
