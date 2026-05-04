## Parent PRD

`issues/029-cio-feature-request.md`

## What to build

Replace all remaining dropdown/select inputs across Contracts, Invoices, Admin, Dashboard, and Reports pages with the shared `Combobox` component.

Pages and dropdowns in scope:
- **Contracts**: vendor selector in form, vendor filter, expiration filter
- **Invoices**: line item selector, department/vendor/category/OpEx-CapEx selectors in unbudgeted form, month/year selectors in amortization date picker, all filter dropdowns
- **Admin**: any raw `<select>` elements in vendor or reference data forms
- **Dashboard**: any `<select>` elements
- **Reports**: all filter `<select>` elements across all report tabs

Remove any per-page local `Select()` wrapper components once their usages are replaced.

## Acceptance criteria

- [ ] All `<select>` and local `Select()` wrapper usages on Contracts, Invoices, Admin, Dashboard, and Reports are replaced with `Combobox`
- [ ] All per-page local `Select()` wrapper definitions are removed
- [ ] Existing form submission behavior is unchanged on all affected pages
- [ ] Existing filter behavior is unchanged on all affected pages

## Blocked by

- Blocked by `issues/032-shared-combobox-component.md`

## User stories addressed

- User story 17 (consistent combobox behavior across all dropdowns)
