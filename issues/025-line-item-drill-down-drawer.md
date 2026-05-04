## Parent PRD

`issues/019-ytd-reporting-drilldown.md`

## What to build

Two deliverables in one slice:

### 1. Reusable drawer shell

A right-side drawer component used by all drill-down slices (this one and 026–028). The shell provides:
- Slide-in/out animation from the right
- A header area with a title slot, summary slot, and a "Export CSV" button
- A close button (X) and click-outside-to-dismiss behavior
- A scrollable content area
- No specific content — content is injected by each consumer

### 2. By Line Item drill-down

Clicking any row in the By Line Item report tab opens the drawer populated with:

**Monthly breakdown header:** A compact table showing all 12 months for that specific line item — each month's budget allocation and actual spend side by side. Always shows all 12 months regardless of the YTD/Full Year toggle state on the main page.

**Invoice table:** The invoices (and amortization entries) that make up the actuals for that line item.
- Columns: Month Applied, Invoice Date, Vendor, Description/Product, Amount, Type (Budgeted / Unbudgeted flag)
- For amortized invoices, each row is the monthly amortization slice — not the raw invoice total. An icon or label indicates the source is amortized.
- A month filter dropdown above the table filters to a single month's invoices.

**CSV export:** The "Export CSV" button in the drawer header exports the current invoice table (respecting the active month filter).

**New API endpoint:** `GET /api/reports/line-item/:id/invoices?budget_year_id=&month=`
Returns amortization entries and direct invoices for the given line item, optionally filtered by month.

## Acceptance criteria

- [ ] Clicking a By Line Item row opens the drawer; clicking outside or the X closes it
- [ ] Drawer header shows the line item name and a YTD summary (budget, actual, variance)
- [ ] Monthly breakdown header shows all 12 months with correct budget and actual figures for that line item
- [ ] Invoice table shows the correct invoices/amortization entries for the line item
- [ ] Amortized invoice rows show the monthly slice amount, not the total invoice amount
- [ ] An indicator distinguishes amortized rows from direct invoice rows
- [ ] Month filter dropdown limits the invoice table to the selected month
- [ ] Clearing the month filter restores the full invoice list
- [ ] "Export CSV" downloads the invoice table respecting the active month filter
- [ ] New API endpoint returns correct data for a line item with known invoices
- [ ] New API endpoint `month` filter returns only entries for that month
- [ ] Opening a different row while the drawer is open replaces the content with the new line item

## Blocked by

- Blocked by `issues/023-reports-ytd-toggle.md`

## User stories addressed

- User story 8
- User story 9
- User story 10
- User story 11
- User story 12
- User story 13
- User story 18
