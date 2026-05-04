## Parent PRD

`issues/014-csv-import-prd.md`

## What to build

Pure backend modules with no database access and no UI — the shared foundation for all three import flows.

**CSV Validation Module:** one validation function per import type (`validateContractRow`, `validateLineItemRow`, `validateInvoiceRow`). Each takes a raw row object (string values from a parsed CSV) and returns either a normalized, validated record or a list of field-level errors. Handles required field checks, date format parsing (YYYY-MM-DD), opex/capex normalization (case-insensitive, whitespace trimmed), numeric coercion for amounts and monthly values, blank monthly amounts defaulting to 0, and whitespace trimming on all string fields. Contract validation also checks that expiration_date is after effective_date.

**Duplicate Detection Module:** pure functions that compute a canonical fingerprint for contracts and invoices, and check an incoming record against a pre-loaded set of existing fingerprints. Contract fingerprint: vendor name (lowercased, trimmed) + product + effective_date. Invoice fingerprint: vendor name (lowercased, trimmed) + amount + invoice_date + vendor_invoice_number (when present). Returns which row numbers match existing records.

Both modules must have comprehensive unit tests. See `src/lib/amortization.test.js` as prior art for testing style.

## Acceptance criteria

- [ ] `validateContractRow` returns errors for missing required fields (vendor_name, product, effective_date, expiration_date)
- [ ] `validateContractRow` returns an error when expiration_date is not after effective_date
- [ ] `validateLineItemRow` returns errors for missing required fields (vendor_name, department, category, cost_center_code, gl_account_code, product_service, opex_or_capex)
- [ ] `validateInvoiceRow` returns errors for missing required fields (vendor_name, department, category, amount, invoice_date, opex_or_capex)
- [ ] Invalid date format (not YYYY-MM-DD) returns a row error for date fields
- [ ] `opex_or_capex` values of `OPEX`, `Opex`, `opex`, ` opex ` all normalize to `opex`; invalid values return an error
- [ ] Blank or missing monthly amount fields on line items default to `0`, not an error
- [ ] Non-numeric amount or monthly amount values return a row error
- [ ] All string fields have leading/trailing whitespace trimmed before validation
- [ ] Duplicate detection correctly identifies a contract matching on vendor (case-insensitive) + product + effective_date
- [ ] Duplicate detection correctly identifies an invoice matching on vendor + amount + invoice_date + vendor_invoice_number
- [ ] Duplicate detection does not false-positive when vendor names differ only by case on non-matching records
- [ ] All unit tests pass

## Blocked by

None — can start immediately.

## User stories addressed

- User story 7 (all errors reported at once)
- User story 8 (row number references)
- User story 10 (vendor auto-create logic normalization)
- User story 11 (cost center auto-create normalization)
- User story 12 (GL account auto-create normalization)
- User story 15 (duplicate contract skipping)
- User story 16 (duplicate invoice skipping)
- User story 19 (blank monthly amounts default to 0)
- User story 20 (opex/capex case-insensitive)
- User story 21 (YYYY-MM-DD date format)
- User story 27 (whitespace trimming)
