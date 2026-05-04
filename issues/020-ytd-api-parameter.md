## Parent PRD

`issues/019-ytd-reporting-drilldown.md`

## What to build

Add a `ytd_month` query parameter to the existing reports and dashboard API endpoints. When `ytd_month` is provided (integer 1–12), budget column sums are capped to Jan through that month only. When absent, all 12 months are summed as today. This is a server-side-only change — no UI changes in this slice.

Affected endpoints:
- `GET /api/dashboard?budget_year_id=&department_id=&ytd_month=`
- `GET /api/reports/overall?budget_year_id=&department_id=&ytd_month=`
- `GET /api/reports/by-month?budget_year_id=&department_id=&ytd_month=`
- `GET /api/reports/by-line-item?budget_year_id=&department_id=&ytd_month=`
- `GET /api/reports/by-category?budget_year_id=&department_id=&ytd_month=`

The YTD cap applies only to budget column sums (jan_amount through dec_amount on budget_line_items). Actuals are already time-gated by existing amortization logic and do not change.

## Acceptance criteria

- [ ] All five endpoints accept an optional `ytd_month` parameter (integer 1–12)
- [ ] When `ytd_month=5`, budget sums include only jan_amount through may_amount; jun_amount–dec_amount are excluded
- [ ] When `ytd_month` is absent, behavior is identical to today (all 12 months summed)
- [ ] When `ytd_month=12`, result is identical to the no-parameter case
- [ ] Invalid values (0, 13, non-integer) are ignored or return a 400 with a clear error
- [ ] All existing endpoint tests continue to pass

## Blocked by

None — can start immediately.

## User stories addressed

- User story 1
- User story 3
- User story 4
