## Parent PRD

`issues/019-ytd-reporting-drilldown.md`

## What to build

Add a YTD / Full Year toggle to the Reports page and wire it to all four report tabs (Overall, By Month, By Line Item, By Category). In YTD mode, the page passes `ytd_month=<current calendar month>` to all report API calls, capping budget figures to the current month. The toggle is local to the Reports page — it does not affect the Dashboard toggle.

A label communicates the active range, e.g. "Viewing: Jan–May", consistent with the Dashboard treatment.

The By Month tab's future-month greying is handled in a follow-on slice (`issues/024`); this slice only needs to wire the toggle and update the budget figures across all tabs.

## Acceptance criteria

- [ ] A "YTD / Full Year" toggle is visible on the Reports page near the year/department filters
- [ ] Default state is YTD
- [ ] In YTD mode, all four tab API calls include `ytd_month=<current calendar month>`
- [ ] In Full Year mode, API calls omit `ytd_month` (existing behavior)
- [ ] Budget figures in all tabs (Overall, By Month, By Line Item, By Category) reflect the capped sum in YTD mode
- [ ] Variance figures update correctly based on the capped budget
- [ ] Active range label shows the correct span (e.g. "Jan–May")
- [ ] Toggle state resets to YTD on page reload (not persisted)
- [ ] Changing the year or department filter preserves the current toggle state
- [ ] Switching tabs preserves the current toggle state

## Blocked by

- Blocked by `issues/020-ytd-api-parameter.md`

## User stories addressed

- User story 3
- User story 4
- User story 19
