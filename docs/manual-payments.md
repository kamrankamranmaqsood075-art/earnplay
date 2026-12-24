# Manual payment transfer foundation (EarnPlay)

This branch adds the database foundation for manual JazzCash, Easypaisa and bank-IBAN transfers. It does **not** claim to be a complete, deployable payment feature: the current repository has no `app/` routes/pages, no user-registration schema/migration, and no admin UI. The migration references the existing authentication model's `users(id)` table, which must be confirmed/created by the full application migration before deployment.

## Safety defaults

All controls default OFF:
- `payment_settings.manual_payments_enabled = 0`
- `deposits_enabled = 0`
- `withdrawals_enabled = 0`
- every `payment_methods.enabled = 0`

Do not turn these on until the operator has written confirmation from the relevant bank/wallet provider that the intended collection and payout activity is permitted for the account type, and has completed legal/compliance review. Personal consumer wallet terms and transaction limits apply. A screenshot or user-entered transaction ID is not proof of payment: an admin must independently confirm the incoming transfer in the official provider/bank account statement before approving. Never collect MPIN, OTP, passwords, or card details.

## Migration

Apply `db/migrations/0002_manual_payments.sql` only after the base users migration exists. For Cloudflare D1:

```sh
npx wrangler d1 migrations apply earnplay-db --remote
```

Check the D1 database name/ID and backup before applying. Do not run against production until the base schema and foreign keys have been checked.

## Intended workflow (not yet wired to UI/API)

1. Admin configures a permitted receiving account in `payment_methods`; it remains disabled until explicitly approved.
2. User submits amount, method and transaction reference. Store proof only in private object storage; never trust a public arbitrary URL.
3. Admin checks the actual account transaction independently, then approves/rejects.
4. Approved deposits create exactly one ledger credit in an atomic server-side operation.
5. Withdrawal requests reserve funds against the available balance. Admin approves, manually pays from the permitted account, records a bank/provider reference, then marks paid and creates exactly one ledger debit.
6. Admin actions require a server-verified admin session, CSRF/origin protection, audit logging, idempotency and rate limits.

## Important scope limitation

This is a schema-only foundation. The current repo lacks the Next.js app directory and complete user/admin schema, so deposit/withdrawal forms, authenticated route handlers, secure proof upload, balance reservation, review UI and tests must be implemented after the full app/base schema is added. Do not represent the website as accepting real money yet.
