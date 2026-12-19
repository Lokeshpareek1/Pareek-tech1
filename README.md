# Pareek Tech website

A new, responsive Pareek Tech AI Solutions website with public company information, sign-in-gated AI chat, admin PDF/text knowledge, light/dark theme, and an email-only Connect form. Pareek Tech is the parent company behind Pareek Tech AI Solutions, founded by Lokesh Pareek. Contact form enquiries are directed to `pareektechai@gmail.com`. This new project is separate from the existing Netlify site; its header/footer link to https://pareek-tech1.netlify.app/ and it has not overwritten or been published to that site.

## Folder map

```text
client/src/pages/Home.tsx       Public landing page, chat, career guidance and contact form
client/src/pages/Admin.tsx      Password-protected teaching-style PDF library and text notes
client/src/index.css            Responsive styles and light/dark colors
client/public/                  Hero visual, crawler files and route manifest
server/pareek.ts                AI, document retrieval, admin session and API handlers
server/_core/index.ts           Express server and API registration
drizzle/schema.ts               Database schema
drizzle/                        Generated migration files
.env.example                    Safe environment variable template
shared/knowledge.ts              Multilingual relevance, source labels and PDF chunking
```

The site uses the project's existing React/Vite, Express, Drizzle and managed MySQL starter. Visitor email IDs, salted password hashes and imported knowledge-note text are retained in the database. Contact submissions are sent to the configured recipient and are not stored locally. Contact form details are sent to `pareektechai@gmail.com`; this app does not keep a second copy of that personal data.

## Local development

1. Install Node.js 20+ and pnpm 10.18, clone or download the project, then run `pnpm install`.
2. Copy `.env.example` to `.env` and fill in the values below. Never upload or commit `.env`.
3. Use a MySQL-compatible `DATABASE_URL` locally and run `pnpm db:migrate` after the project migration is available. The Manus-hosted project already supplies its managed DB connection.
4. For local AI chat, configure `OPENAI_API_KEY` and a model ID available to your OpenAI account in `OPENAI_MODEL`. In the Manus-hosted version, the managed Manus AI credentials are injected on the server and used automatically when no OpenAI key is set.
5. Create a Resend account, verify a sender domain/email address there, then set `RESEND_API_KEY` and `RESEND_FROM_EMAIL`. Resend will deliver every valid enquiry to the fixed recipient `pareektechai@gmail.com`. A verified sender is needed; do not invent an address that has not been verified.
6. Start the website with `pnpm dev` and open `http://localhost:3000`. Create a visitor account at `/login` with first name, last name, email and a password of at least 9 characters; email is the login ID. Older accounts without saved names are prompted to add first and last name before chatting. The large AI learning workspace has subject navigation outside the conversation area for AI, Python, Java, JavaScript, C/C++, SQL, web development, Data & ML and career guidance. Opening a subject asks which notes/topic the visitor needs and offers tailored quick-topic buttons. The selected subject is only a default: visitors can ask across subjects, such as requesting Python notes from the AI section or JavaScript guidance for a website. The AI prioritizes the explicit request, searches matching PDF/note passages and replies in the language/script of the latest visitor-authored message. Chat is available only after login. Visit `/admin` and enter the `APP_ADMIN_PASSWORD` you chose. The admin learning library lets you select or drag in multiple text-based PDFs (maximum 5 MB each), view documents as grouped cards, and remove an entire document. Extracted text is indexed for AI answers; scanned/image-only PDFs need OCR before upload. The AI can explain study material, give practical career exploration/skills/CV/interview guidance, and show document source labels when it used the library; labels from MCA-named PDFs are hidden under answers even though the PDF remains available to the AI. Chat avoids decorative asterisk bullets/formatting but keeps asterisks when they are real programming operators. If an answer is requested as a PDF, use “Save as PDF” and choose Save as PDF in the browser print dialog.

Pareek AI keeps simple facts concise, but gives learning, career and multi-step explanations a little more detail—usually 2–4 short paragraphs or a few useful bullets, with a brief example or next step when it helps. On site open, “PAREEK TECH / AI SOLUTIONS” appears in a short text-only animated intro before the page continues; sections and the chat image preview use restrained motion and respect reduced-motion settings. A signed-in visitor can ask for an image in English, Hinglish or Hindi; the server generates and saves it using the managed ImageService, and a visitor can request up to two images every ten minutes. Generated image URLs are retained in the visitor's session chat. The preview gently moves, but the generated asset itself is a still image, not a downloadable GIF or video. In standalone Netlify deployments, image generation also needs a separate server-side provider integration and secret; Manus API credentials are not provisioned automatically by Netlify. Each new question searches relevant uploaded PDF/note passages; source labels appear when those materials support the answer except for MCA-named labels.

## Environment variables

| Variable | Required for | Meaning |
| --- | --- | --- |
| `APP_ADMIN_PASSWORD` | Admin | A strong private password. It is checked server-side and is never returned to the browser. |
| `APP_ADMIN_SESSION_SECRET` | Admin and visitor sessions | Random signing key (at least 32 characters); generate with `openssl rand -base64 48`. |
| `OPENAI_API_KEY` | External/local AI | Optional on Manus. For Vercel/Render/local app, keep it in the server environment, never in a `VITE_*` variable. |
| `OPENAI_MODEL` | External/local AI | Model identifier currently available to your selected provider. |
| `OPENAI_BASE_URL` | External AI | Optional OpenAI-compatible endpoint; defaults to `https://api.openai.com/v1`. |
| `RESEND_API_KEY` | Contact form | Private Resend credential, set as an environment secret. |
| `RESEND_FROM_EMAIL` | Contact form | Sender accepted and verified by Resend, e.g. `Pareek Tech <contact@your-verified-domain.com>`. |
| `DATABASE_URL` | Notes database | MySQL-compatible connection string. Manus supplies this for its managed project. |
| `MANUS_API_URL`, `MANUS_API_KEY` | AI on Manus | Supplied by the managed server runtime; do not put them in browser code. |

No real keys/passwords are included in this repository. `.env.example` contains placeholders only. In Manus, use the protected Secrets input rather than pasting secrets into source code. For other hosts, add the same values in the host's server-side Environment Variables panel.

## What is protected

- `/api/pareek/auth/*` creates and manages visitor accounts with email-as-ID and scrypt password hashes. `/api/pareek/chat` requires the visitor’s signed HttpOnly session plus CSRF token, checks relevant database notes, and calls the server-side AI provider. It limits message size and request rate.
- `/admin` is only the admin interface. PDF import and note APIs verify a separate signed HttpOnly admin cookie and CSRF token; there is no public admin signup. Password guessing is rate limited. Each text PDF (up to 5 MB) is parsed server-side, capped at 120,000 extracted characters and stored as overlapping ~2,200-character searchable chunks. Scanned/image-only PDFs are not OCR-processed, and the original PDF file is not retained. The owner can remove all chunks for one document from the library.
- The email-only contact endpoint validates the address, rejects a filled honeypot and sends plain-text email through Resend. It returns the thank-you state only after the email provider accepts the message.
- Contact details are not retained by this project database. Delivery depends on Resend account setup and a verified sender address. The last provider test returned HTTP 403 and a read-only Resend domain check found no verified sending domain; verify a domain and use an accepted sender address before relying on delivery.

## Free deployment: understand the required services

This is **not a static-only website**: the AI endpoint, admin login, database and contact-email API need a server. Vercel/Netlify/Render can host the code, but each still needs a MySQL-compatible database and the server environment variables listed above. Their free plans and included database limits can change; check the providers' current official pricing before selecting a host. The easiest path for this already initialized project is to run and publish it from its managed Manus Webdev project, which already has a server and database. This source bundle is for your own Netlify work; it does not deploy to or overwrite the existing official `pareek-tech1.netlify.app` site.

For an external host, the general sequence is:

1. Push this project to your own Git provider.
2. Create a managed MySQL-compatible database and put its private `DATABASE_URL` in the web host settings.
3. Configure `APP_ADMIN_PASSWORD`, `APP_ADMIN_SESSION_SECRET`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `RESEND_API_KEY` and `RESEND_FROM_EMAIL` as server environment variables. Never prefix them with `VITE_` or expose them to a client build.
4. Build with `pnpm install --frozen-lockfile && pnpm build`; start with `pnpm start`. The project server listens on the host-provided `PORT`.
5. Apply the committed database migration once against the chosen database using `pnpm db:migrate`, then set the correct production environment values.
6. Add and verify the actual site domain and Resend sending domain; smoke-test chat, admin login and a contact message.

For **Render**, choose a Node web service (not Static Site), build command `pnpm install --frozen-lockfile && pnpm build`, start command `pnpm start`. For **Netlify**, a static frontend build alone will not provide the Express `/api/pareek/*` routes; keep a separate Node backend or adapt and test every API route as Netlify Functions with shared session handling and a reachable external MySQL database. The included `build:static` is only the frontend; admin, login, AI chat and contact sending will not work until their API backend is connected. Do not deploy this app into the official site's existing Netlify project unless you intentionally choose to replace that site's configuration. Always confirm current free allowances and database availability with the official hosting provider before creating an account or database; there may not be a permanently free production-grade MySQL service.
