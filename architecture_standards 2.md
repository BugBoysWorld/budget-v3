# Standard Web Application Architecture
## Developer: Tim (BugBoysWorld)
## Version: 1.4 — April 2026

### Changelog
- v1.4: Updated Cloudflare deployment setup to reflect the new Workers UI (replaces the
         classic Pages UI). The new UI has Deploy Command (required) and Path (required)
         fields instead of Build Output Directory. Added standard wrangler.toml for static
         sites (with not_found_handling for SPA routing). Removed _redirects from required
         files — Workers runtime rejects the /* → /index.html rule with an infinite loop
         error; not_found_handling = "single-page-application" in wrangler.toml replaces it.
         Added wrangler.toml to the required repo file list.
- v1.3: Removed all app-specific references throughout (domain names, app names, examples).
         Custom domain section generalized. Brand tokens table removed from PWA section.
         Per-App PWA Status and Existing Apps Compliance tables moved to APP_REGISTRY.md.
         Created companion APP_REGISTRY.md for per-app descriptions and compliance tracking.
- v1.2: Added full PWA Strategy section (three-tier policy, manifest standard, caching
         strategies, install prompt pattern, per-app assignments). Closed PWA open task.
- v1.1: Replaced GitHub Pages with Cloudflare Pages. Replaced SendGrid with Resend.
         Added KV vs D1 guidance. Added Open Tasks section.
- v1.0: Initial standard.

---

## Purpose

This document defines the standard architecture for all web applications built and maintained by Tim. It must be read and followed at the start of every new project and every migration session. When in doubt, refer to this document before making a technology choice.

---

## The Four-Layer Stack

```
Layer 1 — Developer
  Local environment: VS Code, browser DevTools, Node.js/npm
  Version control:   git (commit often, meaningful messages)

Layer 2 — GitHub (source control only)
  Repository:        github.com/BugBoysWorld/{app-name}
  CI:                GitHub Actions (optional — linting/testing only)
  Deploy trigger:    Cloudflare Pages watches main branch automatically

Layer 3 — Cloudflare (hosting + backend + edge)
  Static hosting:    Cloudflare Pages
  API/logic:         Cloudflare Workers
  Data storage:      Cloudflare KV (read-heavy) or D1 (relational/concurrent writes)
  DNS + domain:      Cloudflare DNS → Pages custom domain
  Secrets:           Cloudflare environment variables (never in source code)
  HTTP headers:      _headers file (CSP, HSTS, cache control)
  SPA routing:       wrangler.toml → not_found_handling = "single-page-application"

Layer 4 — Third-party services (via Cloudflare Worker only)
  Email:             Resend (called from Worker, never from browser)
  External APIs:     Any third-party API requiring secrets or OAuth (proxy in Worker)
```

> **Why Cloudflare Pages instead of GitHub Pages:**
> Cloudflare Pages handles everything in one place — build, deploy, hosting, custom domains,
> SSL, custom HTTP headers, and SPA redirect rules. GitHub Pages cannot set HTTP headers or
> handle client-side routing redirects. Staying entirely within Cloudflare also means one
> dashboard, one DNS provider, and consistent tooling across frontend and backend.

---

## Technology Decisions

### When to use vanilla JS (single HTML file)
Use a single self-contained `index.html` when:
- The app has 3 or fewer distinct UI views
- There is no complex shared state between views
- There is no build toolchain benefit (tree-shaking, TypeScript, etc.)
- The total JavaScript is unlikely to exceed ~500 lines
- Examples: calculators, single-screen tools, simple dashboards

**Exit criteria — migrate to React + Vite when any of these are true:**
- More than 3 distinct views with their own state
- Global state that must be shared across more than 2 components
- The JavaScript section exceeds ~500 lines
- Significant component reuse would eliminate meaningful duplication

Rules for single-file apps:
- All HTML, CSS, and JavaScript in one `index.html`
- CSS in a `<style>` block at the top
- JavaScript in a `<script>` block at the bottom
- Use a `CONFIG` object at the top of the `<script>` block for all configurable values
- No CDN dependencies unless absolutely necessary (prefer zero-dependency)
- If CDN is used, document it in ARCHITECTURE.md

### When to use React + Vite
Use React 18 with Vite 5 when:
- The app has more than 3 distinct views with their own state
- The UI requires significant component reuse
- The codebase will grow over time
- Examples: multi-screen data entry apps, dashboards with complex state

**DO NOT use Create React App (CRA / react-scripts).** It is deprecated. Use Vite.

Standard Vite setup:
```bash
npm create vite@latest {app-name} -- --template react
cd {app-name}
npm install
```

State management: React Context + useReducer for global state. No Redux or Zustand unless complexity clearly demands it.

Styling: Plain CSS with custom properties OR Tailwind CSS (pick one, do not mix).

### Build tool rule
- Vanilla JS apps: NO build step. `index.html` is the artifact.
- React apps: Vite 5. Output is the `dist/` folder.
- NEVER use Webpack, Parcel, or CRA for new projects.

---

## GitHub Repository Standard

Every repository must contain the following files at root:

```
{app-name}/
├── public/
│   └── _headers          ← REQUIRED: HTTP security headers for Cloudflare
├── src/                  ← for React/Vite apps
├── index.html            ← for vanilla apps (root level)
├── wrangler.toml         ← REQUIRED: Cloudflare deployment + SPA routing config
├── README.md             ← REQUIRED: app description + local dev instructions
├── ARCHITECTURE.md       ← REQUIRED: full architecture document
└── .gitignore
```

> Cloudflare deploys directly from the GitHub repository on every push to `main`
> via the Deploy Command (`npx wrangler deploy`). A GitHub Actions workflow is only
> added if you have CI steps (linting, tests) beyond the build itself.

### Standard `_headers` file (place in `public/`)

```
/*
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
```

### SPA routing for React apps

**Do NOT use a `_redirects` file.** The `/* /index.html 200` rule causes an infinite
loop error in the Cloudflare Workers runtime (error code 10021).

SPA routing (serving `index.html` for all unknown paths) is handled in `wrangler.toml`:

```toml
[assets]
directory = "./dist"
not_found_handling = "single-page-application"
```

This ensures deep links and browser refreshes always return `index.html`. Not needed
for vanilla single-file apps (they have no client-side routing).

### Standard `vite.config.js` for Cloudflare

```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // No base path needed — Cloudflare serves from the domain root
})
```

> Unlike GitHub Pages, Cloudflare serves from the root of your custom domain.
> The `base: '/{repo-name}/'` workaround is not required.

### Standard `wrangler.toml` for static sites (place at repo root)

Every React/Vite app and vanilla JS app must include a `wrangler.toml` that tells
Wrangler where the static build output lives. Without it, `npx wrangler deploy` will
attempt to auto-detect the framework and may fail (particularly with Vite 5).

**React/Vite app** (includes SPA routing via `not_found_handling`):

```toml
name = "{app-name}"
compatibility_date = "2024-09-23"

[assets]
directory = "./dist"
not_found_handling = "single-page-application"
```

**Vanilla JS app** (no build step, no SPA routing needed):

```toml
name = "{app-name}"
compatibility_date = "2024-09-23"

[assets]
directory = "./"
```

> **Why this is required:** The new Cloudflare Workers UI has a mandatory Deploy Command
> field. The standard deploy command is `npx wrangler deploy`. Without a `wrangler.toml`
> specifying the `[assets]` directory, Wrangler's framework auto-detection runs and may
> fail (e.g. it requires Vite ≥ 6.0 for auto-config). The `wrangler.toml` bypasses
> auto-detection entirely and deploys the specified directory as static assets.
>
> **Do not use `_redirects` for SPA routing.** The `/* /index.html 200` rule causes
> an infinite loop error (code 10021) in the Workers runtime. Use `not_found_handling`
> in `wrangler.toml` instead.

### Optional GitHub Actions workflow (for linting/testing only)

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run lint    # if configured
      - run: npm test        # if configured
```

---

## Cloudflare Setup (per app)

> **Note on UI:** Cloudflare has migrated from a classic "Pages" UI (with Build Output
> Directory) to the new "Workers" UI (with Deploy Command and Path fields). The setup
> steps below reflect the current Workers UI. If you see the classic Pages UI, the
> old setup still works — but new projects will use the Workers UI.

### First-time setup (new Workers UI)
1. Cloudflare Dashboard → Workers & Pages → Create
2. Connect to GitHub → select `BugBoysWorld/{app-name}`
3. Configure build settings:

| Field | Vanilla JS app | React/Vite app |
|---|---|---|
| Build Command | *(leave blank)* | `npm run build` |
| Deploy Command | `npx wrangler deploy` | `npx wrangler deploy` |
| Non-production branch deploy command | *(leave blank)* | *(leave blank)* |
| Path | `/` | `/` |

4. Ensure `wrangler.toml` is committed at the repo root (see standard above) — this
   is what tells Wrangler where your build output lives and prevents auto-detection errors
5. Add environment variables in Settings → Environment Variables (if needed)
6. Set the custom domain under the project's Custom Domains tab

### Custom domain setup (optional)

If the app requires a custom domain, configure it through Cloudflare Pages. Every app
that does not have a custom domain is served from the default Cloudflare Pages URL:
`{project-name}.pages.dev`. Custom domains are app-specific and documented in
APP_REGISTRY.md, not in this standards document.

**Steps to configure a custom domain:**
1. Pages project → Custom Domains → Add custom domain
2. Enter the app's custom domain (e.g. `{subdomain}.{your-domain}.com`)
3. Cloudflare automatically creates the DNS record and provisions SSL — no manual steps
4. Update `ALLOWED_ORIGIN` in any associated Worker to match the custom domain

**If using a custom domain, document the following in the app's APP_REGISTRY entry:**
- The full custom domain
- The Cloudflare DNS record type and target
- The `ALLOWED_ORIGIN` value used in any associated Worker

### Preview deployments
Cloudflare Pages automatically creates a preview URL for every branch that is not `main`.
Use this for testing changes before merging. Preview URLs follow the pattern:
`{branch-name}.{project-name}.pages.dev`

---

## Cloudflare Workers Standard

### When to use a Cloudflare Worker
Use a Worker when any of the following are true:
- A secret must be kept server-side (API key, OAuth client secret)
- The app sends email via Resend
- The app proxies OAuth token exchange
- The app needs a REST API with persistent data (KV or D1)
- A third-party API's CORS policy blocks browser requests

### Worker naming convention
```
{app-name}-api        e.g. my-app-api
{app-name}-auth       e.g. my-app-auth
```

### Standard wrangler.toml (for Workers with API logic)

This is distinct from the static-site `wrangler.toml` in the repo root. A Worker that
runs API logic has a `main` entry point and optional KV/D1 bindings:

```toml
name = "{app-name}-api"
main = "src/index.js"
compatibility_date = "2024-09-23"

[[kv_namespaces]]
binding = "APP_DATA"
id = "{kv-namespace-id}"
```

### Secrets management
- All secrets (API keys, client secrets, Resend key) go in Cloudflare Worker environment variables
- Set via: `wrangler secret put SECRET_NAME`
- NEVER commit secrets to the GitHub repository
- NEVER put secrets in client-side JavaScript

### CORS policy in every Worker

Set `ALLOWED_ORIGIN` to the app's live domain — either the custom domain if one is
configured, or the default `{project-name}.pages.dev` URL. Document the value in
APP_REGISTRY.md.

```js
const ALLOWED_ORIGIN = 'https://{app-domain}';  // never use '*' in production

function corsHeaders(req) {
  const origin = req.headers.get('Origin') || '';
  if (origin !== ALLOWED_ORIGIN) return null;
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

export default {
  async fetch(req, env) {
    const headers = corsHeaders(req);
    if (!headers) return new Response('Forbidden', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { headers });
    // ... route handling
  }
};
```

### KV key naming convention
```
{entity}:{id}         e.g. event:ABC123
{index}:{value}       e.g. email:user@example.com
```

---

## Resend Email Standard

Email is always sent from a Cloudflare Worker. The browser never calls Resend directly.

> **Why Resend instead of SendGrid:**
> Resend is purpose-built for developers, has a cleaner API, a free tier of 3,000 emails/month,
> and simpler domain verification. SendGrid's free tier was significantly reduced and the
> developer experience has declined for low-volume personal projects.

### Worker endpoint pattern

```
POST /api/email
Body: { to, subject, text, html }
```

### Worker Resend call

```js
async function sendEmail(env, { to, subject, text, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: '{Sender Name} <noreply@{verified-domain}>',
      to: [to],
      subject,
      text,
      html,
    }),
  });
  return res.ok;
}
```

- `RESEND_API_KEY` stored as a Cloudflare Worker secret via `wrangler secret put RESEND_API_KEY`
- From address: `noreply@{verified-domain}` — use the domain verified for this app in Resend
- One-time setup: verify the sending domain's DNS records in the Resend dashboard
- Document the verified domain and from address in APP_REGISTRY.md for each app
- Never expose the Resend key in client code or the repository

---

## Data Persistence Decision Tree

```
Does the data need to be shared between users or devices?
  YES → Does it have relational structure or need concurrent writes?
          YES → Cloudflare D1 (SQLite at the edge, via Worker)
          NO  → Cloudflare KV (key-value, read-heavy workloads)
  NO  → Does the data need to survive page reload?
          YES → localStorage (simple) or IndexedDB (large/structured)
          NO  → In-memory JavaScript state only
```

Rules:
- `localStorage`: simple key/value, small data, user preferences, email address
- `IndexedDB`: large datasets, indexed queries (e.g. large API response datasets)
- `Cloudflare KV`: server-side persistence, shared across users, read-heavy workloads
- `Cloudflare D1`: relational data, concurrent writes, multi-user apps
- No Firebase, no Supabase unless a clear case is made in ARCHITECTURE.md

> **KV vs D1 — the key difference:** KV is eventually consistent. Two users writing at the
> same moment can produce unexpected results. For any app where multiple people add or edit
> data simultaneously, use D1 (SQL transactions, strongly consistent).

---

## Data Storage Key Naming

### localStorage
```
{appName}_{dataType}_{version}
e.g. myApp_v1
     myApp_unit
     myApp_preferences
```

### Cloudflare KV
```
{entity}:{identifier}
e.g. record:ABC123
     email:user@example.com
```

---

## Security Checklist

Before deploying any app, verify:

- [ ] No API keys, secrets, or tokens in JavaScript source code or HTML
- [ ] No API keys, secrets, or tokens in the GitHub repository
- [ ] All secrets in Cloudflare environment variables (Pages or Workers)
- [ ] Worker CORS policy set to the correct allowed origin (not `*` in production)
- [ ] No sensitive data in URL query parameters
- [ ] `localStorage` used only for non-sensitive data (preferences, email)
- [ ] OAuth tokens stored in `IndexedDB` (not `localStorage`) when applicable
- [ ] If Resend is used, only called via Worker (never from browser)
- [ ] `_headers` file present with X-Frame-Options, X-Content-Type-Options, Referrer-Policy

---

## ARCHITECTURE.md Template

Every app must maintain an `ARCHITECTURE.md` at the repository root. Use this template:

```markdown
# {App Name} — Architecture Document

**Version:** X.Y
**Date:** {date}
**Live URL:** https://{app-domain}
**API URL:** https://{app-name}-api.{worker-subdomain}.workers.dev  (if applicable)

---

## 1. System Overview
{One paragraph description. What does it do? Who uses it? What makes it different?}

## 2. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| UI | Vanilla JS / React 18 | ... |
| Build | None / Vite 5 | ... |
| Hosting | Cloudflare Pages | ... |
| Backend | Cloudflare Workers | ... (if applicable) |
| Storage | localStorage / KV / D1 | ... |
| Email | Resend via Worker | ... (if applicable) |
| DNS | Cloudflare | ... |

## 3. Repository Structure
{File tree}

## 4. Architecture Diagram *(if applicable — skip for single-screen apps)*
{ASCII diagram or description of data flow}

## 5. Data Model
{Describe stored data structures}

## 6. API Reference *(if applicable — skip if no Worker endpoints)*
{Document Worker endpoints}

## 7. Deployment
{Step by step: how to build and deploy}

## 8. Configuration
{Document all CONFIG constants and environment variables}

## 9. Security Notes
{Any app-specific security considerations}

## 10. Known Limitations *(if applicable — skip if nothing worth documenting)*
{Honest list of what the app does not do}
```

---

## Existing Apps — Compliance Status

| App | Status | Action needed |
|---|---|---|
| Swim Tracker | ⚠️ Partial | Migrate GitHub Pages → Cloudflare Pages; add `_headers` |
| Stride | ⚠️ Partial | Migrate GitHub Pages → Cloudflare Pages; add `_headers` |
| Expense Tracker | ⚠️ Partial | Migrate CRA → Vite; migrate GitHub Pages → Cloudflare Pages; evaluate KV → D1 |
| Paint the Roses | ⚠️ Partial | Migrate Railway server → Cloudflare Worker (planned) |
| Run/Walk Calc | ⚠️ Partial | Connect GitHub repo to Cloudflare Pages |

---

## How to Use This Document

### Starting a new app
1. Paste this document into the conversation context
2. Tell Claude: "Follow the standard architecture in this document. We are building {app name}. It needs {brief description}."
3. Claude will use the correct stack and file structure

### Migrating an existing app
1. Paste this document + the app's current ARCHITECTURE.md
2. Tell Claude: "I want to bring this app into compliance with the standard architecture. Review both documents and tell me what needs to change."
3. Work through the migration items one at a time

### When asking Claude for new features
1. Reference this document at the start of the conversation
2. Claude will stay within the standard stack rather than introducing new dependencies

---

## PWA Strategy

A Progressive Web App adds three capabilities to a web app: installability (web app
manifest), offline support (service worker), and HTTPS (handled by Cloudflare Pages).
These are independent — not every app needs all three. This section defines which apps
get what, and how to implement each piece consistently.

---

### Tier Assignments

| Tier | Capabilities | Criteria |
|---|---|---|
| **Tier 1 — Full PWA** | Manifest + service worker + install prompt | Used in the field; offline access has real value |
| **Tier 2 — Manifest only** | Manifest, no service worker | Installable feel; offline mode would be misleading |
| **Tier 3 — None** | Neither | Inherently online-only; no field use case |

Each app's tier assignment is recorded in APP_REGISTRY.md.

**Selection rule:**
- Does the app get used somewhere with unreliable connectivity (e.g. a race start,
  a sports venue, an area without reliable Wi-Fi)? → Tier 1
- Does the app depend on a live API for every meaningful action, but still benefits
  from a home screen icon? → Tier 2
- Is the app useless without a network connection and not something a user would
  install? → Tier 3

> **Do not add a service worker to a Tier 2 app without also building an offline data
> cache.** A service worker that caches the app shell but returns empty screens because
> the API is unreachable misleads the user into thinking the app loaded successfully.
> That is worse than no service worker at all.

---

### Standard Web App Manifest

Every Tier 1 and Tier 2 app must include a manifest. For **vanilla JS apps**, inject it
as a Blob URL in JavaScript (PTR reference pattern — avoids an extra file request). For
**React/Vite apps**, place `manifest.json` in the `public/` folder and link it in
`index.html`.

#### Standard manifest fields

```json
{
  "name": "{Full App Name}",
  "short_name": "{Short Name}",
  "description": "{One sentence description}",
  "start_url": "/",
  "display": "standalone",
  "theme_color": "{primary brand color}",
  "background_color": "{dark background color}",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

Required fields: `name`, `short_name`, `start_url`, `display`, `theme_color`,
`background_color`, `icons` (192px + 512px minimum).

`maskable` icon: required for correct display on Android adaptive icon shapes. Use
[maskable.app/editor](https://maskable.app/editor) to verify safe zone compliance.

#### Blob URL injection pattern (vanilla JS apps)

Use this pattern in the `<script>` block to avoid an extra network request.

```js
// Inject manifest as Blob URL — no separate file needed
(function () {
  const manifest = {
    name: '{Full App Name}',
    short_name: '{Short Name}',
    description: '{One sentence}',
    start_url: '/',
    display: 'standalone',
    // orientation: add 'portrait' only if the app is strictly portrait-only
    theme_color: '{theme_color}',
    background_color: '{background_color}',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };
  const blob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const link = document.createElement('link');
  link.rel  = 'manifest';
  link.href = url;
  document.head.appendChild(link);
})();
```

---

### Service Worker Standard (Tier 1 apps only)

#### Cache key naming convention

```js
const CACHE_NAME = '{app-id}-v1';
// e.g. 'my-app-v1'
```

Increment the version suffix (`v1` → `v2`) whenever the app shell changes significantly.
The activation step cleans up all old cache versions automatically.

#### Strategy 1 — Cache-first with network fallback

**Use when:** The entire app is one or a few static files. Loads instantly from cache on
every visit. Network is only used to update the cache in the background. Best for
single-file vanilla JS apps with no dynamic API data.

```js
const CACHE_NAME = '{app-id}-v1';
const ASSETS = [
  '/',
  '/index.html',
  // add any additional static assets here
];

// Install: pre-cache all assets
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Activate: delete all old cache versions
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// Fetch: serve from cache, fall back to network
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(response => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        return response;
      });
    })
  );
});
```

#### Strategy 2 — Network-first with cache fallback

**Use when:** The app has dynamic content that should always be fresh when online, but
you still want something useful when offline. The cache acts as a safety net, not the
primary source. Best for apps where data is read-only and the local store (IndexedDB)
already holds the data — the service worker just needs to cache the app shell.

```js
const CACHE_NAME = '{app-id}-v1';
const SHELL_ASSETS = [
  '/',
  '/index.html',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// Fetch: try network first, fall back to cache
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(response => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        return response;
      })
      .catch(() => caches.match(e.request))
  );
});
```

#### Service worker registration (vanilla JS apps)

Place this at the bottom of the `<script>` block, after all app code:

```js
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => {
      console.warn('Service worker registration failed:', err);
    });
  });
}
```

For vanilla single-file apps, place `sw.js` at the repository root so it is served
from `/sw.js` and has scope over the entire origin.

For React/Vite apps, place `sw.js` in `public/` so Vite copies it to `dist/` as-is
without transformation.

---

### Offline Status Indicator

Every Tier 1 app must show the user whether they are online or offline. Data displayed
from cache should never look identical to live data.

#### Standard implementation

```js
function updateOnlineStatus() {
  const isOnline = navigator.onLine;
  // Show/hide an indicator element — adapt the selector to the app's UI
  const indicator = document.getElementById('offline-indicator');
  if (indicator) {
    indicator.hidden = isOnline;
    indicator.textContent = 'Offline — showing cached data';
  }
}

window.addEventListener('online',  updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
updateOnlineStatus(); // run once on load
```

Recommended indicator style: a small persistent banner at the top of the screen,
amber background (`#F59E0B`), dark text. Do not use a toast — it disappears and
the user forgets they are offline.

---

### Install Prompt (Tier 1 apps)

The browser fires `beforeinstallprompt` when the PWA criteria are met. Capture it and
surface a visible install button rather than relying on the browser's ambient prompt,
which most users miss.

#### Standard implementation

```js
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  // Reveal your install button
  const btn = document.getElementById('install-btn');
  if (btn) btn.hidden = false;
});

// Wire this to your install button's onclick
async function installPWA() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  const { outcome } = await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  const btn = document.getElementById('install-btn');
  if (btn) btn.hidden = true;
}

// Hide the button if already installed
window.addEventListener('appinstalled', () => {
  const btn = document.getElementById('install-btn');
  if (btn) btn.hidden = true;
  deferredInstallPrompt = null;
});
```

Button placement: bottom of the main screen, low visual weight (outline style, not
primary CTA). Label: "Add to home screen" or "Install app". Hide it after installation
and do not show it again in the same session.

> iOS Safari does not fire `beforeinstallprompt`. On iOS, users must use the Share →
> Add to Home Screen flow manually. Consider adding a one-time tooltip on iOS that
> explains this, shown only when `navigator.standalone === false` and the device is
> detected as iOS.

---

### PWA Checklist (Tier 1 apps)

Before marking a Tier 1 app as PWA-complete, verify:

- [ ] Manifest injected or linked, all required fields present
- [ ] Icons exist at 192px, 512px, and 512px maskable
- [ ] `theme_color` and `background_color` defined and documented in APP_REGISTRY.md
- [ ] Service worker registered at the correct scope (`/sw.js`)
- [ ] Correct caching strategy selected and implemented (cache-first or network-first)
- [ ] Old cache versions cleaned up on service worker activation
- [ ] Offline status indicator implemented and visible when offline
- [ ] Install prompt captured and wired to a visible button
- [ ] iOS "Add to Home Screen" guidance present (tooltip or help text)
- [ ] Tested offline in Chrome DevTools → Application → Service Workers → Offline checkbox
- [ ] Tested install flow on both Android Chrome and iOS Safari
- [ ] PWA status updated in APP_REGISTRY.md

---

> Per-app PWA status (tier assignment, manifest status, service worker status, install
> prompt status, offline indicator status) is tracked in APP_REGISTRY.md.

---

## Open Tasks

Gaps identified in the architecture review. Address these in dedicated sessions.

### HIGH — address soon

- [x] **Testing strategy** *(resolved)*
  **Standard:** React/Vite apps must include at least one Vitest test file covering any
  calculation or business logic functions (formulas, algorithms, financial calculations).
  Vanilla single-file apps are exempt unless they contain non-trivial calculation logic.
  No UI component testing is required. Configure via `vitest` in `package.json` scripts.
  Track per-app testing status in APP_REGISTRY.md.

- [x] **Error monitoring** *(resolved)*
  **Standard:** Add Sentry.io (free tier: 5,000 errors/month) to any app shared with
  other users. Personal/solo tools (single user only) may skip it. For Workers, use
  `wrangler tail` for real-time log streaming — no Sentry needed server-side.
  Track per-app Sentry status in APP_REGISTRY.md.

### MEDIUM — address before next major feature

- [ ] **Versioning and changelog discipline**
  Define what constitutes a major/minor/patch change for these apps and whether a
  user-facing changelog is needed for apps shared with end users who will not know
  when something changed. Update the ARCHITECTURE.md template and this document with
  the versioning rules.

- [ ] **Environment separation (dev vs production)**
  Currently all pushes to `main` deploy directly to production. Cloudflare Pages
  automatically creates preview deployments for non-main branches — document the
  branching strategy (e.g. use a `dev` branch for in-progress work, only merge to
  `main` when ready to ship) and add branch protection rules to GitHub repositories.

- [ ] **Dependency update policy**
  No guidance exists on when to update npm packages or handle major version upgrades.
  Define a cadence (e.g. quarterly review), document it here, and consider enabling
  Dependabot on GitHub repositories for automated security patch pull requests.

### LOW — good practice, not urgent

- [ ] **Accessibility baseline**
  No accessibility requirements are currently defined. At minimum, establish: semantic
  HTML required, all interactive elements keyboard-navigable, all images have `alt`
  attributes, color is not the only means of conveying information. Consider adding
  an automated accessibility check (axe-core) to the CI workflow once testing exists.

- [x] **PWA strategy** *(completed v1.2 — see PWA Strategy section)*

---

*This document is the single source of truth for all architectural decisions.
Do not introduce new technologies, frameworks, or services without updating this document first.*
