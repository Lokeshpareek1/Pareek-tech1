# Pareek Tech: full Netlify + shared backend setup

This package is arranged as **two separate Netlify sites** connected to **one Node API and one MySQL-compatible database**:

- Main website: public frontend, visitor login, AI chat, and contact form.
- Admin website: separate sign-in, PDF upload, text notes, edit/delete tools.
- Shared API/database: both sites use the same backend and database. Admin uploads are searchable by the main site's AI.

The backend is not a static site and cannot run as a plain Netlify publish folder. This project keeps it as a Node service (the included `render.yaml` is for Render) and makes both Netlify sites proxy `/api/*` requests to it. That proxy also keeps secure login cookies first-party on each Netlify site.

## You will create these services

1. One MySQL-compatible database, reachable by the Node backend.
2. One Node web service from this repository (Render blueprint: `render.yaml`).
3. Two Netlify sites imported from the same Git repository: one for the main site, one for the admin portal.

Use a **single database connection string** for the backend. Do not create separate databases for the two Netlify sites.

## Step 1 — Put the project in your own Git repository

Extract the supplied ZIP, create a private GitHub repository, and upload the extracted project files to its root. Do not upload a real `.env` file or paste keys into source code. The original site is not overwritten by this package; create new deployments until you decide to change your domain.

## Step 2 — Create the database

Create a MySQL-compatible database with network access from your Node host. Copy its connection string for the backend's `DATABASE_URL` setting. Keep the database password private.

## Step 3 — Deploy the shared API server

In Render, create a Blueprint from the repository and select `render.yaml`, or make a Node web service manually using:

- Build command: `pnpm install --frozen-lockfile && pnpm build`
- Start command: `pnpm start`
- Health check: `/api/health`

Set these **server-side** environment variables in Render:

- `DATABASE_URL`: the MySQL connection string from Step 2.
- `APP_ADMIN_PASSWORD`: a strong private admin password.
- `APP_ADMIN_SESSION_SECRET`: a random secret of 32+ characters. Generate one with `openssl rand -base64 48`.
- `OPENAI_API_KEY`: your AI provider key.
- `OPENAI_MODEL`: a model name available to that API key/provider.
- `RESEND_API_KEY`: optional until you enable contact-email delivery.
- `RESEND_FROM_EMAIL`: a sender identity verified in your Resend account; required with the Resend key.
- `NODE_ENV`: `production` (the manifest sets this already).

After the service is up, copy its HTTPS origin, for example `https://pareektech-api.onrender.com` (no trailing slash and no `/api`). Check `https://YOUR-API-HOST/api/health`; a healthy service responds with `{"status":"ok"}`.

Run the database migrations **once** against this database after `DATABASE_URL` is set. From a shell with this repository and the production `DATABASE_URL`, run `pnpm install --frozen-lockfile && pnpm db:migrate`. The backend will not have a knowledge library until its tables exist.

## Step 4 — Point both frontends to the same API

In both of these files, replace `https://YOUR-BACKEND-HOST` with the exact Render HTTPS origin:

- `client/public/_redirects`
- `admin-portal/public/_redirects`

For example, if Render assigned `https://pareektech-api.onrender.com`, the proxy line in both files should be:

```text
/api/* https://pareektech-api.onrender.com/api/:splat 200!
```

Commit and push that change. Do not use a secret in the redirect rule; the backend hostname is public, but its credentials remain private on the backend.

## Step 5 — Deploy the main website on Netlify

Import the GitHub repository as a new Netlify site. Set:

- Base directory: blank (repository root)
- Build command: `pnpm build:static`
- Publish directory: `dist/public`

The main app no longer contains the admin dashboard. The main site's AI chat still reads the same database that the admin portal updates.

## Step 6 — Deploy the separate admin site on Netlify

Import the **same** GitHub repository again as a second, separate Netlify site. Set:

- Base directory: blank (repository root)
- Build command: `pnpm build:admin`
- Publish directory: `admin-portal/dist`

Keep this site private to the people who need admin access where practical; the admin password and server-side rate limit are still required. The frontend contains no admin password or API key.

## Step 7 — Test the complete flow

1. Open the main site's `/api/health` route. It should show `status: ok` through the Netlify proxy.
2. Open the separate admin Netlify URL; sign in with `APP_ADMIN_PASSWORD`.
3. Upload a readable-text PDF of 5 MB or less, or add a short text note.
4. Confirm it appears in the admin library.
5. Sign in to the main site, ask Pareek AI a question answered by the PDF/note, and confirm the reply can use that material.
6. Test visitor signup/login and contact-email delivery after configuring the relevant server keys.

## Current external-host feature notes

- AI chat needs a valid `OPENAI_API_KEY` and `OPENAI_MODEL` on the backend. The Manus-hosted AI credentials are not automatically present on Render.
- Contact email needs Resend credentials and a verified sender address.
- This project's image generation and generated-image storage use Manus-only services in the supplied source. They will report unavailable on Render until a server-side image-generation and public-storage provider is integrated. Do not expose provider keys in Netlify.
- Scanned/image-only PDFs are not OCR-processed; use text-searchable PDFs.

## Netlify settings summary

| Site | Build command | Publish directory |
|---|---|---|
| Main website | `pnpm build:static` | `dist/public` |
| Separate admin | `pnpm build:admin` | `admin-portal/dist` |

The Node backend is deployed separately as a web service, not as a Netlify static site.
