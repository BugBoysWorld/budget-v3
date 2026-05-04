## Parent PRD

`issues/prd.md`

## What to build

Extend invoice entry to support unbudgeted items — invoices that are not linked to a budget line item. Unbudgeted invoices require a department (all spend is tracked at department level) and capture their own vendor, category, and OpEx/CapEx since they have no line item to inherit from. They appear as a distinct section in list views and reports, not mixed with budgeted invoices.

This includes:
- Extend existing invoice Worker endpoints to handle unbudgeted invoices (no `line_item_id`, required `department_id`, required `vendor_id`, `category_id`, `opex_or_capex`)
- Extend the invoice list endpoint with `?type=unbudgeted` filter
- React invoice form for unbudgeted invoices: department selector, vendor selector, product/service (free text), category selector, OpEx/CapEx toggle, amount, invoice date, internal invoice #, vendor invoice #, description
- In the invoice list, unbudgeted invoices are visually distinguished from budgeted invoices (e.g. a badge or separate section)
- Same reconciliation lock enforcement as budgeted invoices

## Acceptance criteria

- [ ] A user with invoice permissions can create an unbudgeted invoice with department, vendor, product/service, category, OpEx/CapEx, and all standard invoice fields
- [ ] Department is required on unbudgeted invoices — the Worker rejects requests without it
- [ ] Unbudgeted invoices are visually distinct from budgeted invoices in the list view
- [ ] The invoice list `?type=unbudgeted` filter returns only unbudgeted invoices
- [ ] Editing and deleting unbudgeted invoices in open months works correctly
- [ ] Editing or deleting in a locked month returns `409`
- [ ] Unbudgeted invoices are included in the total spend figures alongside budgeted invoices

## Blocked by

- `issues/007-budgeted-invoices.md`

## User stories addressed

- User story 41 (enter an unbudgeted invoice)
- User story 42 (link invoice to a budget year)
- User story 46 (view and filter invoices — unbudgeted filter)
- User story 47 (edit an invoice in an open month)
- User story 48 (delete an invoice in an open month)
