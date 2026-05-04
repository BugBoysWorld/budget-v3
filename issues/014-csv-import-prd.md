# PRD: CSV Import for Contracts, Budget Line Items, and Invoices

## Problem Statement

Finance teams managing contracts, budgets, and invoices often have existing data in spreadsheets. There is currently no way to bulk-load this data into the application — every record must be created manually, one at a time. For teams onboarding to the app or managing large volumes of data, this is a significant barrier.

## Solution

Add CSV import functionality to the Contracts, Budget, and Invoices pages. Each page gets an Import button that opens a dialog where users can download a pre-filled template, populate it with their data, and upload it. The app validates all rows before inserting anything, reports all errors at once with row references, auto-creates certain reference entities (vendors, cost centers, GL accounts, categories where specified), and presents a detailed summary of what was imported and what was skipped.

## User Stories

1. As a finance manager, I want to download a CSV template for contracts, so that I know exactly which columns are required and in what format.
2. As a finance manager, I want to download a CSV template for budget line items, so that I can populate it in Excel or Google Sheets before uploading.
3. As a finance manager, I want to download a CSV template for invoices, so that I have a starting point that matches what the app expects.
4. As a finance manager, I want to import a CSV of contracts, so that I don't have to enter each contract manually.
5. As a finance manager, I want to import a CSV of budget line items into a specific budget year, so that I can bulk-load my annual budget.
6. As a finance manager, I want to import a CSV of invoices into a specific budget year, so that I can bulk-load historical spend data.
7. As a finance manager, I want all validation errors across all rows reported at once, so that I can fix my CSV in a single pass rather than re-uploading repeatedly.
8. As a finance manager, I want each validation error to reference the specific row number in my CSV, so that I can navigate directly to the problem row in my spreadsheet.
9. As a finance manager, I want vendor names to be matched case-insensitively with whitespace trimmed, so that minor formatting inconsistencies don't create duplicate vendors.
10. As a finance manager, I want new vendors to be created automatically if they don't exist in the system, so that I don't have to pre-register every vendor before importing.
11. As a finance manager, I want new cost centers to be created automatically with a default name of CC[code] if they don't exist, so that I can import line items without manually setting up every cost center first.
12. As a finance manager, I want new GL accounts to be created automatically with a default name of GL[code] if they don't exist, so that I can import line items without manually setting up every GL account first.
13. As a finance manager, I want categories to be created automatically when importing invoices if they don't exist, so that new spend categories don't block my invoice import.
14. As a finance manager, I want to see a summary after a successful import showing how many records were created and which new vendors, cost centers, GL accounts, and categories were auto-created, so that I can verify no unintended entries were added.
15. As a finance manager, I want the import to skip duplicate contracts and show me which row numbers were skipped, so that I can safely re-run an import without creating duplicate contracts.
16. As a finance manager, I want the import to skip duplicate invoices and show me which row numbers were skipped, so that I can safely re-run an import without creating duplicate invoices.
17. As a finance manager, I want budget line item imports to always insert regardless of apparent duplicates, so that I can intentionally add multiple line items for the same vendor and product in the same year.
18. As a finance manager, I want the budget year for line item and invoice imports to be determined by the year I already have selected on the page, so that I don't have to specify the year redundantly in every row.
19. As a finance manager, I want monthly budget amounts in line item imports to default to zero when left blank, so that I only need to fill in months where spend is planned.
20. As a finance manager, I want opex/capex values to be accepted case-insensitively with whitespace trimmed, so that "OPEX", "Opex", and "opex" all work.
21. As a finance manager, I want dates in the CSV to follow YYYY-MM-DD format, so that there is no ambiguity between date conventions.
22. As a finance manager, I want imported invoices to be created as unbudgeted, so that I can associate them with line items manually if needed.
23. As a finance manager, I want departments to be validated against existing departments when importing line items, so that typos don't silently create orphaned line items under phantom departments.
24. As a finance manager, I want departments to be validated against existing departments when importing invoices, so that reporting by department remains accurate.
25. As a finance manager, I want categories to be validated against existing categories when importing budget line items, so that the category taxonomy used in reports stays controlled.
26. As a finance manager, I want the import dialog to show me a clear error state if no file is selected or if the file is not a valid CSV, so that I get immediate feedback on obvious mistakes.
27. As a finance manager, I want all string fields in the CSV to have leading and trailing whitespace trimmed automatically, so that copy-paste artifacts don't cause validation failures.

## Implementation Decisions

### Modules

**CSV Validation Module (new, backend — deep, testable)**
A pure-function module with no database access. Exposes one validation function per import type (`validateContractRow`, `validateLineItemRow`, `validateInvoiceRow`). Each function takes a raw row object (string values from the parsed CSV) and returns either a validated, normalized record or a list of field-level error messages. This module handles: required field checks, date format parsing, opex/capex normalization, numeric coercion for amounts and monthly values, and whitespace trimming. Because it is pure and stateless, it is straightforward to unit test exhaustively.

**Duplicate Detection Module (new, backend — deep, testable)**
Pure functions that compute a canonical fingerprint for a contract or invoice record and check it against a set of existing fingerprints loaded from the database before the import run begins. Contract fingerprint: vendor name (lowercased, trimmed) + product + effective_date. Invoice fingerprint: vendor name (lowercased, trimmed) + amount + invoice_date + vendor_invoice_number (if present). Returns the set of row numbers that match existing records.

**Reference Data Resolver (new, backend)**
Functions called after validation that resolve entity names to IDs within the database. For each import type, this layer: looks up vendors case-insensitively and creates missing ones; looks up cost centers and GL accounts by code and creates missing ones with default names; looks up categories case-insensitively and creates missing ones (invoices only); validates department names against existing records and returns an error for unrecognized names. Tracks all newly created entities so they can be included in the import summary.

**Import API Routes (new, backend)**
Three new POST endpoints that accept `multipart/form-data` with a CSV file attachment:
- `POST /api/contracts/import`
- `POST /api/budget-years/{id}/line-items/import`
- `POST /api/budget-years/{id}/invoices/import`

Each route orchestrates: CSV parsing → row-level validation (all rows) → early return with all errors if any exist → reference resolution and duplicate detection → bulk insert of valid, non-duplicate rows → return of import summary (counts, auto-created entity names, skipped row numbers).

**ImportDialog Component (new, frontend — reusable)**
A modal dialog used on all three pages. Responsibilities: template download link, CSV file selection, upload trigger, display of row-level validation errors (grouped by row number), display of success summary (records imported, auto-created entities with names, skipped duplicates with row numbers). Accepts props for import type and current budget year ID where applicable. Does not contain import logic — delegates entirely to the API.

**Static CSV Templates (new)**
Three pre-built CSV files served as static assets. Columns per type:

- Contracts: `vendor_name`, `product`, `effective_date`, `expiration_date`, `contract_number`, `description`, `notes`
- Line Items: `vendor_name`, `department`, `category`, `cost_center_code`, `gl_account_code`, `product_service`, `opex_or_capex`, `jan_amount`, `feb_amount`, `mar_amount`, `apr_amount`, `may_amount`, `jun_amount`, `jul_amount`, `aug_amount`, `sep_amount`, `oct_amount`, `nov_amount`, `dec_amount`
- Invoices: `vendor_name`, `department`, `category`, `amount`, `invoice_date`, `opex_or_capex`, `description`, `internal_invoice_number`, `vendor_invoice_number`

Templates include a single example data row to illustrate expected formats. **Note:** templates must be manually updated if column requirements change.

**Page Modifications**
- Contracts page: add Import button, wire up ImportDialog
- Budget page: add Import button, wire up ImportDialog (uses currently selected budget year)
- Invoices page: add Import button, wire up ImportDialog (uses currently selected budget year)

### Schema Changes
None. All imported entities map to existing tables without schema modification.

### API Contract
All import endpoints return JSON:
```
{
  "imported": <number>,
  "skipped": <number>,
  "skippedRows": [<row numbers>],
  "created": {
    "vendors": ["name", ...],
    "costCenters": ["code", ...],
    "glAccounts": ["code", ...],
    "categories": ["name", ...]
  }
}
```
On validation failure, return HTTP 422 with:
```
{
  "errors": [
    { "row": <number>, "field": "<field>", "message": "<message>" },
    ...
  ]
}
```

### Key Validation Rules
- Dates must be YYYY-MM-DD
- `opex_or_capex` must be `opex` or `capex` (case-insensitive, whitespace trimmed)
- All string values: leading/trailing whitespace trimmed
- Vendor name matching: case-insensitive + trim
- Department and category (line items): must match existing records; unrecognized name = row error
- Monthly amount fields: blank or missing = 0; non-numeric = row error
- Contract expiration_date must be after effective_date

## Testing Decisions

**What makes a good test here:** test external behavior, not implementation. For the validation module, this means: given a raw CSV row, assert the returned errors or the normalized record. Do not test internal parsing steps. For the duplicate detection module: given a set of existing fingerprints and an incoming row, assert whether it is flagged as a duplicate.

**Modules to test:**

- **CSV Validation Module** — unit tests covering: required field missing, invalid date format, invalid opex_or_capex value, numeric coercion of amounts, blank monthly amounts defaulting to 0, whitespace trimming, expiration before effective date. This module is the highest-value test target because it is pure and has many edge cases.
- **Duplicate Detection Module** — unit tests covering: exact match, case-insensitive vendor match, missing vendor_invoice_number fallback, no false positives on different vendors/dates.
- **Import API routes** — integration tests (similar in style to existing route tests in the worker) covering: happy path for each entity type, validation error response shape, auto-creation of vendors/cost centers/GL accounts, rejection of unrecognized departments, duplicate skipping behavior.

**Prior art:** existing route tests in `worker/src/routes/` and unit tests in `src/lib/` (e.g. `amortization.test.js`) demonstrate the testing patterns already used in this codebase.

## Out of Scope

- Excel (.xlsx) import support
- Amortized invoice import
- Budgeted invoice import (tying imported invoices to existing line items)
- Auto-creation of departments during import (for any entity type)
- Auto-creation of categories during line item import
- Import of reference data tables themselves (vendors, departments, etc.) in isolation
- Duplicate detection for budget line items
- Undo / rollback of a completed import
- Import history or audit log
- Background/async import for large files

## Further Notes

- Static CSV templates are the simplest delivery mechanism but require manual maintenance. Any future changes to required columns must be reflected in the template files and communicated to users who may have saved old templates locally.
- The "always insert" policy for line items means re-running an import will create duplicates. This is intentional and consistent with how the manual UI works. Users should be aware of this.
- Auto-created cost centers and GL accounts receive default names (`CC[code]`, `GL[code]`). These are intended as placeholders — finance teams should review and rename them after import.
- Row numbers in error and skip reports correspond to the row's position in the uploaded file (row 1 = header, row 2 = first data row).
