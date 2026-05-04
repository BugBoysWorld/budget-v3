## Parent PRD

`issues/019-ytd-reporting-drilldown.md`

## What to build

Add a YTD / Full Year toggle to the Dashboard page and wire it to the KPI cards. In YTD mode, the dashboard passes `ytd_month=<current month>` to the API and KPI cards display YTD-capped figures. In Full Year mode, the existing behavior is preserved. The toggle is local to the Dashboard — it does not affect the Reports page.

A label beneath (or beside) the toggle communicates the active range, e.g. "Viewing: Jan–May".

KPI cards affected: Total Allocated, Total Spent, Remaining.

## Acceptance criteria

- [ ] A "YTD / Full Year" toggle is visible on the Dashboard near the year/department filters
- [ ] Default state is YTD
- [ ] In YTD mode, the API is called with `ytd_month=<current calendar month>`
- [ ] In Full Year mode, the API is called without `ytd_month` (existing behavior)
- [ ] KPI cards reflect the correct figures for the active mode
- [ ] Active range label updates to show the correct month span (e.g. "Jan–May" for May)
- [ ] Toggle state resets to YTD on page reload (not persisted)
- [ ] Changing the year or department filter preserves the current toggle state

## Blocked by

- Blocked by `issues/020-ytd-api-parameter.md`

## User stories addressed

- User story 1
- User story 2
- User story 4
- User story 19
