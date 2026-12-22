# Nook & Co. — E-Commerce Store

A responsive full-stack e-commerce project featuring a complete storefront, shopping cart, checkout flow, order history, and an admin dashboard.

## Features

- Product browsing, search, filtering, sorting, product details, and favorites.
- Shopping bag with quantity controls and browser persistence.
- Signed, expiring HS256 JWTs, server-side role authorization, and user-scoped order access.
- Checkout with server-calculated amounts, transactional stock deduction, and order history.
- Admin product creation, editing, archiving, inventory management, and order status management.
- Responsive layouts and original sample product photography.

## Technology stack

React, TypeScript, Vinext, Cloudflare Workers, Cloudflare D1 (SQLite), Drizzle migrations, Web Crypto JWT (HS256).

## Run locally

Prerequisites: Node.js 22.13 or newer, npm, and Git.

Open a terminal in the extracted project folder (the folder containing package.json).

1. Install the pinned dependencies:

   ```bash
   npm ci
   ```

2. Create a private local JWT secret. This works on Windows, macOS, and Linux:

   ```bash
   node -e "require('fs').writeFileSync('.dev.vars','JWT_SECRET='+require('crypto').randomBytes(32).toString('hex')+String.fromCharCode(10),{flag:'wx'})"
   ```

   Do not commit .dev.vars. If you already created it, skip this command.

3. Build once so the local Worker/D1 configuration is generated:

   ```bash
   npm run build
   ```

4. Initialize the local database (**run only once per fresh local database**):

   ```bash
   node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_lively_barracuda.sql
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

   Open http://localhost:5173 (or the localhost URL printed by the dev server).
   Use **Account → Sign in with ChatGPT** to activate the local mock identity.
   This is a local-only test account, not actual ChatGPT authentication.
   The first local account receives the administrator role; then use **My account → Admin dashboard**.

## Authentication and hosting

The hosted implementation uses trusted ChatGPT Sites identity headers to establish
identity, then issues short-lived HS256 JWTs which are validated against the user
and server-side role on protected API routes. No secret is included in this export.
Browser clients cannot assign themselves an administrator role. The owner-private
host provisions the first authenticated account as administrator.

**Important:** The portable Vite development mode mocks identity only on localhost.
It is not an authentication provider for a public app. Do not deploy the Worker
directly onto a public internet endpoint without implementing real identity
verification or a trusted authentication gateway that strips spoofable headers.
For independent public deployment, integrate real signup/login or OAuth and
designate the admin account through trusted configuration. Configure the D1 binding
and generate a new strong JWT_SECRET via your host's secret manager. The export
intentionally omits the original hosting project ID.

Checkout records pay-on-delivery orders; it does not charge cards or integrate a
payment gateway. Sample catalog data is fictional. Additional security review,
end-to-end testing, real fulfillment, tax, payment, and privacy policies are needed
for a real commercial launch.

## Source layout

- app/page.tsx — Storefront, cart, checkout, account, and admin UI
- app/globals.css — Responsive styling
- app/api/store/[...path]/route.ts — JWT sessions and REST endpoints
- app/chatgpt-auth.ts — Trusted platform identity adapter
- db/schema.ts — Database definitions
- drizzle/ — Schema migrations
- lib/catalog.ts — Sample products and shared types
- public/ — Original product and hero imagery
- worker/index.ts — Cloudflare Worker entry point
- vite.config.ts — Vite/Vinext and D1 configuration

## Push to GitHub

Create an empty GitHub repository (do not add a README or .gitignore there if
you intend to use the commands below). Run the following in the project root
and replace YOUR_USERNAME and YOUR_REPOSITORY with your own details.

```bash
git init
git add .
git commit -m "Initial e-commerce project"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

If Git is not configured, set your user.name and user.email first.
Do not upload node_modules, dist, .wrangler, .sites-runtime, or .dev.vars.

## Verification

The original hosted project passed the TypeScript check, production build,
and local D1 schema/database checks. Authenticated browser testing was not
completed because the deployed site required sign-in.
