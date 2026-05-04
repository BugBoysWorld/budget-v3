# Budget & Contract Manager — Architecture Document

**Version:** 0.1
**Date:** 2026-05-02

---

## 1. System Overview

A multi-tenant budget and contract management system for tracking annual budgets, vendor contracts, and actual spend (including amortized invoices) across departments. Built for internal organizational use; the same user can belong to multiple tenants and selects which to work in after login.

## 2. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| UI | React 18 | Component-based frontend |
| Build | Vite 5 | Fast dev server and production builds |
| Styling | Tailwind CSS + shadcn/ui | Utility-first CSS, pre-built accessible components |
| Charts | Recharts | Budget vs. actual visualizations |
| Routing | React Router v6 | Client-side routing |
| Hosting | Cloudflare Pages | Static asset hosting + SPA routing |
| Backend | Cloudflare Workers | REST API, auth, business logic |
| Database | Cloudflare D1 | SQLite at the edge, relational data |
| Email | Resend via Worker | Invitation emails |
| DNS | Cloudflare | DNS + SSL |

## 3. Repository Structure

```
budget-v3/
├── public/
│   ├── _headers          — HTTP security headers
│   └── manifest.json     — PWA Tier 2 manifest
├── src/
│   ├── components/
│   │   ├── ui/           — shadcn/ui base components
│   │   └── Layout.jsx    — App shell with sidebar nav
│   ├── lib/
│   │   ├── utils.js      — cn() helper
│   │   └── amortization.js — Pure business logic (tested)
│   ├── pages/            — One file per route
│   ├── App.jsx           — Router + route definitions
│   ├── main.jsx          — React entry point
│   └── index.css         — Tailwind + CSS variable tokens
├── worker/
│   ├── src/index.js      — Cloudflare Worker (API)
│   └── wrangler.toml     — Worker deployment config
├── migrations/
│   └── 0001_initial.sql  — Full D1 schema
├── issues/               — PRD and issue files
├── index.html
├── vite.config.js
├── tailwind.config.js
├── wrangler.toml         — Pages deployment config
└── package.json
```

## 4. Data Model

See `migrations/0001_initial.sql` for the full schema. Key tables:

- **users / tenants / user_tenants** — global auth + per-tenant permission flags
- **sessions / invitations** — auth lifecycle
- **departments / vendors / categories / cost_centers / gl_accounts** — tenant reference data
- **contracts** — vendor contracts with effective/expiration dates
- **budget_years / budget_line_items** — annual budget with monthly allocations per line item
- **invoices / amortization_entries** — actual spend, including multi-year amortization
- **reconciled_months** — month-level locks on historical data

## 5. API

All API endpoints are served by the Cloudflare Worker at `budget-v3-api.workers.dev`. The frontend calls `/api/*` routes. CORS is restricted to the Pages domain.

## 6. Deployment

**Frontend:** `npm run build` → `npx wrangler deploy` from repo root. Cloudflare Pages serves `dist/` with SPA routing via `wrangler.toml`.

**Worker:** `npx wrangler deploy` from `worker/` directory.

**Database:** `npx wrangler d1 execute budget-v3-db --file=migrations/0001_initial.sql`

## 7. Security Notes

- Passwords hashed with bcrypt before storage
- Session tokens stored server-side in D1; never exposed to client JavaScript
- CORS restricted to known origin (never `*` in production)
- All secrets in Cloudflare environment variables via `wrangler secret put`
- Reconciliation lock enforced in Worker on every write, not just in the UI
- `public/_headers` sets X-Frame-Options, X-Content-Type-Options, Referrer-Policy

## 8. PWA

Tier 2 — manifest only. Installable but no service worker (app requires live data for all meaningful actions).
