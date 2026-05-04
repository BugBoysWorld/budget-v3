## Parent PRD

`issues/prd.md`

## What to build

Tenant creation (super admin only) and user management within a tenant (tenant admin). Covers the full invitation flow: admin enters an email, system sends an invite via Resend, user clicks the link, sets a password, and lands in the tenant. If the invited email already exists in the system, no new account is created — the user is just linked to the tenant.

This includes:
- Worker endpoints: `POST /api/admin/tenants` (super admin), `GET /api/admin/tenants` (super admin), `POST /api/tenants/:id/invitations`, `POST /api/auth/accept-invite`, `GET /api/tenants/:id/users`, `PUT /api/tenants/:id/users/:userId/permissions`, `DELETE /api/tenants/:id/users/:userId`
- Resend email integration in the Worker for invitation emails
- Invitation tokens stored in D1 `invitations` table with expiry
- React super admin page: create tenant form, list of tenants
- React tenant admin page: invite user form, user list with permission flag toggles per user, remove user action
- React accept-invitation page: handles the invite link, shows set-password form for new users or a confirmation for existing users
- Permission flag enforcement in the Worker: `can_manage_users` required for user management endpoints, `is_super_admin` required for tenant creation

## Acceptance criteria

- [ ] A super admin can create a new tenant
- [ ] A new tenant is seeded with the 10 default categories on creation
- [ ] A tenant admin can invite a user by email; an invitation email is sent via Resend
- [ ] A new user clicking the invite link sets their password and lands in the tenant
- [ ] An existing user clicking the invite link is added to the tenant without creating a duplicate account
- [ ] Expired invitation links show a clear error message
- [ ] A tenant admin can toggle each of the 7 permission flags per user
- [ ] A tenant admin can remove a user from the tenant
- [ ] Users without `can_manage_users` cannot access user management endpoints (Worker returns `403`)
- [ ] Non-super-admins cannot create tenants (Worker returns `403`)
- [ ] The user list for a tenant is visible to any user with `can_manage_users`

## Blocked by

- `issues/002-auth-login-tenant-selection.md`

## User stories addressed

- User story 1 (accept invitation and set password)
- User story 5 (super admin creates tenants)
- User story 6 (super admin assigns first tenant admin)
- User story 7 (tenant admin invites users by email)
- User story 8 (tenant admin sets permission flags)
- User story 9 (tenant admin removes a user)
- User story 10 (existing user invited to a new tenant — no duplicate account)
