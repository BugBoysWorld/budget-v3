## Parent PRD

`issues/019-ytd-reporting-drilldown.md`

## What to build

Extend the dashboard monthly bar chart to surface unbudgeted spend visually. Two changes:

1. **API:** The dashboard endpoint adds a `monthly_unbudgeted_actual` field — an array of 12 values representing unbudgeted invoice spend per month (invoices with no linked line item, time-gated the same way as existing actuals).

2. **Chart:** The single Actual bar per month becomes a stacked bar — the bottom segment is budgeted actual (existing color), the top segment is unbudgeted actual (amber, matching the established unbudgeted color elsewhere in the app). The Budget bar is unchanged.

3. **Tooltip:** The Recharts tooltip is extended to show three labeled rows: Budget, Budgeted Actual, Unbudgeted Actual — each with a formatted dollar amount.

This slice is independent of the YTD toggle work (slices 020–021). The stacked bar and tooltip improvements apply in both YTD and Full Year modes.

## Acceptance criteria

- [ ] Dashboard API response includes `monthly_unbudgeted_actual` as an array of 12 numbers
- [ ] `monthly_unbudgeted_actual` values correctly reflect only invoices with no linked line item for each month
- [ ] The bar chart renders a stacked Actual bar: budgeted actual (bottom) + unbudgeted actual (amber, top)
- [ ] Months with zero unbudgeted spend show no amber segment
- [ ] Hovering a bar shows a tooltip with three rows: Budget, Budgeted Actual, Unbudgeted Actual — each formatted as currency
- [ ] The Budget bar is visually unchanged
- [ ] Chart renders correctly when all unbudgeted amounts are zero

## Blocked by

None — can start immediately.

## User stories addressed

- User story 6
- User story 7
