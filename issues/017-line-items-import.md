## Parent PRD

`issues/014-csv-import-prd.md`

## What to build

End-to-end budget line items CSV import: backend route, Import button on the Budget page, and a static CSV template. Reuses the ImportDialog component built in `issues/016-contracts-import.md`.

**Backend:** `POST /api/budget-years/{id}/line-items/import` accepts `multipart/form-data` with a CSV file. The budget year is determined by the route parameter — not a column in the CSV. It validates all rows, returns HTTP 422 with all errors if any fail, then resolves reference data:

- Vendors: case-insensitive + trim match, auto-create if missing
- Departments: must match an existing department (case-insensitive + trim); unrecognized name is a row error
- Categories: must match an existing category (case-insensitive + trim); unrecognized name is a row error
- Cost centers: match by code (case-insensitive + trim), auto-create if missing with name defaulting to `CC[code]`
- GL accounts: match by code (case-insensitive + trim), auto-create if missing with name defaulting to `GL[code]`

No duplicate detection — all valid rows are always inserted.

Blank monthly amount columns default to `0`. The `contract_id` is not set on import (left null).

Success response shape:
```json
{
  "imported": 15,
  "skipped": 0,
  "skippedRows": [],
  "created": {
    "vendors": ["Acme Corp"],
    "costCenters": ["1042"],
    "glAccounts": ["7100"]
  }
}
```

**Frontend — Budget page:** Add an Import button that opens the ImportDialog configured for line items. The currently selected budget year is passed as the target year — the user does not specify it in the CSV.

**Static template:** A CSV file with headers and one example data row. Columns: `vendor_name`, `department`, `category`, `cost_center_code`, `gl_account_code`, `product_service`, `opex_or_capex`, `jan_amount`, `feb_amount`, `mar_amount`, `apr_amount`, `may_amount`, `jun_amount`, `jul_amount`, `aug_amount`, `sep_amount`, `oct_amount`, `nov_amount`, `dec_amount`.

## Acceptance criteria

- [ ] `POST /api/budget-years/{id}/line-items/import` returns HTTP 422 with all row errors when any row fails validation
- [ ] Required fields (vendor_name, department, category, cost_center_code, gl_account_code, product_service, opex_or_capex) missing return row errors
- [ ] Unrecognized department name returns a row error (not auto-created)
- [ ] Unrecognized category name returns a row error (not auto-created)
- [ ] Vendors are auto-created if not found (case-insensitive + trim)
- [ ] Cost centers are auto-created if not found, with name `CC[code]`
- [ ] GL accounts are auto-created if not found, with name `GL[code]`
- [ ] Blank monthly amount columns are treated as `0`, not an error
- [ ] All valid rows are inserted — no duplicate detection
- [ ] Imported line items have no contract association (`contract_id` is null)
- [ ] Imported line items are associated with the budget year from the route parameter
- [ ] Success response includes imported count and names/codes of newly created vendors, cost centers, and GL accounts
- [ ] Import button appears on the Budget page and opens the ImportDialog using the currently selected budget year
- [ ] Line items CSV template file exists and contains correct headers plus one example row
- [ ] Route is protected — requires authentication and appropriate permissions

## Blocked by

- `issues/015-import-validation-modules.md`
- `issues/016-contracts-import.md` (ImportDialog component)

## User stories addressed

- User story 2 (download line items template)
- User story 5 (import budget line items)
- User story 11 (auto-create cost centers with CC[code] default name)
- User story 12 (auto-create GL accounts with GL[code] default name)
- User story 17 (always insert line items, no duplicate detection)
- User story 18 (budget year from page context, not CSV)
- User story 19 (blank monthly amounts default to 0)
- User story 23 (department must pre-exist)
- User story 25 (category must pre-exist)
