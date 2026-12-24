# EarnPlay manual transfers and account security

All real-money settings remain OFF by default. This branch is not production-ready until migrations, provider permission, email configuration, admin provisioning, tests and deployment checks are complete.

## Manual transfer compliance
Manual/P2P transfers, small amounts, or using different personal accounts do not automatically make business use permissible. Confirm the EarnPlay activity and account type with each bank/wallet provider in writing and obtain applicable legal/compliance advice. Never split/rotate accounts to evade limits or review. Never collect MPIN, OTP, passwords, card details or banking credentials.

## Database
Apply migrations in order: 0001_core_identity.sql, 0002_manual_payments.sql, 0003_payment_reference_guard.sql, 0004_admin_auth_security.sql. The latest migration adds verified-email state, session-version revocation, hashed one-time tokens, admin audit logs and the payout-account reference on withdrawals. Back up D1 and verify the existing schema before applying.

## Admin transaction endpoints
All endpoints require a server-verified admin session, same-origin request and rate limit:
- POST /api/admin/deposits/review with {id, action: "approve"|"reject", note?}. Approval changes a pending request to approved and inserts one unique wallet credit in the same D1 batch. Rejection does not credit.
- POST /api/admin/withdrawals/review with {id, action: "approve"|"reject", note?}. Approval keeps the amount reserved; rejection releases the pending reservation.
- POST /api/admin/withdrawals/paid with {id, payoutAccountId, payoutReference}. Admin must first send the transfer manually and independently confirm it; this endpoint records the enabled payout account/reference and inserts one unique ledger debit. It does not send money.
All actions create an admin audit record. The unique ledger request key prevents duplicate credit/debit postings.

## Email verification and password reset
Signup creates a user with no session and emails a 24-hour verification link. GET /api/auth/verify-email?token=... consumes it and marks the email verified. Login and authenticated sessions require email_verified_at.
POST /api/auth/verification/resend with {email} resends a verification link. POST /api/auth/password/forgot with {email} sends a 30-minute reset link and returns a generic response. POST /api/auth/password/reset with {token,password} consumes the one-time token, updates the password and increments session_version to invalidate all existing sessions.
UI routes: /signup, /login, /forgot-password, /reset-password. Tokens are stored as SHA-256 hashes, not plaintext.

## Required Cloudflare Worker secrets/vars
Set RESEND_API_KEY (email API key), EMAIL_FROM (verified sender address/domain), APP_URL (public HTTPS origin, no trailing slash), SESSION_SECRET (32+ random characters), and the real D1 database binding/ID. Store secrets in Cloudflare, never Git.

## Remaining launch work
There is no admin UI in this change. Admin accounts must be provisioned privately; never add public admin signup. Existing admin accounts need email_verified_at populated by a controlled owner-only procedure after verifying the admin email. Email delivery requires a verified sender domain/provider account. No migrations, build, typecheck or automated integration tests have been run. Keep payment switches OFF until provider/legal checks are complete.

## Sponsored reward workflow (migration 0005)
Apply `0005_sponsored_rewards.sql` after migrations 0001–0004. It creates separately funded reward pools, reward plans, sponsored creatives, plan-to-placement assignments, subscriptions, viewing sessions and idempotent reward claims. A database trigger debits the selected pool and credits the existing wallet ledger in the same database transaction as the claim insert. Rewards are PKR integer amounts; plans require a positive per-view amount and a timer between 5 and 3600 seconds. Pools, plans and ads are disabled by default and no pool is pre-funded.

Member endpoints:
- GET `/api/rewards/ads`: returns only sponsored placements assigned to the member's active plan, plus plan limits and pool availability.
- POST `/api/rewards/start` with `{adId}`: creates a server-timed session after checking active subscription, assigned ad, daily claim count, enabled pool and available funds.
- POST `/api/rewards/claim` with `{sessionId}`: rejects early, expired, duplicate or over-limit claims. A unique claim record and DB triggers debit the dedicated pool and post one wallet-ledger credit.

Member page: `/rewards`. The browser timer is only a display; the server timestamp is authoritative. No third-party network ad is included in the rewarded flow and users are not asked to click sponsor links. Sponsor destination links are optional and separate from reward eligibility.

Admin endpoint:
- POST `/api/admin/rewards/subscriptions/activate` with `{userId,planId,endsAt?}`: activates an enabled plan after the operator has independently verified the plan purchase. It expires the user's previous active subscription and records an admin audit entry. This is a post-payment activation hook, not an integrated checkout/payment confirmation system.

Important unfinished admin work: there is not yet an Admin Panel UI or admin API for creating/funding pools, defining plans, uploading sponsored creatives, and assigning placements. Those must be completed before the operator can configure the module without SQL/code. Plan purchase checkout is also not implemented; until it exists, subscription activation is a controlled admin action after payment verification. Pool funding must represent actual, separately received sponsor/platform revenue, never be funded by assuming user deposits are revenue. Keep pools/plans/ads disabled until funding, terms, legal review and accounting are verified.
