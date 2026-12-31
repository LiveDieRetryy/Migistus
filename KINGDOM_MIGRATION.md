# Kingdom Portal Migration

The Kingdom migration is designed as an isolated frontend deployment, not a
second database or second copy of business logic.

## Preserved architecture

- `www.migistus.com`: existing public and supplier application
- `kingdom.migistus.com`: Kingdom frontend in `kingdom-app/`
- Existing MIGISTUS backend: authoritative authentication, database, Stripe,
  email, upload, support, payout, and lifecycle implementation
- Browser-to-Kingdom requests: same-origin
- Kingdom-to-backend requests: server-to-server proxy

No database migration is part of this work. Public and supplier API URLs remain
unchanged on the current deployment.

## Included Kingdom surface

The separate application includes:

1. Dashboard
2. Users and enforcement
3. Operations
4. Support
5. Payouts
6. Product lifecycle
7. Products and product pool
8. Marketing and email templates
9. Supplier applications and supplier product review
10. Analytics
11. Refunds
12. Moderation and reports
13. Voting and voting configuration
14. Coming-soon and live-drop management
15. Subscription tiers
16. Staff picks
17. Kingdom settings and Admin MFA recovery
18. Admin login, forgot-password, reset-password, and logout

The Admin login endpoint, MFA challenge, password reset, support, supplier,
product, order, payout, and other existing endpoints continue to run in the
public backend project. The Kingdom API proxy preserves cookies, query strings,
methods, request bodies, multipart uploads, and response headers.

## Security boundary

- The Kingdom proxy checks the request origin for state-changing methods.
- Protected pages are validated server-side against `/api/auth/status`.
- The backend must confirm an `Admin` tier before a protected page renders.
- All privileged backend endpoints retain their existing `requireAdmin` checks.
- Admin credentials are never stored in the Kingdom frontend.
- Kingdom responses set `X-Robots-Tag: noindex, nofollow, noarchive`.
- The existing public backend continues to enforce object-level authorization,
  rate limits, MFA, CSRF-origin controls, and session expiration.
- A Kingdom frontend deployment has no database, Stripe, SMTP, or payout
  credentials of its own.
- Admin accounts can receive `support`, `supplier_reviewer`, `operations`,
  `finance`, or `marketing` roles. The server enforces role permissions and
  optional per-user task overrides on every Admin API request.
- Staff logins land on role-specific `/staff/<role>` portals. The Super Admin
  can preview each workspace read-only from the crown menu.
- The Master Admin can assign roles, grant/deny individual tasks, inspect audit
  and security events, revoke sessions/trusted devices, and resolve approval
  requests from `/kingdom/system-status`.
- Staff accounts use a formal chain of command with supervisors and direct
  reports. Master Admin can invite, deactivate, remove, reassign, and override
  individual staff permissions from the same command center.
- Staff invitations contain a one-time 24-hour temporary password. Successful
  first login still requires email MFA and then routes to mandatory password
  and profile setup. Provisional sessions are blocked from every operational
  API until setup is completed.
- `PUBLIC_KINGDOM_REDIRECT` controls public Admin UI routing. It defaults to
  enabled; set it to `false` on the public project for immediate rollback to
  the retained `/kingdom` pages after redeploy.

## Environment configuration

Kingdom project:

- `KINGDOM_BACKEND_URL=https://www.migistus.com`
- `NEXT_PUBLIC_PUBLIC_APP_URL=https://www.migistus.com`
- `KINGDOM_APP_BUILD=true`

Existing public project, only after Kingdom acceptance:

- `KINGDOM_APP_URL=https://kingdom.migistus.com`

Without `KINGDOM_APP_URL`, Admin password-reset emails continue to use the
existing public reset page.

## Vercel configuration

Create a second Vercel project from the existing repository. Keep its root at
the repository root so shared audited source remains available.

- Install command: `npm ci`
- Build command: `npm run build:kingdom`
- Add `KINGDOM_APP_BUILD=true`; this lets Vercel's default `npm run build`
  command select the Kingdom build when project command fields are locked
- Output directory: `kingdom-app/.next`
- Domain: `kingdom.migistus.com`

## Validation matrix

Run the automated inventory and boundary checks before manual testing:

```bash
npm run audit:kingdom
npm run sync:kingdom
npm run build:kingdom
npm run smoke:kingdom
```

`audit:kingdom` traces the Kingdom, staff, and login page entry points through
their shared dependencies and verifies that every current API reference
resolve to an
existing backend route. The counts are intentionally checked in the generated
`kingdom-app/migration-audit.json` report.

Do not remove or redirect public `/kingdom` routes until every applicable item
is checked in staging and production:

### Authentication

- Valid Admin login
- Invalid password and rate limit
- MFA email challenge and expiry
- MFA recovery code and one-time use
- Logout
- Session expiry and revocation
- Forgotten Admin password
- Admin password reset and confirmation email
- Member and supplier sessions cannot open Kingdom pages

### Users and moderation

- User search and profile details
- Ban, unban, mute, and unmute
- Account activation and verification controls
- User deletion only for intended records
- Reports and report resolution
- Chat/report logs

### Suppliers

- Application list and detail data
- Approval, rejection, and revision request
- Supplier status changes
- Private document review and downloads
- Supplier document request creation
- Supplier product review
- Supplier inbox/conversation link
- Supplier email notification

### Products and lifecycle

- Existing product list including restricted statuses
- Product create, update, and delete
- Product image upload
- Supplier list for product assignment
- Coming-soon transition
- Live-drop create, update, and delete
- Lifecycle configuration and manual processing
- Voting configuration and poll changes
- Staff-pick management

### Commerce operations

- Refund list and decision
- Order/customer support context
- Payout list and filtering
- Payout hold and release
- Operations queue links
- Reconciliation/readiness actions

### Communications

- Support queue, notes, replies, and status
- Marketing preview and send
- Email-template list and edit
- Existing staff inbox/deep links
- Analytics and launch funnel

### Boundary and public regression

- `kingdom.migistus.com` is `noindex`
- Public product and message links return to the public site
- Images and uploaded files load through Kingdom
- Public login/registration still work
- Supplier login, dashboard, and verification still work
- Public checkout, Stripe, and webhooks still work
- Existing `/kingdom` remains operational during parallel run
- Crons continue to target the existing backend deployment

## Controlled cutover

1. Deploy Kingdom to a preview domain.
2. Configure its preview backend and public-site URLs.
3. Run the complete validation matrix.
4. Attach `kingdom.migistus.com`.
5. Repeat Admin, supplier-review, payout, and support smoke tests on the custom
   domain.
6. Run the public and supplier regression suite.
7. Set `KINGDOM_APP_URL` on the public project and redeploy it.
8. Operate both portals in parallel for an agreed observation period.
9. Redirect public `/kingdom` and `/admin-login` routes only after acceptance.
10. Keep rollback available until the observation period is complete.

## Rollback

The rollback has no database reversal:

1. Remove or unset `KINGDOM_APP_URL` on the public project.
2. Remove any public `/kingdom` redirect.
3. Continue using the existing public-site Kingdom routes.
4. Disable or unassign `kingdom.migistus.com`.

Because the backend and data never moved, sessions, users, products, suppliers,
orders, payouts, and support tickets remain intact throughout rollback.
