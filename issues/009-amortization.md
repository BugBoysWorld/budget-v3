## Parent PRD

`issues/prd.md`

## What to build

Amortization support for both budgeted and unbudgeted invoices. When an invoice is marked as amortized, the user specifies a start and end month/year; the system divides the total evenly across all months in that range and stores one row per month in `amortization_entries`. Spend from amortization entries is time-gated — only entries on or before the current month count as actual spend. Amortization can span multiple fiscal years.

When an invoice is linked to a contract, the amortization start/end dates default to the contract's effective and expiration dates, with the ability to override.

This includes:
- Amortization schedule generation logic: given total amount, start month/year, end month/year → array of `{ year, month, amount }` entries with even distribution (handle remainder cents on the last entry)
- Worker: when creating or updating an amortized invoice, generate and store entries in `amortization_entries`; when deleting an amortized invoice, cascade-delete its entries
- Actual spend query: `SUM(amount) FROM amortization_entries WHERE invoice_id = ? AND (year < :currentYear OR (year = :currentYear AND month <= :currentMonth))`
- React invoice form: "amortized" toggle; when enabled, show start month/year and end month/year pickers; when a contract is linked, pre-populate from contract dates with an override option; show a preview of the generated monthly amount
- Vitest tests for:
  - Amortization schedule generation (single month, full year, multi-year, cross-year boundary, remainder distribution)
  - Time-gated spend calculation (entries before current month included, future entries excluded, current month included)

## Acceptance criteria

- [ ] Marking an invoice as amortized and specifying start/end months saves entries to `amortization_entries`
- [ ] A 12-month amortization of $12,000 creates 12 entries of $1,000 each
- [ ] A multi-year amortization creates entries spanning the correct years and months
- [ ] Uneven amounts distribute the remainder (e.g. $100 over 3 months = $33.34, $33.33, $33.33)
- [ ] When a contract is linked, start/end dates pre-populate from the contract's effective/expiration dates
- [ ] The user can override the pre-populated dates before saving
- [ ] The invoice form shows the calculated monthly amount as a preview before saving
- [ ] Actual spend for a given month/year only counts amortization entries on or before the current date
- [ ] Deleting an amortized invoice removes all its `amortization_entries` rows
- [ ] Editing an amortized invoice (changing amount or dates) regenerates all entries correctly
- [ ] Amortization schedule generation logic is covered by Vitest unit tests
- [ ] Time-gated spend calculation logic is covered by Vitest unit tests

## Blocked by

- `issues/007-budgeted-invoices.md`

## User stories addressed

- User story 43 (mark invoice as amortized with start/end month)
- User story 44 (default amortization dates from contract, with override)
- User story 45 (amortized spend only counts for months that have occurred)
