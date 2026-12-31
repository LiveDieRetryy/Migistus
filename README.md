# MIGISTUS

MIGISTUS is a community-powered commerce platform. Members vote products into a
product lifecycle, pledge toward community drops, purchase through wallet-backed
orders, and participate in profiles, social feeds, and direct messaging.

## Stack

- Next.js 16 Pages Router and React 19
- TypeScript and Tailwind CSS
- Vercel Postgres
- Stripe for wallet deposits and subscriptions
- Custom Node server with Socket.IO for local/persistent-node deployment
- Nodemailer, Web Push, Vercel Blob, and Sentry

## Core Flows

- `voting` -> `coming-soon` -> `community-drops` -> `recently-completed`
- Supplier application -> admin approval -> supplier account and products
- Stripe wallet deposit -> idempotent webhook -> wallet ledger credit
- Wallet order -> server-priced product lines -> atomic order and debit
- Direct conversation -> permission-checked room -> real-time Socket.IO delivery

## Roles

- **Initiate**: standard member
- **Guild**: paid member
- **MIGISTUS**: premium member
- **Supplier**: supplier portal access
- **Admin**: Kingdom operations console

Authorization is derived from the server session cookie. Browser storage is not
an authentication authority.

## Project Structure

- `src/pages`: public, member, supplier, admin, and API routes
- `src/components`: shared interface and domain components
- `src/lib`: database, session, commerce, validation, email, and integrations
- `src/hooks`: client-side data and realtime hooks
- `src/utils`: lifecycle and legacy support utilities
- `db/schema.sql`: baseline schema for a new database
- `db/migrations`: ordered, tracked schema additions
- `tests`: focused regression tests

## Local Development

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Configure `.env.local`. The required names depend on enabled features:

   - `POSTGRES_URL`
   - `STRIPE_SECRET_KEY`
   - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - `STRIPE_GUILD_PRICE_ID`
   - `STRIPE_MIGISTUS_PRICE_ID`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
   - `NEXT_PUBLIC_APP_URL`
   - `NEXT_PUBLIC_SENTRY_DSN`
   - `CRON_SECRET`

3. Apply schema and ordered migrations:

   ```powershell
   npm run db:migrate
   ```

4. Optionally import legacy JSON data:

   ```powershell
   npm run db:migrate:data
   ```

5. Start the custom Next.js/Socket.IO server:

   ```powershell
   npm run dev
   ```

The application is available at `http://localhost:3000`.

## Validation

```powershell
npm test
npm run build
```

## Operational Notes

- Wallet orders are the currently supported direct product checkout method.
  Unsupported client card submissions are rejected rather than recorded as paid.
- Stripe wallet deposits are credited by the verified webhook and are idempotent.
- Product lifecycle transitions are persisted by the server lifecycle processor.
- Direct messages use the `conversations` + `direct_messages` model.
- The custom Node server is required for Socket.IO. Serverless-only deployments
  should use the SSE implementation or an external realtime provider.
- `npm run db:migrate` is safe to rerun; applied migration files are recorded in
  `schema_migrations`.
