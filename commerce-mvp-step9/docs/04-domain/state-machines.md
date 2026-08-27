# State Machines — Baseline

## Order

`PENDING_PAYMENT -> PAID -> PREPARING -> SHIPPED -> DELIVERED -> COMPLETED`

Cancellation paths:
- `PENDING_PAYMENT -> CANCELLED`
- `PAID/PREPARING -> CANCELLED` only after required refund succeeds.

Forbidden examples:
- `CANCELLED -> PAID`
- `COMPLETED -> PENDING_PAYMENT`

## Payment

`READY -> IN_PROGRESS -> PAID`

Failure:
`IN_PROGRESS -> FAILED`

Refund:
- `PAID -> PARTIALLY_REFUNDED -> REFUNDED`
- `PAID -> REFUNDED`

## Refund

`REQUESTED -> PROCESSING -> COMPLETED | FAILED`

Completed financial states are facts; generic CRUD must not move them backwards.
