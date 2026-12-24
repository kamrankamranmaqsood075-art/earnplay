# EarnPlay manual transfer foundation

This branch contains a database foundation for manually reviewed deposits and withdrawals. Supported transfer labels are JazzCash, Easypaisa, SadaPay, UPaisa and bank IBAN. It is **not yet a complete payment feature**: this repository currently has no `app/` pages/routes, no complete base user migration, and no admin interface.

## Account-use and compliance warning

Calling a transfer "peer-to-peer", keeping it manual, using small amounts, or paying withdrawals from a different personal account does not by itself establish that the activity is permitted. SBP's AML/CFT framework generally restricts personal accounts being used for business purposes, with a limited exception for certain proprietorships, small businesses and professions where the bank is satisfied with the customer's KYC profile, purpose and expected turnover. The account provider's own terms and approval still matter.

Before accepting customer funds, obtain written confirmation from each relevant bank/wallet provider that the described EarnPlay activity and account type are permitted. Do not split transactions, rotate personal accounts, or use different accounts to avoid limits, review or reporting. If a provider requires a business/merchant account, use that route. This project does not determine whether EarnPlay's game/reward model is legally permitted.

## Safety defaults

All controls default OFF:
- `payment_settings.manual_payments_enabled = 0`
- `deposits_enabled = 0`
- `withdrawals_enabled = 0`
- every receiving method and payout source defaults disabled

Never enable real-money flows until provider permission and legal/compliance checks are complete. A screenshot or user-entered transaction ID is not proof of payment: an admin must independently confirm the incoming transfer in the official provider/bank account before approving. Never collect MPIN, OTP, passwords, card details or banking login credentials.

## What the schema supports

- `payment_methods`: admin-managed receiving destinations for deposits (JazzCash, Easypaisa, SadaPay, UPaisa or bank IBAN).
- `deposit_requests`: user-submitted deposit claims awaiting admin verification.
- `payout_accounts`: admin-managed outgoing accounts; the admin can choose the actual permitted source account for each manual payout.
- `withdrawal_requests`: user payout requests and admin review/payment references.
- `wallet_ledger`: append-only accounting entries with a uniqueness constraint against duplicate request postings.

The schema does not move money, verify bank transfers, reserve balances, or authenticate admin actions by itself.

## Migration

Apply `db/migrations/0002_manual_payments.sql` only after the base `users(id)` table and earlier migrations are present. Verify the D1 database name/ID and take a backup before applying. Do not apply to production until the base schema and foreign keys have been checked.

## Intended workflow (not yet wired to UI/API)

1. Admin configures a receiving account in `payment_methods`; it stays disabled until provider permission is confirmed.
2. User submits amount, method and transfer reference. Proof, if collected, must be stored in private object storage, not an arbitrary public URL.
3. Admin independently checks the official incoming account statement and approves or rejects the request.
4. An approved deposit creates exactly one ledger credit in an atomic server-side operation.
5. Withdrawal requests reserve funds against the available balance. Admin chooses an enabled, permitted source in `payout_accounts`, manually sends the transfer, records its provider reference, and marks the request paid.
6. Admin actions require server-verified admin sessions, CSRF/origin protection, audit logging, idempotency, rate limits and atomic balance handling.

## Scope limitation

This is a schema and documentation foundation only. User deposit/withdrawal forms, authenticated API routes, secure proof upload, balance reservation, admin review UI, payout-account selection, audit logging and tests still need to be implemented. Do not represent the site as accepting real money yet.

## Authentication and transaction API implementation (branch work)

The current branch now adds:
- `POST /api/auth/signup`: public user registration; assigns the `user` role server-side, hashes passwords with the existing PBKDF2 helper, rate-limits attempts and starts a signed HttpOnly session.
- `POST /api/auth/login`: verifies the password hash, checks that the account is active, rate-limits attempts and starts a session.
- `POST /api/auth/logout`: clears the session.
- `POST /api/wallet/deposits` and `GET /api/wallet/deposits`: authenticated deposit claims and request history. A claim remains pending and does not credit the wallet.
- `POST /api/wallet/withdrawals` and `GET /api/wallet/withdrawals`: authenticated withdrawal requests and history. The request is accepted only if the global switches are enabled and the available ledger balance covers it; pending/approved requests are deducted from available balance in the conditional insert.
- `0003_payment_reference_guard.sql`: prevents reusing a transaction reference for the same receiving method.

Signup and login pages are at `/signup` and `/login`. This is an initial authentication/API layer, not a complete launch-ready payment service. Email verification, password reset, admin transaction review UI/API, payout execution/mark-paid API, secure private proof upload, comprehensive audit trail and automated integration tests remain outstanding. The deposit API currently accepts a transfer reference and optional sender-account hint; it does not accept proof uploads.

**Do not enable payment switches yet.** The endpoints deliberately reject deposit/withdrawal submissions while the settings are OFF. Do not apply migrations to production until a complete migration review, D1 backup, base schema verification and provider/legal checks are complete.
