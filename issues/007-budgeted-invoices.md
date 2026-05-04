## Parent PRD

`issues/prd.md`

## What to build

Invoice entry for budgeted items — invoices linked to a specific budget line item. This is the primary mechanism for recording actual spend against the budget. Includes the full invoice form, list view with filtering, and enforcement of reconciliation locks on edits and deletes.

This includes:
- Worker endpoints: `GET /api/budget-years/:id/invoices`, `POST /api/budget-years/:id/invoices`, `PUT /api/budget-years/:id/invoices/:invoiceId`, `DELETE /api/budget-years/:id/invoices/:invoiceId`
- Invoice list endpoint supports `?department_id=`, `?vendor_id=`, `?category_id=`, `?month=`, `?type=budgeted`, `?page=`, `?limit=` query parameters
- Write operations (POST, PUT, DELETE) must check `reconciled_months` — reject with `409` if the invoice's month is locked
- React invoices page: budget year selector, filter controls, paginated invoice table
- React invoice form for budgeted invoices: line item selector (searches/filters from budget line items), amount, invoice date, internal invoice #, vendor invoice #, description; vendor, department, category inherit from the selected line item and are shown read-only
- `can_manage_invoices` required to create, edit, delete; any user can view

## Acceptance criteria

- [ ] A user with invoice permissions can create a budgeted invoice linked to a line item
- [ ] Vendor, department, and category are inherited from the selected line item and displayed read-only
- [ ] Invoice date, amount, internal invoice #, vendor invoice #, and description are all captured
- [ ] A budgeted invoice in an open month can be edited and deleted
- [ ] Editing or deleting an invoice in a locked month returns `409` from the Worker and shows a clear error in the UI
- [ ] The invoice list is paginated server-side and filterable by department, vendor, category, and month
- [ ] Users without `can_manage_invoices` cannot create, edit, or delete (Worker returns `403`)
- [ ] Any authenticated user can view the invoice list

## Blocked by

- `issues/006-budget-years-line-items.md`

## User stories addressed

- User story 40 (enter a budgeted invoice linked to a line item)
- User story 42 (link invoice to a budget year)
- User story 46 (view and filter invoices)
- User story 47 (edit an invoice in an open month)
- User story 48 (delete an invoice in an open month)
