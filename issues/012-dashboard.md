## Parent PRD

`issues/prd.md`

## What to build

The main dashboard: a high-level view of budget health for a selected year and optional department filter. Shows three KPI cards and three charts. All data is aggregated server-side and returned in a single dashboard API call. The selected year defaults to the current calendar year.

This includes:
- Worker endpoint: `GET /api/dashboard?budget_year_id=&department_id=` — returns in one response:
  - `total_allocated`: sum of all 12 monthly budget amounts for the selected year/department
  - `total_spent`: sum of actual spend (direct invoices + time-gated amortization entries) for the selected year/department
  - `monthly_budget`: array of 12 monthly budget totals
  - `monthly_actual`: array of 12 monthly actual spend totals (time-gated)
  - `current_month_budget`: budget amount for the current month
  - `current_month_actual`: actual spend for the current month
  - `prior_month_budget`: budget amount for the prior month
  - `prior_month_actual`: actual spend for the prior month
- React dashboard page:
  - Year selector (defaults to current year) and department filter dropdown
  - Three KPI cards: Total Allocated, Total Spent, Remaining (Allocated minus Spent)
  - Chart 1 (bar or line): total budgeted vs. total actual spend by month for the selected year (Recharts)
  - Chart 2 (bar): current month budgeted vs. current month actual spend (Recharts)
  - Chart 3 (bar): prior month budgeted vs. prior month actual spend (Recharts)

## Acceptance criteria

- [ ] Dashboard loads and displays correct KPI values for the current year by default
- [ ] Changing the year selector updates all KPIs and charts
- [ ] Changing the department filter updates all KPIs and charts; clearing the filter shows company-wide totals
- [ ] Total Spent includes both budgeted and unbudgeted invoices, and time-gated amortization entries
- [ ] Chart 1 shows all 12 months; future months display budget amounts with zero actual spend
- [ ] Chart 2 and Chart 3 show the correct current and prior month values
- [ ] All data is computed server-side in a single Worker query — no aggregation in the browser
- [ ] Dashboard is accessible to any authenticated user regardless of permission flags

## Blocked by

- `issues/009-amortization.md`
- `issues/010-month-reconciliation.md`

## User stories addressed

- User story 53 (dashboard scoped to selected budget year)
- User story 54 (department filter on dashboard)
- User story 55 (Total Allocated KPI)
- User story 56 (Total Spent KPI)
- User story 57 (chart: total budgeted vs total spend by month)
- User story 58 (chart: current month budgeted vs actual)
- User story 59 (chart: prior month budgeted vs actual)
