## Parent PRD

`issues/014-csv-import-prd.md`

## What to build

End-to-end contracts CSV import: backend route, reusable ImportDialog frontend component (used by all three import flows), Import button on the Contracts page, and a static CSV template.

**Backend:** `POST /api/contracts/import` accepts `multipart/form-data` with a CSV file. It parses the file, validates all rows using the validation module from `issues/015-import-validation-modules.md`, and returns HTTP 422 with all row errors if any exist. If validation passes, it resolves vendor names (case-insensitive + trim, auto-creating missing vendors), runs duplicate detection (vendor + product + effective_date), inserts non-duplicate contracts, and returns a JSON summary.

Success response shape:
```json
{
  "imported": 10,
  "skipped": 2,
  "skippedRows": [3, 7],
  "created": {
    "vendors": ["Acme Corp", "Beta LLC"]
  }
}
```

Error response (HTTP 422):
```json
{
  "errors": [
    { "row": 2, "field": "effective_date", "message": "Invalid date format. Use YYYY-MM-DD." }
  ]
}
```

**Frontend — ImportDialog component:** A reusable modal dialog (used on all three import pages). Contains: a download link for the entity-specific CSV template, a file input for CSV upload, a submit button, an error state displaying all row-level errors grouped by row number, and a success state showing records imported + auto-created entity names + skipped duplicate row numbers. Accepts props for import type, upload endpoint URL, and template file path.

**Frontend — Contracts page:** Add an Import button that opens the ImportDialog configured for contracts.

**Static template:** A CSV file with headers and one example data row. Columns: `vendor_name`, `product`, `effective_date`, `expiration_date`, `contract_number`, `description`, `notes`.

## Acceptance criteria

- [ ] `POST /api/contracts/import` returns HTTP 422 with all row errors when any row fails validation
- [ ] `POST /api/contracts/import` returns HTTP 422 when a required field (vendor_name, product, effective_date, expiration_date) is missing
- [ ] `POST /api/contracts/import` auto-creates vendors not found in the system (case-insensitive + trim match)
- [ ] `POST /api/contracts/import` skips rows that match an existing contract (vendor + product + effective_date) and includes their row numbers in `skippedRows`
- [ ] `POST /api/contracts/import` inserts all non-duplicate valid rows in a single request
- [ ] Success response includes count of imported contracts, skipped row numbers, and names of newly created vendors
- [ ] ImportDialog renders a template download link, file input, and submit button
- [ ] ImportDialog displays all row-level errors (row number + field + message) when the API returns 422
- [ ] ImportDialog displays the success summary (imported count, auto-created vendor names, skipped row numbers) on success
- [ ] Import button appears on the Contracts page and opens the ImportDialog
- [ ] Contracts CSV template file exists and contains correct headers plus one example row
- [ ] Route is protected — requires authentication and appropriate permissions

## Blocked by

- `issues/015-import-validation-modules.md`

## User stories addressed

- User story 1 (download contracts template)
- User story 4 (import contracts)
- User story 7 (all errors at once)
- User story 8 (row number references)
- User story 9 (vendor matching — case-insensitive + trim)
- User story 10 (auto-create vendors)
- User story 14 (import summary with auto-created entity names)
- User story 15 (skip duplicate contracts)
- User story 26 (error state for invalid file)
