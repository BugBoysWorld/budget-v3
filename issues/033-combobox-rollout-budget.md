## Parent PRD

`issues/029-cio-feature-request.md`

## What to build

Replace all dropdown/select inputs on the Budget page with the shared `Combobox` component. This covers both the line item entry form (department, vendor, category, OpEx/CapEx, cost center, GL account, contract) and the filter dropdowns (department, vendor, category, OpEx/CapEx, and the copy-from-year selector).

Remove the local `Select()` wrapper component defined in `Budget.jsx` once all usages are replaced.

## Acceptance criteria

- [ ] All 7 form dropdowns in the line item entry form use `Combobox`
- [ ] All filter dropdowns on the Budget list page use `Combobox`
- [ ] The copy-from-year selector in the copy dialog uses `Combobox`
- [ ] The local `Select()` wrapper in `Budget.jsx` is removed
- [ ] Existing form submission behavior is unchanged (same values sent to API)
- [ ] Existing filter behavior is unchanged (same filtering results)

## Blocked by

- Blocked by `issues/032-shared-combobox-component.md`

## User stories addressed

- User story 17 (consistent combobox behavior across all dropdowns)
