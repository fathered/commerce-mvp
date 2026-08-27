# Operations Baseline

Environments:
- LOCAL
- TEST
- STAGING
- PRODUCTION

Production release requires human approval for:
- payment/refund changes
- inventory/point atomic logic
- RLS/auth changes
- destructive migrations
- secret/config changes

The foundation includes CI only. Production deployment automation remains intentionally opt-in.
