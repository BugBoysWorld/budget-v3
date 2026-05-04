## Parent PRD

`issues/014-csv-import-prd.md`

## What to build

End-to-end invoices CSV import: backend route, Import button on the Invoices page, and a static CSV template. Reuses the ImportDialog component built in `issues/016-contracts-import.md`.

**Backend:** `POST /api/budget-years/{id}/invoices/import` accepts `multipart/form-data` with a CSV file. The budget year is determined by the route parameter — not a column in the CSV. It validates all rows, returns HTTP 422 with all errors if any fail, then resolves reference data:

- Vendors: case-insensitive + trim match, auto-create if missing
- Departments: must match an existing department (case-insensitive + trim); unrecognized name is a row error
- Categories: case-insensitive + trim match, auto-create if missing

All imported invoices are created as unbudgeted (`line_item_id` is null). No amortization. Duplicate detection uses the fingerprint: vendor name (lowercased, trimmed) + amount + invoice_date + vendor_invoice_number (when present). Duplicate rows are skipped and their row numbers included in the response.

Success response shape:
```json
{
  "imported": 8,
  "skipped": 1,
  "skippedRows": [5],
  "created": {
    "vendors": ["Gamma Inc"],
    "categories": ["Consulting"]
  }
}
```

**Frontend — Invoices page:** Add an Import button that opens the ImportDialog configured for invoices. The currently selected budget year is passed as the target year — the user does not specify it in the CSV.

**Static template:** A CSV file with headers and one example data row. Columns: `vendor_name`, `department`, `category`, `amount`, `invoice_date`, `opex_or_capex`, `description`, `internal_invoice_number`, `vendor_invoice_number`.

## Acceptance criteria

- [ ] `POST /api/budget-years/{id}/invoices/import` returns HTTP 422 with all row errors when any row fails validation
- [ ] Required fields (vendor_name, department, category, amount, invoice_date, opex_or_capex) missing return row errors
- [ ] Unrecognized department name returns a row error (not auto-created)
- [ ] Categories are auto-created if not found (case-insensitive + trim)
- [ ] Vendors are auto-created if not found (case-insensitive + trim)
- [ ] All imported invoices are unbudgeted (`line_item_id` is null)
- [ ] All imported invoices are non-amortized
- [ ] Imported invoices are associated with the budget year from the route parameter
- [ ] Duplicate rows (vendor + amount + invoice_date + vendor_invoice_number) are skipped with row numbers returned in `skippedRows`
- [ ] Success response includes imported count, skipped row numbers, and names of newly created vendors and categories
- [ ] Import button appears on the Invoices page and opens the ImportDialog using the currently selected budget year
- [ ] Invoices CSV template file exists and contains correct headers plus one example row
- [ ] Route is protected — requires authentication and appropriate permissions

## Blocked by

- `issues/015-import-validation-modules.md`
- `issues/016-contracts-import.md` (ImportDialog component)

## User stories addressed

- User story 3 (download invoices template)
- User story 6 (import invoices)
- User story 10 (auto-create vendors)
- User story 13 (auto-create categories for invoices)
- User story 16 (skip duplicate invoices)
- User story 18 (budget year from page context, not CSV)
- User story 22 (imported invoices are unbudgeted)
- User story 24 (department must pre-exist)
