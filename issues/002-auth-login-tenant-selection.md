## Parent PRD

`issues/prd.md`

## What to build

End-to-end authentication: user login with email and password, session management, and tenant selection after login. A logged-in user who belongs to multiple tenants sees a tenant picker before entering the app. The selected tenant is carried in the session for all subsequent requests.

This includes:
- Worker endpoints: `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/tenant-select`
- Worker session validation middleware applied to all protected routes
- Passwords hashed with bcrypt (or equivalent edge-compatible library)
- Sessions stored in D1 `sessions` table with expiry
- React login page (email + password form)
- React tenant picker page (shown after login if user belongs to more than one tenant)
- Protected route wrapper in React that redirects unauthenticated users to login
- If a user belongs to exactly one tenant, skip the picker and go directly to the dashboard

This slice does NOT include user registration, password reset, or invitations — those are covered in `issues/003-tenant-user-management.md`.

## Acceptance criteria

- [ ] A user with valid credentials can log in and receive a session token
- [ ] Invalid credentials return a `401` with a clear error message shown in the UI
- [ ] A user belonging to multiple tenants sees a tenant picker after login
- [ ] A user belonging to exactly one tenant skips the picker and lands on the dashboard
- [ ] After selecting a tenant, all subsequent API requests are scoped to that tenant
- [ ] Logging out invalidates the session in D1 and redirects to the login page
- [ ] Unauthenticated requests to protected Worker routes return `401`
- [ ] Unauthenticated navigation to protected React routes redirects to the login page
- [ ] Session token is stored securely (HttpOnly cookie or equivalent — not localStorage)
- [ ] A seeded test user and test tenant exist in the D1 migration for local development

## Blocked by

- `issues/001-project-scaffold.md`

## User stories addressed

- User story 1 (accept invitation and set password — partial; login only)
- User story 2 (log in with email and password)
- User story 3 (select which tenant to view after login)
- User story 4 (switch between tenants without logging out)
