## Parent PRD

`issues/prd.md`

## What to build

Budget year creation and line item management. A budget year is a container for all line items in a given fiscal year. Line items are the core of the budget: each belongs to one department and carries monthly allocation amounts for all 12 months plus metadata (vendor, product/service, cost center, GL account, OpEx/CapEx, category, optional contract link).

This includes:
- Worker endpoints: `GET /api/budget-years`, `POST /api/budget-years`, `GET /api/budget-years/:id/line-items`, `POST /api/budget-years/:id/line-items`, `PUT /api/budget-years/:id/line-items/:itemId`, `DELETE /api/budget-years/:id/line-items/:itemId`
- Line item list endpoint supports `?department_id=`, `?category_id=`, `?vendor_id=`, `?opex_or_capex=`, `?cost_center_id=`, `?page=`, `?limit=`, `?sort=` query parameters (server-side)
- Copy line items from a prior year: `POST /api/budget-years/:id/line-items/copy-from/:sourceYearId` — copies all line items from the source year into the target year, resetting monthly amounts to zero
- React budget page: year selector, department filter, paginated line item table (sortable by any column), add/edit line item form
- Line item form: all fields from the PRD; contract field is optional and populates from the contracts list; monthly amount inputs for all 12 months
- `can_manage_budget` required to create, edit, delete line items; any user can view

## Acceptance criteria

- [ ] A user with budget permissions can create a budget year
- [ ] A user with budget permissions can add a line item with all required fields and 12 monthly amounts
- [ ] Vendor, department, category, cost center, GL account are all selected from managed lists (not free-text)
- [ ] Contract link is optional; when selected, populates from the contracts list
- [ ] The line item list is paginated server-side and supports filtering by department, category, vendor, OpEx/CapEx, and cost center
- [ ] The line item list is sortable by any column
- [ ] A line item can be edited (all fields including monthly amounts)
- [ ] A line item can be deleted (with confirmation)
- [ ] Line items from a prior year can be copied into a new budget year with monthly amounts reset to zero
- [ ] With 150 line items in a department, the list loads and filters without performance issues
- [ ] Users without `can_manage_budget` cannot create, edit, or delete line items (Worker returns `403`)

## Blocked by

- `issues/004-reference-data.md`
- `issues/005-contract-management.md`

## User stories addressed

- User story 31 (create a budget year)
- User story 33 (add a line item with all fields)
- User story 34 (edit a line item in an open month)
- User story 35 (link a line item to a contract)
- User story 36 (copy line items from a prior year)
- User story 37 (view and filter line items)
- User story 38 (pagination for large line item lists)
- User story 39 (sort line items by any column)
