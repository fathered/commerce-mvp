# Commerce-MVP — PRD Baseline

## Product goal

A single-vendor commerce MVP usable from desktop and mobile browsers/PWA.

## V1 actor set

- Guest
- Member
- Admin

## V1 domains

- Authentication
- Catalog/Product/SKU
- Inventory
- Cart
- Checkout
- Order
- Payment
- Cancellation/Refund
- Points
- Shipping
- Review
- Admin/Audit

## Core invariants

- `available_stock >= 0`
- `completed_refund_total <= successful_payment_amount`
- `completed_refund_item_quantity <= ordered_quantity`
- `point_available_balance >= 0`
- PG-approved amount must equal the server-authoritative order payable amount.
- Historical OrderItem snapshots must not change when current Product data changes.
- Order, Payment, Shipment, and Refund states are separate.
- Payment/Refund history must not be rewritten as generic CRUD.

## Requirement ID families

`AUTH`, `PROD`, `INV`, `CART`, `ORDER`, `PAY`, `REFUND`, `POINT`, `REVIEW`, `ADMIN`, `NFR-*`.

For implementation, use the full Master PRD from the design phase and keep this file synchronized.
