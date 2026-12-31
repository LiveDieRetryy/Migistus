# MIGISTUS Kingdom

This directory is the separate `kingdom.migistus.com` frontend. It reuses the tested
Kingdom page and component source from the repository but exposes only Kingdom,
authentication, reset, and moderation routes.

The app does not connect directly to the database. Browser requests to `/api/*`
are forwarded server-to-server to the existing MIGISTUS backend, preserving
authentication cookies and all existing endpoint contracts.

## Local development

Run the public backend from the repository root:

```bash
npm run dev
```

Then run Kingdom on port 3001:

```bash
npm run dev:kingdom
```

Set `KINGDOM_BACKEND_URL` to `http://localhost:3000` if it is not already the
development default.

## Vercel project

Create a second Vercel project from the same repository. Keep the project root
at the repository root so that the Kingdom app can reuse the audited shared
source. Configure:

- Build command: `npm run build:kingdom`
- Output directory: `kingdom-app/.next`
- Install command: `npm ci`
- Domain: `kingdom.migistus.com`

Required Kingdom environment variables:

- `KINGDOM_BACKEND_URL=https://www.migistus.com`
- `NEXT_PUBLIC_PUBLIC_APP_URL=https://www.migistus.com`
- `KINGDOM_APP_BUILD=true`

Kingdom uses the existing authenticated polling fallbacks for notifications.
Do not configure `NEXT_PUBLIC_USE_SOCKETIO=true` there: its current Socket.IO
server and session cookie belong to the public deployment.

Only after the Kingdom deployment is accepted, set this on the existing public
Vercel project:

- `KINGDOM_APP_URL=https://kingdom.migistus.com`

That setting changes Admin password-reset links to the separate portal. Leaving
it unset preserves the current public-site reset flow during parallel testing.

Keep the existing public project unchanged. Do not remove `/kingdom` from the
public project until the separate deployment has completed the parallel-run
checklist in this repository.

## Updating page coverage

After adding or renaming a Kingdom page, run:

```bash
npm run sync:kingdom
```

The generated wrappers ensure the separate deployment remains limited to its
explicit route inventory.
