# EarnPlay manual transfers, security and sponsor-funded rewards

All real-money settings remain OFF by default. This branch is not production-ready until migrations, provider permission, email configuration, admin provisioning, tests and deployment checks are complete.

## Sponsor-funded Daily Ad Rewards
Daily Ad Rewards are funded only by separately received and admin-verified sponsor revenue. User deposits and subscription payments are not treated as sponsor revenue and cannot fund reward pools. Migration 0006 adds a sponsor-revenue receipt register and a database trigger that increases a reward pool only when a receipt record is inserted. The admin-only endpoint `POST /api/admin/rewards/funding` records the sponsor, unique receipt reference, amount, date received and verifying admin; the admin must independently confirm the funds have actually arrived before calling it.

Reward claims debit the selected pool and credit the wallet ledger with `funding_source='sponsor_ad_revenue'` in the same database transaction. Migration 0009 adds database guards: sponsor credits must match a real reward claim, sponsor debits must match a paid sponsor-funded withdrawal, withdrawals cannot reserve more than the available sponsor-funded balance, and wallet-ledger/sponsor-receipt rows are append-only. Withdrawal requests reserve only this sponsor-funded reward balance. Deposits and other wallet credits are excluded. When an admin records a completed payout, the debit retains the sponsor-revenue funding source. Manual bank/wallet transfer is recorded only after the admin has independently sent and confirmed it; the endpoint does not send money automatically.

User-facing label: **Daily Ad Rewards**. Display concise, accurate conditions: rewards depend on eligible sponsor campaigns and available sponsor-pool funds; per-view amounts and daily limits are shown on the active plan. Do not describe rewards as guaranteed income, interest, investment returns, or a fixed return on a subscription. Plan purchases pay for the stated platform service, not a guaranteed profit.

## Database
Apply migrations in order: 0001_core_identity.sql through 0009_sponsor_funding_guards.sql. Back up D1 and verify the existing schema before applying.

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
Admin UI routes added on this branch: `/admin/rewards` manages sponsor pools, sponsor-revenue receipts, plans, sponsored creatives and plan placements; `/admin/transactions` manages payment switches/limits, incoming/outgoing account records and pending transaction reviews. These are partial admin controls, not yet a complete site-wide settings console. Seven disabled service tiers are seeded by migration 0008 (PKR 200, 500, 1,000, 3,000, 5,000, 8,000 and 10,000; each 20 days). Their daily ad-view limits are 1, 3, 5, 15, 25, 40 and 50. The PKR 1 per-view amount is only a non-production placeholder; an admin must replace it with an amount supported by actual sponsor contracts and verified pool funding. All tiers remain disabled by default. Plan activation now derives its end date from the configured duration. Plan purchase checkout is not implemented; until it exists, subscription activation is a controlled admin action after independent payment verification. Other site-wide controls (user moderation, announcements, referral policy, legal pages and general ad/network integrations) are not yet implemented. No migrations, build, typecheck or automated integration tests have been run. Keep payment switches, pools, plans and ads disabled until provider/legal checks, funding verification, terms and accounting are complete.


## Admin UI routes added in this branch
- `/admin/rewards`: manage reward pools, record independently verified sponsor receipts, configure service plan price/duration/view limits/reward rate, create sponsored ad records, enable/disable ads and assign ads to plans.
- `/admin/transactions`: configure manual-payment switches and amount limits, manage incoming JazzCash/EasyPaisa/SadaPay/UPaisa/bank IBAN records, manage outbound payout accounts, and review pending deposits and sponsor-funded withdrawals.
- All real-money switches, pools, plans and ads remain OFF by default. Do not enable them until provider permission, legal review, backups, migrations and tests are complete.
