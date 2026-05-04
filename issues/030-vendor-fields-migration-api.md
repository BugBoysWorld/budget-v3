## Parent PRD

`issues/029-cio-feature-request.md`

## What to build

Add `account_number` and `notes` columns to the `vendors` table via a new migration, and update the vendor API endpoints to accept and persist both fields.

This is the backend half of the vendor fields feature. The migration creates the columns; the API changes wire them into the existing `POST /api/vendors` and `PUT /api/vendors/{id}` endpoints. The `GET` endpoints should also return the new fields so the UI can display them.

## Acceptance criteria

- [ ] New migration file `0002_vendor_fields.sql` adds `account_number TEXT` (nullable) and `notes TEXT` (nullable) to the `vendors` table
- [ ] `POST /api/vendors` accepts and persists `account_number` and `notes`
- [ ] `PUT /api/vendors/{id}` accepts and persists `account_number` and `notes`
- [ ] `GET /api/vendors` and `GET /api/vendors/{id}` return `account_number` and `notes` in the response
- [ ] Existing vendor records without these fields are unaffected (nullable columns, no backfill required)

## Blocked by

None — can start immediately.

## User stories addressed

- User story 1 (store account number)
- User story 2 (edit account number)
- User story 3 (add notes)
- User story 4 (edit notes)
