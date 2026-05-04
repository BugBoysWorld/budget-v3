# Budget & Contract Manager

A multi-tenant web application for tracking budgets, contracts, and expenses year over year.

## Local Development

```bash
npm install
npm run dev          # start Vite dev server at http://localhost:5173
npm run test         # run Vitest unit tests
npm run build        # build for production
```

## Worker (API)

```bash
cd worker
npx wrangler dev     # start Worker locally at http://localhost:8787
```

## Database (D1)

Create the D1 database in Cloudflare (one time):
```bash
cd worker
npx wrangler d1 create budget-v3-db
# copy the database_id into worker/wrangler.toml
```

Apply migrations:
```bash
npx wrangler d1 execute budget-v3-db --file=../migrations/0001_initial.sql
```

## Deployment

Frontend (Cloudflare Pages):
```bash
npm run build
npx wrangler deploy
```

Worker (Cloudflare Workers):
```bash
cd worker
npx wrangler deploy
```
