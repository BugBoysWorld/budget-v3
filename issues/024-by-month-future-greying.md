## Parent PRD

`issues/019-ytd-reporting-drilldown.md`

## What to build

In YTD mode on the By Month report tab, visually differentiate future months (those after the current calendar month) from YTD months. Future month rows are greyed out and show budget allocation only — actual and variance cells display "—" rather than zero.

In Full Year mode, all 12 rows are displayed normally as today (no change to existing behavior).

## Acceptance criteria

- [ ] In YTD mode, rows for months after the current month are visually greyed out (reduced opacity or muted text color)
- [ ] Greyed-out rows show the monthly budget allocation value
- [ ] Greyed-out rows show "—" in the Actual and Variance columns (not $0.00)
- [ ] In Full Year mode, all 12 rows render normally with no greying
- [ ] The current month row is fully active (not greyed out)
- [ ] Greying updates correctly when the year changes (e.g. switching to a prior year with no current month concept shows all rows active)

## Blocked by

- Blocked by `issues/023-reports-ytd-toggle.md`

## User stories addressed

- User story 5
