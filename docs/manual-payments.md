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