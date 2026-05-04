## Parent PRD

`issues/019-ytd-reporting-drilldown.md`

## What to build

Clicking a row in the By Month report tab opens the shared drawer (introduced in `issues/025`) showing all invoices applied in that month across all line items and departments.

**Drawer content:**
- Header: month name + year, total budget for that month, total actual (budgeted + unbudgeted)
- Invoice table columns: Invoice Date, Vendor, Category, Line Item (blank if unbudgeted), Amount, Type flag
- Unbudgeted invoices are highlighted amber, consistent with the By Category tab treatment
- No month filter needed (the drawer is already scoped to a single month)

**New API endpoint:** `GET /api/reports/month-invoices?budget_year_id=&year=&month=`
Returns all direct invoices and amortization entries applied in the given month for the given budget year.

**CSV export:** The drawer's Export CSV button exports the full invoice table for that month.

## Acceptance criteria

- [ ] Clicking a By Month row opens the drawer with the correct month name in the header
- [ ] Invoice table shows all invoices (budgeted and unbudgeted) applied in that month
- [ ] Unbudgeted invoice rows are visually highlighted amber
- [ ] Line Item column is blank for unbudgeted invoices
- [ ] Amortized invoice rows show the monthly slice amount with an amortized indicator
- [ ] Total actual in the header matches the sum of all invoice rows displayed
- [ ] "Export CSV" downloads the full invoice list for that month
- [ ] Clicking a greyed-out future month row (in YTD mode) does NOT open the drawer
- [ ] New API endpoint returns correct invoices for a given month
- [ ] Opening the drawer for a month with zero invoices shows an empty state message

## Blocked by

- Blocked by `issues/025-line-item-drill-down-drawer.md`

## User stories addressed

- User story 14
- User story 15
- User story 18
