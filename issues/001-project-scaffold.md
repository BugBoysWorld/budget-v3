## Parent PRD

`issues/prd.md`

## What to build

Stand up the complete project skeleton end-to-end: React + Vite frontend, Cloudflare Worker backend, Cloudflare D1 database, and all required deployment configuration. No application features — just a working foundation that every subsequent issue builds on.

This includes:
- Vite 5 + React 18 project with Tailwind CSS and shadcn/ui configured
- Cloudflare Worker with a basic health-check endpoint (`GET /api/health`)
- Full D1 schema with all tables defined (users, tenants, user_tenants, sessions, invitations, departments, vendors, categories, cost_centers, gl_accounts, contracts, budget_years, budget_line_items, invoices, amortization_entries, reconciled_months)
- D1 indexes on all foreign keys and frequently-filtered columns (department_id, vendor_id, category_id, contract_id, budget_year_id, year, month)
- `wrangler.toml` for both the static frontend and the Worker
- `public/_headers` with standard security headers
- `public/manifest.json` (PWA Tier 2 — manifest only, no service worker)
- `.gitignore`, `README.md`, `ARCHITECTURE.md`
- Vitest configured for business logic tests
- React Router configured with placeholder routes for every major section (dashboard, contracts, budget, invoices, reports, admin)

The D1 schema must match the data model defined in the PRD exactly. This is the single source of truth for all subsequent slices.

## Acceptance criteria

- [ ] `npm run dev` starts the Vite frontend with no errors
- [ ] `npm run build` produces a `dist/` folder that deploys to Cloudflare Pages
- [ ] Worker `GET /api/health` returns `200 OK`
- [ ] D1 schema applies cleanly via `wrangler d1 execute` with no errors
- [ ] All tables and indexes from the PRD data model exist in the schema
- [ ] Tailwind CSS and shadcn/ui render correctly in the browser
- [ ] React Router renders a placeholder page for each major route
- [ ] `public/manifest.json` is valid and linked in `index.html`
- [ ] `public/_headers` contains all standard security headers from the architecture standard
- [ ] `npm run test` runs Vitest with zero test failures (no tests yet, just confirming the runner works)
- [ ] `ARCHITECTURE.md` documents the stack, repo structure, and deployment steps

## Blocked by

None — can start immediately.

## User stories addressed

None directly. This is the foundation all user stories depend on.
