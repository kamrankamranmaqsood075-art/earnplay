# EarnPlay manual transfers, security and sponsor-funded rewards

All real-money settings remain OFF by default. This branch is not production-ready until migrations, provider permission, email configuration, admin provisioning, tests and deployment checks are complete.

## Sponsor-funded Daily Ad Rewards
Daily Ad Rewards are funded only by separately received and admin-verified sponsor revenue. User deposits and subscription payments are not treated as sponsor revenue and cannot fund reward pools. Migration 0006 adds a sponsor-revenue receipt register and a database trigger that increases a reward pool only when a receipt record is inserted. The admin-only endpoint `POST /api/admin/rewards/funding` records the sponsor, unique receipt reference, amount, date received and verifying admin; the admin must independently confirm the funds have actually arrived before calling it.

Reward claims debit the selected pool and credit the wallet ledger with `funding_source='sponsor_ad_revenue'` in the same database transaction. Withdrawal requests reserve only this sponsor-funded reward balance. Deposits and other wallet credits are excluded. When an admin records a completed payout, the debit retains the sponsor-revenue funding source. Manual bank/wallet transfer is recorded only after the admin has independently sent and confirmed it; the endpoint does not send money automatically.

User-facing label: **Daily Ad Rewards**. Display concise, accurate conditions: rewards depend on eligible sponsor campaigns and available sponsor-pool funds; per-view amounts and daily limits are shown on the active plan. Do not describe rewards as guaranteed income, interest, investment returns, or a fixed return on a subscription. Plan purchases pay for the stated platform service, not a guaranteed profit.

## Database
Apply migrations in order: 0001_core_identity.sql through 0006_sponsor_revenue_funding.sql. Back up D1 and verify the existing schema before applying.

## Admin funding endpoint
- POST `/api/admin/rewards/funding` with `{poolId,sponsorName,receiptReference,amountPkr,receivedAt,notes?}`.
- Admin-only, same-origin, rate-limited. Sponsor/receipt references are unique per sponsor. Verify the sponsor payment has cleared before recording it; never record anticipated, user-deposit or subscription funds as sponsor revenue.

## Manual transfer compliance
Manual/P2P transfers, small amounts, or using different personal accounts do not automatically make business use permissible. Confirm the EarnPlay activity and account type with each bank/wallet provider in writing and obtain applicable legal/compliance advice. Never split/rotate accounts to evade limits or review. Never collect MPIN, OTP, passwords, card details or banking credentials.

## Admin transaction endpoints
All endpoints require a server-verified admin session, same-origin request and rate limit:
- POST /api/admin/deposits/review with {id, action: "approve"|"reject", note?}. Approval changes a pending request to approved and inserts one unique wallet credit in the same D1 batch. Rejection does not credit.
- POST /api/admin/withdrawals/review with {id, action: "approve"|"reject", note?}. Approval keeps the amount reserved; rejection releases the pending reservation.
- POST /api/admin/withdrawals/paid with {id, payoutAccountId, payoutReference}. Admin must first send the transfer manually and independently confirm it; this endpoint records the enabled payout account/reference and inserts one unique ledger debit. It does not send money.

## Email verification and password reset
Signup creates a user with no session and emails a 24-hour verification link. Login and authenticated sessions require email_verified_at.
POST /api/auth/verification/resend with {email} resends a verification link. POST /api/auth/password/forgot with {email} sends a 30-minute reset link and returns a generic response. POST /api/auth/password/reset with {token,password} consumes the one-time token, updates the password and increments session_version to invalidate all existing sessions.
UI routes: /signup, /login, /forgot-password, /reset-password. Tokens are stored as SHA-256 hashes, not plaintext.

## Required Cloudflare Worker secrets/vars
Set RESEND_API_KEY, EMAIL_FROM, APP_URL, SESSION_SECRET (32+ random characters), and the real D1 database binding/ID. Store secrets in Cloudflare, never Git.

## Remaining launch work
There is not yet an Admin Panel UI for creating/funding pools, defining plans, uploading sponsored creatives, and assigning placements. The funding API is present, but the operator still needs an admin UI. Plan purchase checkout is also not implemented; until it exists, subscription activation is a controlled admin action after independent payment verification. No migrations, build, typecheck or automated integration tests have been run. Keep payment switches, pools, plans and ads disabled until provider/legal checks, funding verification, terms and accounting are complete.
