## Parent PRD

`issues/prd.md`

## What to build

Budget vs. actual reports with four tabbed views (overall, by month, by line item, by category) plus CSV export for each view. All aggregation happens server-side. Unbudgeted invoices appear as a distinct section in every view. Reports are filterable by department and budget year.

This includes:

**Worker endpoints** (all support `?budget_year_id=&department_id=`):
- `GET /api/reports/overall` — total budgeted and total actual spend for the year; split into budgeted line items section and unbudgeted section
- `GET /api/reports/by-month` — budgeted and actual spend for each of the 12 months; unbudgeted spend shown separately per month
- `GET /api/reports/by-line-item` — each budget line item with annual budget total and year-to-date actual spend; paginated, sortable
- `GET /api/reports/by-category` — budgeted and actual spend grouped by category; unbudgeted by category shown separately
- `GET /api/reports/:view/csv` — returns a CSV file for the specified view with the same filters applied

**React reports page:**
- Year selector and department filter (shared across all tabs)
- Four tabs: Overall, By Month, By Line Item, By Category
- Each tab renders the appropriate table; unbudgeted invoices in a visually distinct section below budgeted data
- "Export CSV" button on each tab triggers the csv endpoint and downloads the file
- By-line-item tab is paginated server-side (handles 100–150 line items per department)

**Vitest test:**
- Budget vs. actual aggregation: given a set of line items, budgeted invoices, unbudgeted invoices, and amortization entries, verify the correct totals for each report view

## Acceptance criteria

- [ ] Overall tab shows total budgeted and total actual spend with budgeted and unbudgeted sections
- [ ] By-month tab shows correct budgeted and actual figures for each of the 12 months; future months show budget with zero actual
- [ ] By-line-item tab shows each line item's annual budget and year-to-date actual; paginated server-side; sortable
- [ ] By-category tab shows correct totals grouped by category for both budgeted and unbudgeted invoices
- [ ] Unbudgeted invoices appear as a distinct section in all four views — not mixed with budgeted line items
- [ ] Department filter correctly narrows all four views
- [ ] Actual spend in all views includes time-gated amortization entries
- [ ] "Export CSV" downloads a correctly formatted CSV for the current tab and filters
- [ ] CSV includes column headers and all rows visible in the current view (not just the current page)
- [ ] All report queries run server-side; no aggregation in the browser
- [ ] Budget vs. actual aggregation logic is covered by a Vitest unit test

## Blocked by

- `issues/009-amortization.md`
- `issues/010-month-reconciliation.md`

## User stories addressed

- User story 60 (budget vs. actual report with four tabbed views)
- User story 61 (overall view)
- User story 62 (by-month view)
- User story 63 (by-line-item view)
- User story 64 (by-category view)
- User story 65 (unbudgeted invoices as distinct section in all views)
- User story 66 (department filter on reports)
- User story 67 (CSV export)
- User story 68 (server-side pagination and filtering)
