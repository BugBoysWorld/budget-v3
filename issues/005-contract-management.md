## Parent PRD

`issues/prd.md`

## What to build

End-to-end contract management: create, view, edit, and delete contracts. Each contract belongs to a vendor and tracks one product. The contracts list supports filtering by expiration date range (the primary use case from the brief: "expiring in the next 18 months") and by vendor.

This includes:
- Worker endpoints: `GET /api/contracts`, `POST /api/contracts`, `PUT /api/contracts/:id`, `DELETE /api/contracts/:id`, `GET /api/contracts/:id`
- Delete blocked if the contract is referenced by any line item or invoice — return `409`
- List endpoint supports `?expiring_within_months=`, `?vendor_id=`, `?page=`, `?limit=`, `?sort=` query parameters
- Computed `status` field returned on each contract: `active` (expiration > today), `expiring` (expiration within 90 days), `expired` (expiration <= today)
- React contracts list page: paginated table with status badge, expiration date, vendor, product, contract number; filter controls for expiration range and vendor
- React contract detail/form: all fields from the PRD (vendor, product, description, contract number, effective date, expiration date, notes)
- `can_manage_contracts` permission required to create, edit, delete; any user can view

## Acceptance criteria

- [ ] A user with contract permissions can create a contract with all required fields
- [ ] Vendor is selected from the tenant's vendor list (not free-text)
- [ ] The contracts list displays status badges (active / expiring / expired) correctly
- [ ] Filtering by "expiring within 18 months" returns only contracts with expiration dates within that window
- [ ] Filtering by vendor narrows the list correctly
- [ ] A contract referenced by a line item or invoice cannot be deleted; a clear error is shown
- [ ] An unreferenced contract can be deleted with confirmation
- [ ] All list queries are paginated server-side
- [ ] Users without `can_manage_contracts` cannot create, edit, or delete (Worker returns `403`)
- [ ] Any authenticated user can view the contracts list and detail

## Blocked by

- `issues/004-reference-data.md`

## User stories addressed

- User story 15 (create a contract)
- User story 16 (edit a contract)
- User story 17 (delete an unreferenced contract)
- User story 18 (view all contracts with status)
- User story 19 (filter contracts by expiration date range)
- User story 20 (filter contracts by vendor)
- User story 21 (see which line items are linked to a contract)
