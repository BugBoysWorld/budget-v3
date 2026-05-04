## Parent PRD

`issues/019-ytd-reporting-drilldown.md`

## What to build

Clicking a section row in the Overall report tab opens the shared drawer (introduced in `issues/025`) showing the line items within that section.

**Drawer content:**
- Header: section name, total budget (YTD or full year depending on toggle), total actual, variance
- Line item table: lists all budget line items belonging to that section — same columns as the By Line Item tab (Department, Category, Product/Service, Type, Budget, Actual, Variance)
- Each line item row is clickable: clicking it replaces the drawer content with the By Line Item drill-down view (from `issues/025`), showing that line item's monthly breakdown and invoice table. The drawer header updates to show the line item name with a breadcrumb back to the section view.

No new API endpoint needed — the existing By Line Item endpoint filtered by section covers this.

**CSV export:** Exports the line item table for that section.

## Acceptance criteria

- [ ] Clicking an Overall tab section row opens the drawer with the section name in the header
- [ ] Line item table lists all line items in that section with correct budget, actual, and variance
- [ ] Clicking a line item row in the drawer replaces content with the By Line Item invoice view
- [ ] A back/breadcrumb control in the drawer returns to the section line item list
- [ ] "Export CSV" in the section view exports the line item table for that section
- [ ] "Export CSV" in the line item invoice view exports the invoice table for that line item
- [ ] YTD/Full Year toggle state from the main page is reflected in the drawer's budget figures
- [ ] Opening the drawer for a section with one line item shows that single row correctly

## Blocked by

- Blocked by `issues/025-line-item-drill-down-drawer.md`

## User stories addressed

- User story 17
