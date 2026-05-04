## Parent PRD

`issues/prd.md`

## What to build

Monthly reconciliation: a user with reconciliation permissions can lock a specific month within a budget year. Once locked, no invoices or line items in that month can be created, edited, or deleted. An admin can unlock a month, make corrections, and relock it. Lock status is visible throughout the app.

This includes:
- Worker endpoints: `GET /api/budget-years/:id/reconciliation`, `POST /api/budget-years/:id/reconciliation/lock` (body: `{ year, month }`), `POST /api/budget-years/:id/reconciliation/unlock` (body: `{ year, month }`)
- Lock enforcement middleware in the Worker: all invoice and line item write operations (POST, PUT, DELETE) check `reconciled_months` before proceeding; return `409` with a message identifying the locked month if blocked
- `can_reconcile` permission required for lock and unlock endpoints
- React reconciliation UI: a month-grid view (12 months) showing each month as open or locked, with a lock/unlock action button per month for users with `can_reconcile`
- Lock status indicators visible on the invoice list and line item list (e.g. a lock icon on rows in locked months, disabled edit/delete actions)

## Acceptance criteria

- [ ] A user with `can_reconcile` can lock a specific month
- [ ] Locking a month records the `locked_at` timestamp and `locked_by_user_id` in `reconciled_months`
- [ ] After a month is locked, any attempt to create, edit, or delete an invoice or line item in that month returns `409` from the Worker
- [ ] The `409` error is shown clearly in the UI — not a generic error message
- [ ] A user with `can_reconcile` can unlock a month
- [ ] After unlocking, invoices and line items in that month can be edited again
- [ ] Users without `can_reconcile` cannot lock or unlock (Worker returns `403`)
- [ ] The month-grid reconciliation view correctly shows which months are locked and which are open
- [ ] Invoice list and line item list show a visible locked indicator on rows in locked months
- [ ] Edit and delete actions are disabled in the UI for rows in locked months

## Blocked by

- `issues/007-budgeted-invoices.md`

## User stories addressed

- User story 49 (lock a month)
- User story 50 (see which months are locked vs open)
- User story 51 (unlock, correct, relock)
- User story 52 (system prevents edits in locked months)
