## Parent PRD

`issues/019-ytd-reporting-drilldown.md`

## What to build

Clicking a row in the By Category report tab opens the shared drawer (introduced in `issues/025`) showing a monthly breakdown and invoice table for that category.

**Drawer content:**
- Header: category name, YTD budget, YTD actual, variance
- Monthly breakdown header: a compact table showing all 12 months — budget vs. actuals for that specific category (same pattern as the By Line Item drawer)
- Invoice table columns: Month Applied, Invoice Date, Vendor, Line Item (if budgeted), Amount, Type flag
- Month filter dropdown to scope the invoice table to a single month
- Unbudgeted invoices flagged amber

**New API endpoint:** `GET /api/reports/category/:id/invoices?budget_year_id=&month=`
Returns invoices and amortization entries for the given category, optionally filtered by month.

**CSV export:** The drawer's Export CSV button exports the invoice table respecting the active month filter.

## Acceptance criteria

- [ ] Clicking a By Category row opens the drawer with the correct category name in the header
- [ ] Monthly breakdown header shows all 12 months with correct budget and actual for that category
- [ ] Invoice table shows the correct invoices for the category
- [ ] Month filter correctly scopes the invoice table to the selected month
- [ ] Unbudgeted invoice rows are highlighted amber
- [ ] "Export CSV" exports the invoice table respecting the active month filter
- [ ] New API endpoint returns correct invoices for the category
- [ ] New API endpoint `month` filter returns only entries for that month
- [ ] Works correctly for the "Unbudgeted" section of the By Category tab (invoices with no budget allocation)

## Blocked by

- Blocked by `issues/025-line-item-drill-down-drawer.md`

## User stories addressed

- User story 16
- User story 18
