# PRD: YTD Reporting & Invoice Drill-Down

**Version:** 1.0
**Date:** 2026-05-04
**Source:** Client Brief 3 (CIO email, #better-reporting)

---

## Problem Statement

Budget owners currently cannot assess in-year performance accurately. Because the reports and dashboard compare full-year budget allocations against year-to-date actuals, every line item appears green — there are always months of budget remaining even when spend is running ahead of pace. There is also no way to trace a rolled-up budget or category figure down to the individual invoices that compose it. This makes it impossible to answer basic operational questions: "Are we on track this month?", "What invoices drove that variance?", or "Which categories are running hot?"

---

## Solution

Add a YTD (year-to-date) mode to both the Dashboard and Reports pages that caps budget figures to the current month, making budget-vs-actual comparisons meaningful mid-year. Add a global Full Year toggle so the original view remains accessible. Extend all four report tabs with click-through drill-down: clicking any row opens a right-side drawer showing the invoices (or line items) behind that figure, with a monthly breakdown header and month-level filtering. Extend the dashboard bar chart to surface unbudgeted spend as a stacked segment.

---

## User Stories

1. As a budget owner, I want the dashboard KPI cards to show YTD budget vs. YTD actuals by default, so that "Remaining" reflects how I am performing against what I should have spent so far — not against the full year.
2. As a budget owner, I want to toggle between YTD and Full Year mode on the Dashboard, so that I can switch to the annual view when needed for planning conversations.
3. As a budget owner, I want to toggle between YTD and Full Year mode on the Reports page independently of the Dashboard, so that each page can be set to the view most useful for its purpose.
4. As a budget owner, I want "YTD" to include the current in-progress month, so that I have visibility into spend that has already been entered for the current month.
5. As a budget owner, I want the By Month report tab to grey out future months in YTD mode, so that I can see what is coming in the year without those months appearing as false positives.
6. As a budget owner, I want the monthly bar chart on the dashboard to show a stacked bar for actual spend — splitting budgeted actuals and unbudgeted actuals into distinct color segments — so that I can see at a glance whether unbudgeted spend is affecting a given month.
7. As a budget owner, I want to hover over a bar in the dashboard chart and see a tooltip showing Budget amount, Budgeted Actual, and Unbudgeted Actual, so that I get exact figures without leaving the dashboard.
8. As a budget owner, I want to click a row in the By Line Item report tab and open a detail drawer, so that I can investigate the spend behind that line item.
9. As a budget owner, I want the line item drawer to show a 12-month breakdown of budget vs. actuals for that specific line item, so that I can see whether spend is front-loaded, back-loaded, or even across the year.
10. As a budget owner, I want the line item drawer to show a table of invoices that make up the actuals for that line item, so that I can trace the figure back to source documents.
11. As a budget owner, I want to filter the invoice table in the line item drawer by month, so that I can focus on a specific period's invoices.
12. As a budget owner, I want amortized invoices in the drawer invoice table to display the monthly amortization slice amount (not the full invoice amount), so that the figures match what is being applied to the budget in that month.
13. As a budget owner, I want to export the invoice table from any drawer to CSV, so that I can share or further analyze granular spend data outside the app.
14. As a budget owner, I want to click a row in the By Month report tab and open a detail drawer showing all invoices for that month, so that I can see exactly what was spent in a given month.
15. As a budget owner, I want the By Month drawer to flag unbudgeted invoices visually (amber), so that I can distinguish planned from unplanned spend at a glance.
16. As a budget owner, I want to click a row in the By Category report tab and open a detail drawer showing invoices for that category plus a monthly breakdown header, so that I can investigate category-level spend.
17. As a budget owner, I want to click a section row in the Overall report tab and open a detail drawer showing the line items within that section, so that I can drill from a high-level section summary into individual line items.
18. As a budget owner, I want all drawers to have a CSV export button, so that I can export at any level of drill-down.
19. As a budget owner, I want the YTD/Full Year toggle state to persist independently for the Dashboard and Reports pages within a session, so that switching views on one page does not reset the other.

---

## Implementation Decisions

### Time Period Logic (YTD vs. Full Year)

- **YTD mode:** Budget figures are summed using only the month columns Jan through the current calendar month (inclusive). Actuals are already time-gated by the existing amortization logic; no change needed there for the current year.
- **Full Year mode:** Existing behavior — all 12 monthly budget columns summed.
- **Current month definition:** The current in-progress calendar month is always included in YTD.
- **Prior year budget years:** When viewing a prior year, YTD mode is not applicable (the year is complete); the toggle should either be hidden or default to Full Year automatically.
- **Toggle state:** Stored in React component state (not persisted to localStorage). Each page (Dashboard, Reports) manages its own toggle independently.

### Dashboard Changes

- KPI cards (Total Allocated, Total Spent, Remaining) switch between YTD and Full Year figures based on toggle state.
- A "YTD / Full Year" toggle button is added near the existing year/department filters.
- The monthly bar chart retains all 12 months in both modes (future months naturally have no actuals bar).
- The Actual bar becomes a stacked bar: Budgeted Actual (existing color) + Unbudgeted Actual (amber, stacked on top).
- The chart tooltip is extended to show three labeled values: Budget, Budgeted Actual, Unbudgeted Actual.
- The dashboard API endpoint must return `monthly_unbudgeted_actual` as a new array of 12 monthly unbudgeted totals.

### Reports Page Changes

- A "YTD / Full Year" toggle is added to the Reports page header, independent of the Dashboard toggle.
- **By Month tab — YTD mode:** Rows for Jan through current month are fully active. Rows for future months are visually greyed out and show budget allocation only (actuals cells empty or shown as "—").
- **Overall, By Line Item, By Category tabs:** Budget figures in YTD mode reflect only months Jan–current month sum.

### Drill-Down Drawer (shared pattern)

- A reusable right-side drawer component is introduced, used by all four report tabs.
- The drawer opens on row click and closes via an X button or clicking outside.
- The drawer header shows the name of the clicked item (line item name, month name, category name, or section name) plus a summary of YTD budget/actual/variance.
- A "Export CSV" button lives in the drawer header.
- The drawer does not navigate away from the Reports page.

### By Line Item Drawer

- **Monthly breakdown header:** A table or compact bar showing all 12 months — each month's budget allocation and actual spend for that specific line item. Always shows all 12 months regardless of YTD/Full Year toggle on the main page.
- **Invoice table columns:** Month Applied, Invoice Date, Vendor, Description/Product, Amount (amortization slice if applicable), Budgeted/Unbudgeted flag.
- **Month filter:** A dropdown above the invoice table to filter invoices to a specific month.
- **Amortization:** For amortized invoices, each row represents an amortization entry (monthly slice), not the parent invoice. A note or icon indicates the invoice is amortized.

### By Month Drawer

- **Invoice table columns:** Vendor, Category, Line Item (if budgeted), Invoice Date, Amount, Budgeted/Unbudgeted flag (amber for unbudgeted).
- No monthly breakdown header (the context is already a single month).
- Month filter not applicable (already scoped to one month); optionally filter by Department or Category.

### By Category Drawer

- **Monthly breakdown header:** Same 12-month budget vs. actuals breakdown as By Line Item drawer, scoped to the clicked category.
- **Invoice table columns:** Month Applied, Invoice Date, Vendor, Line Item (if budgeted), Amount, Budgeted/Unbudgeted flag.
- **Month filter:** Dropdown to filter invoice table to a specific month.

### Overall Tab Drawer

- Clicking a section row opens a drawer listing the line items within that section.
- This is effectively a filtered view of the By Line Item tab. Each line item row in the drawer is itself clickable and opens the By Line Item drawer (replacing the current drawer content or stacking).
- No invoice table at this level — this is a one-level-up drill, not yet to invoices.

### API Changes

- Dashboard endpoint: add `monthly_unbudgeted_actual` (array of 12 values) to the existing response.
- Reports endpoints: add an optional `ytd_month` query parameter (integer 1–12). When provided, budget sums are capped to columns Jan through `ytd_month`. When absent, full-year behavior is preserved.
- New endpoint: `GET /api/reports/line-item/:id/invoices?month=` — returns invoice/amortization entries for a specific line item, optionally filtered by month.
- New endpoint: `GET /api/reports/month/:budget_year_id/:month/invoices` — returns all invoices applied in a given month.
- New endpoint: `GET /api/reports/category/:id/invoices?budget_year_id=&month=` — returns invoices for a category, optionally filtered by month.
- CSV export variants of the three new invoice endpoints.

### Schema Changes

No schema changes required. All data needed exists in `invoices`, `amortization_entries`, `budget_line_items`, and related tables.

---

## Testing Decisions

**What makes a good test here:** Test external behavior (API response values, UI state changes, rendered output) — not internal implementation. A good test asserts that given a specific budget year with known data, the YTD endpoint returns the correct capped sum for the current month, or that clicking a row renders a drawer with the correct invoice count.

**Modules to test:**

- **YTD budget sum logic (server):** Given a line item with known monthly allocations, assert that the `ytd_month` parameter correctly caps the sum. Test edge cases: ytd_month=1 (January only), ytd_month=12 (full year), prior year (all months included).
- **Dashboard API — unbudgeted monthly array:** Given invoices with and without line item associations, assert that `monthly_unbudgeted_actual` correctly separates unbudgeted spend by month.
- **Invoice drill-down endpoints:** Given a line item with known invoices (including amortized), assert that the response contains correct amortization slices and that the month filter returns only the correct month's entries.
- **Drawer component (UI):** Assert that clicking a By Line Item row renders a drawer with the correct line item name, and that the month filter dropdown updates the displayed invoice list.
- **By Month tab greying:** Assert that in YTD mode, rows for months after the current month have a visual indicator (aria-disabled or a CSS class) applied.

**Prior art:** Existing report endpoint tests and pagination tests in the worker routes provide patterns for server-side assertions.

---

## Out of Scope

- Persistent toggle state across sessions (localStorage or user preferences).
- Multi-level stacking of drawers (Overall → Line Item → Invoice is two levels; the second level replaces the first drawer's content rather than stacking).
- Mobile/responsive optimization of the drawer — desktop layout only for now.
- Drill-down from the Budget page (line items management) — this PRD covers Reports and Dashboard only.
- Role-based visibility restrictions on invoice-level data.
- Any changes to the reconciled months / locked period behavior.

---

## Further Notes

- The amber color for unbudgeted items is already established across the app (By Category tab, invoice forms). The stacked bar segment and drawer flag should use the same color token for consistency.
- "Almost to the invoice level" (Tim's words) is satisfied by the drawer invoice table. Full invoice edit/detail is already accessible via the Invoices page — the drawer does not need to replicate the edit form.
- The YTD toggle should be clearly labeled and visible, as it changes the meaning of all figures on the page. Consider a brief label like "Viewing: YTD (Jan–May)" to make the active filter unambiguous.
