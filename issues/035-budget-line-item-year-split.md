## Parent PRD

`issues/029-cio-feature-request.md`

## What to build

Add a "full year amount" convenience input and a "split evenly" checkbox to the budget line item form, above the 12 monthly fields. When the checkbox is checked, all 12 monthly fields are populated with the annual amount divided by 12 (rounded to 2 decimal places). Monthly fields remain editable after splitting. The full-year amount is never submitted to the API.

No schema or API changes required — this is a pure UI enhancement to the existing line item form.

## Acceptance criteria

- [ ] A "full year amount" number input appears above the monthly fields in the line item form
- [ ] A "split evenly" checkbox appears next to the full-year amount input
- [ ] Checking the checkbox sets each of the 12 monthly fields to `Math.round((amount / 12) * 100) / 100`
- [ ] Monthly fields remain editable after the split is applied
- [ ] Unchecking the checkbox leaves the monthly field values unchanged
- [ ] The full-year amount field value is not included in the form submission payload
- [ ] Behavior applies to both the add form and the edit form

## Blocked by

None — can start immediately.

## User stories addressed

- User story 8 (enter a single full-year amount)
- User story 9 (split evenly across 12 months)
- User story 10 (monthly fields remain editable after split)
- User story 11 (unchecking leaves values as-is)
- User story 12 (full-year amount not persisted)
