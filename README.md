# EarnPlay

EarnPlay is a Next.js application prepared for Cloudflare Workers with a D1 database using OpenNext.

## Local development

1. Install Node.js 22 and Python 3.12 or newer.
2. Run `npm install`.
3. Configure local Cloudflare/OpenNext bindings and required environment variables.
4. Run `npm run dev`.

## Required runtime configuration

- Cloudflare D1 binding named `DB`.
- Cloudflare Worker secret `SESSION_SECRET` with at least 32 characters of high-entropy random data.
- `RESEND_API_KEY`, `EMAIL_FROM`, and `APP_URL` for account verification and password reset emails.
- A real Cloudflare D1 database ID in `wrangler.jsonc`; replace the placeholder before deployment.

Never commit secrets, real account numbers, sponsor receipts, or production user data.

## Database migrations

Review and apply migrations in order, 0001 through 0011, to a backed-up D1 database. First test against a separate staging database. The repository test suite applies every migration to an in-memory SQLite database:

```sh
npm run test:db
```

## Validation

```sh
npm install
npm run check
npm run build
npx opennextjs-cloudflare build
```

GitHub Actions runs lint, TypeScript, database integration tests, Next.js build, and Cloudflare OpenNext build on pushes and pull requests. A successful CI run is required before merging.

## Important launch restrictions

- Deposits, withdrawals, reward pools, plans, sponsored ads and third-party network ad units are disabled by default.
- Reward pools may be funded only by independently verified sponsor advertising revenue. User deposits and plan subscription payments must never fund reward pools.
- Reward rates must be supported by real sponsor agreements and available pool balances. Dashboard estimates are not guaranteed earnings.
- Subscription checkout is not yet implemented; plan activation is a manual admin action after payment verification.
- Manual transfer details and real-money activity require bank/payment-provider permission and legal/compliance review before activation.
- Ordinary ad networks must not be used for incentivized views or clicks unless the provider's specific written terms permit it.
- Do not deploy to production until the D1 migrations, environment secrets, provider approval, security review, and end-to-end payment/reward tests have all been completed.
