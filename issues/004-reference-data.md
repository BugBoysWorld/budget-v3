## Parent PRD

`issues/prd.md`

## What to build

Full CRUD for all tenant-scoped reference data: vendors (with optional contact info), departments, categories, cost centers, and GL accounts. These are the lookup tables that every other module depends on. All lists must support server-side search/filtering and pagination.

This includes:

**Vendors**
- Worker endpoints: `GET /api/vendors`, `POST /api/vendors`, `PUT /api/vendors/:id`, `DELETE /api/vendors/:id`
- Delete must be blocked if the vendor is referenced by any contract, line item, or invoice — return a `409` with a message identifying what references it
- Optional contact fields: contact_email, contact_phone, contact_address

**Departments**
- Worker endpoints: `GET /api/departments`, `POST /api/departments`, `PUT /api/departments/:id` (name + is_active toggle)
- No hard delete — deactivate only (preserves historical data)

**Categories**
- Worker endpoints: `GET /api/categories`, `POST /api/categories`, `DELETE /api/categories/:id`
- Delete blocked if category is referenced by any line item or invoice
- Seeded with 10 defaults on tenant creation (already handled in `issues/003-tenant-user-management.md`)

**Cost Centers**
- Worker endpoints: `GET /api/cost-centers`, `POST /api/cost-centers`, `PUT /api/cost-centers/:id`, `DELETE /api/cost-centers/:id`
- Delete blocked if referenced by any line item

**GL Accounts**
- Worker endpoints: `GET /api/gl-accounts`, `POST /api/gl-accounts`, `PUT /api/gl-accounts/:id`, `DELETE /api/gl-accounts/:id`
- Delete blocked if referenced by any line item

**React UI**
- A single "Settings" or "Admin" section in the nav with tabs for each reference data type
- Each tab: paginated list with search, add form, inline edit, delete with confirmation and clear error if blocked
- `can_manage_tenant` permission required to add/edit/delete; any user can read

## Acceptance criteria

- [ ] All five reference data types can be created, viewed, edited, and deleted through the UI
- [ ] Deleting a vendor referenced elsewhere returns a `409` and shows a clear error in the UI
- [ ] Deleting a category or cost center or GL account referenced elsewhere is similarly blocked
- [ ] Departments can be deactivated (not deleted); deactivated departments do not appear in dropdowns elsewhere
- [ ] All list endpoints support `?search=`, `?page=`, and `?limit=` query parameters
- [ ] Users without `can_manage_tenant` cannot create, edit, or delete reference data (Worker returns `403`)
- [ ] Any authenticated user can read all reference data lists
- [ ] Vendor optional contact fields are displayed and editable in the vendor form

## Blocked by

- `issues/002-auth-login-tenant-selection.md`

## User stories addressed

- User story 11 (add vendor with optional contact info)
- User story 12 (edit vendor details)
- User story 13 (delete unreferenced vendor)
- User story 14 (search and filter vendor list)
- User story 22 (create departments)
- User story 23 (edit department name)
- User story 24 (deactivate department)
- User story 25 (default category seed — display and management)
- User story 26 (add custom categories)
- User story 27 (delete unreferenced category)
- User story 28 (create cost centers)
- User story 29 (create GL accounts)
- User story 30 (edit and delete cost centers and GL accounts)
