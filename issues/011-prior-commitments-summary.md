## Parent PRD

`issues/prd.md`

## What to build

When a user creates a new budget year, show a "prior commitments" summary: amortization entries from invoices entered in previous years that fall within the new budget year. This tells the budget owner how much spend is already committed before they start entering new line items.

This includes:
- Worker endpoint: `GET /api/budget-years/:id/prior-commitments` — queries `amortization_entries` joined to `invoices` where the entry's year matches the budget year and the invoice belongs to a prior budget year; returns totals grouped by department and by month
- React prior commitments panel: displayed on the budget year page (or as a modal/step during budget year creation); shows a table of committed spend by department and month; allows the user to dismiss and proceed to entering line items
- Vitest test: given a set of amortization entries spanning multiple years, verify the prior commitments query returns correct totals for the target year only

## Acceptance criteria

- [ ] When a new budget year is created, the prior commitments summary is shown before the user starts adding line items
- [ ] The summary shows committed amortized spend grouped by department for each of the 12 months in the new year
- [ ] Only amortization entries from invoices in prior budget years are included (not the current year's own invoices)
- [ ] The user can dismiss the summary and proceed to the budget line item list
- [ ] The summary is also accessible from the budget year page after initial setup (not only on first creation)
- [ ] If there are no prior commitments for the new year, a clear "no prior commitments" message is shown
- [ ] The prior commitments query logic is covered by a Vitest unit test

## Blocked by

- `issues/009-amortization.md`

## User stories addressed

- User story 32 (view prior commitments summary when creating a new budget year)
