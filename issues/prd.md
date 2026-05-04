# PRD: Budget & Contract Management System

**Version:** 1.0
**Date:** 2026-05-02
**Author:** Tim Love

---

## Problem Statement

The organization is approaching budget season with no centralized system to track budgets, contracts, or actual spend. Budget owners have no reliable way to compare what was budgeted against what was actually spent, contract expiration dates are not being monitored, and invoices—both planned and unplanned—are not linked to the budget lines they belong to. Multi-year contracts and amortized invoices further complicate tracking because spend must be attributed to the correct month and year. The lack of a unified system makes year-over-year budget planning difficult and creates risk around contract renewals going unnoticed.

---

## Solution

A multi-tenant web application that centralizes contract management, annual budget planning, and invoice/expense tracking. The system links contracts to budget line items, tracks actual spend (including amortized invoices) against monthly budget allocations, and produces budget vs. actual reports. A dashboard surfaces key metrics at a glance. Each tenant manages its own data independently, and users can belong to multiple tenants.

**Tech Stack:**
- Frontend: React 18 + Vite 5, Tailwind CSS, shadcn/ui, Recharts
- Backend: Cloudflare Workers
- Database: Cloudflare D1 (SQLite at the edge)
- Email: Resend (via Worker)
- Hosting: Cloudflare Pages
- PWA: Tier 2 (manifest only, no service worker)

---

## User Stories

### Authentication & Tenants

1. As a new user, I want to accept an email invitation and set my password, so that I can access the tenant I was invited to.
2. As a returning user, I want to log in with my email and password, so that I can access my account.
3. As a user who belongs to multiple tenants, I want to select which tenant to view after logging in, so that I can work in the correct organization.
4. As a user, I want to switch between tenants without logging out, so that I can move between organizations efficiently.
5. As a super admin, I want to create new tenants, so that new organizations can be onboarded to the system.
6. As a super admin, I want to assign the first admin user to a new tenant, so that the tenant has someone to manage it.
7. As a tenant admin, I want to invite users by email, so that my team can access the system.
8. As a tenant admin, I want to set permission flags for each user in my tenant, so that access is appropriately controlled.
9. As a tenant admin, I want to remove a user from my tenant, so that access can be revoked when someone leaves.
10. As an invited user whose email already exists in the system, I want the invitation to add me to the new tenant without creating a duplicate account, so that I use a single login across all tenants.

### Vendor Management

11. As a user with vendor permissions, I want to add a vendor with a name and optional contact information (email, phone, address), so that vendors are consistently referenced across the system.
12. As a user with vendor permissions, I want to edit an existing vendor's details, so that contact information stays current.
13. As a user with vendor permissions, I want to delete a vendor that is not referenced by any contract, line item, or invoice, so that the vendor list stays clean.
14. As any user, I want to search and filter the vendor list, so that I can quickly find a specific vendor.

### Contract Management

15. As a user with contract permissions, I want to create a contract with vendor, product, description, effective date, expiration date, contract number, and notes, so that all contract details are captured in one place.
16. As a user with contract permissions, I want to edit an existing contract, so that details can be updated when contracts are amended.
17. As a user with contract permissions, I want to delete a contract that has no linked invoices or line items, so that inactive contracts can be removed.
18. As any user, I want to view all contracts with their status (active, expiring, expired), so that I have a clear picture of the contract landscape.
19. As any user, I want to filter contracts by expiration date range (e.g. expiring within 18 months), so that I can identify contracts that need renewal attention.
20. As any user, I want to filter contracts by vendor, so that I can see all agreements with a specific vendor.
21. As any user, I want to see which budget line items are linked to a specific contract, so that I understand the financial commitment behind each contract.

### Department Management

22. As a tenant admin, I want to create departments for my tenant, so that budget line items and spend can be organized by department.
23. As a tenant admin, I want to edit a department name, so that organizational changes are reflected.
24. As a tenant admin, I want to deactivate a department that is no longer in use, so that it stops appearing in dropdowns while preserving historical data.

### Category Management

25. As a tenant admin, I want my tenant to be seeded with a default category list (Hardware, Hosting, Maintenance, Office Supplies, Payroll, Professional Services, Software & Subscriptions, Telecom & Internet, Travel & Lodging, Utilities) when it is created, so that I can start using the system immediately.
26. As a tenant admin, I want to add custom categories, so that spend can be classified in ways specific to my organization.
27. As a tenant admin, I want to delete a category that has no line items or invoices linked to it, so that unused categories don't clutter the list.

### Cost Center & GL Account Management

28. As a tenant admin, I want to create cost centers with a code and name, so that line items can reference the correct cost center for future accounting exports.
29. As a tenant admin, I want to create GL accounts with a code and name, so that line items can reference the correct GL account for future accounting exports.
30. As a tenant admin, I want to edit and delete cost centers and GL accounts that are not in use, so that the lists stay accurate.

### Budget Management

31. As a user with budget permissions, I want to create a budget year for my tenant, so that I can begin entering line items for that fiscal year.
32. As a user with budget permissions, I want to view a "prior commitments" summary when creating a new budget year, so that I know which amortized invoices from prior years will carry spend into the new year before I start entering line items.
33. As a user with budget permissions, I want to add a line item to a budget year with the following fields: department, vendor, product/service, cost center, GL account, OpEx or CapEx, category, optional contract link, and a budgeted amount for each of the 12 months, so that the full budget is captured at the line item level.
34. As a user with budget permissions, I want to edit a line item in an open (unreconciled) month, so that corrections can be made.
35. As a user with budget permissions, I want to link a line item to an existing contract, so that budget and contract data are connected.
36. As a user with budget permissions, I want to copy line items from a prior year's budget as a starting point for a new year, so that recurring items don't have to be re-entered from scratch.
37. As any user, I want to view all line items for a budget year, filterable by department, category, vendor, OpEx/CapEx, and cost center, so that I can find specific items quickly.
38. As any user, I want pagination on line item lists, so that departments with 100–150 line items remain responsive.
39. As any user, I want to sort the line item list by any column, so that I can organize the view to suit my needs.

### Invoice & Expense Entry

40. As a user with invoice permissions, I want to enter a budgeted invoice linked to a specific line item, so that actual spend is matched to the budget.
41. As a user with invoice permissions, I want to enter an unbudgeted invoice with department, vendor, product/service, category, OpEx/CapEx, amount, invoice date, internal invoice #, vendor invoice #, and description, so that unplanned spend is still captured and tracked.
42. As a user with invoice permissions, I want to link both budgeted and unbudgeted invoices to a budget year, so that all spend in a given year is visible together.
43. As a user with invoice permissions, I want to mark an invoice as amortized, specify a start month/year and end month/year, so that the spend is distributed evenly across the specified period.
44. As a user with invoice permissions, I want the amortization schedule to default to the linked contract's effective and expiration dates when an invoice is linked to a contract, with the ability to override, so that setup is faster for contract-based invoices.
45. As any user, I want amortized spend to only count toward actual spend for months that have already occurred (up to and including the current month), so that future amortization entries don't inflate current spend figures.
46. As any user, I want to view all invoices for a budget year, filterable by department, vendor, category, budgeted/unbudgeted, and month, so that I can find specific records quickly.
47. As a user with invoice permissions, I want to edit an invoice that is in an open (unreconciled) month, so that data entry errors can be corrected.
48. As a user with invoice permissions, I want to delete an invoice that is in an open (unreconciled) month, so that incorrectly entered records can be removed.

### Reconciliation

49. As a user with reconciliation permissions, I want to lock a specific month across a budget year, so that the historical record for that month cannot be altered.
50. As any user, I want to see clearly which months are locked and which are open, so that I know what can still be edited.
51. As a user with reconciliation permissions, I want to unlock a previously locked month, make corrections, and relock it, so that errors discovered after reconciliation can be fixed by an authorized user.
52. As any user, I want the system to prevent edits to invoices or line items in a locked month, so that reconciled data is protected.

### Dashboard

53. As any user, I want a dashboard scoped to a selected budget year (defaulting to the current year), so that I see relevant data without manual filtering.
54. As any user, I want to filter the dashboard by department, so that department heads can see their own numbers.
55. As any user, I want to see Total Allocated (sum of all monthly budget amounts for the selected year and department), so that I know the full budget commitment.
56. As any user, I want to see Total Spent (sum of actual spend from both budgeted and unbudgeted invoices, time-gated to current month), so that I know how much has been spent to date.
57. As any user, I want a chart comparing total budgeted vs. total spend for the selected year, so that I can see overall budget health at a glance.
58. As any user, I want a chart comparing current month budgeted vs. current month actual spend, so that I can track in-month performance.
59. As any user, I want a chart comparing prior month budgeted vs. prior month actual spend, so that I can review last month's performance without navigating to reports.

### Reports

60. As any user, I want a budget vs. actual report with four views — overall, by month, by line item, and by category — accessible via tabs on a single report page, so that I can analyze performance from multiple angles.
61. As any user, I want the overall view to show total budgeted and total actual spend for the selected year and department filter, so that I can assess year-to-date performance.
62. As any user, I want the by-month view to show budgeted and actual spend for each of the 12 months, so that I can identify months where spend deviated from plan.
63. As any user, I want the by-line-item view to show each budget line item with its total annual budget and year-to-date actual spend, so that I can identify over- and under-performing line items.
64. As any user, I want the by-category view to show budgeted and actual spend grouped by category, so that I can see where money is going at a category level.
65. As any user, I want unbudgeted invoices to appear as a distinct section in all four report views, so that unplanned spend is visible but not mixed with budgeted line items.
66. As any user, I want all report views to be filterable by department, so that department-level reporting is available.
67. As any user, I want to export any report view to CSV, so that data can be used in external systems or shared outside the application.
68. As any user, I want all report views to use server-side pagination and filtering, so that reports with large data sets remain fast and responsive.

---

## Implementation Decisions

### Data Model

**Core tenant-scoped tables:**
- `tenants` — id, name
- `users` — id, email, password_hash, is_super_admin
- `sessions` — id, user_id, tenant_id, token, expires_at
- `user_tenants` — user_id, tenant_id, plus 7 permission flags: can_manage_vendors, can_manage_contracts, can_manage_budget, can_manage_invoices, can_reconcile, can_manage_users, can_manage_tenant
- `invitations` — id, tenant_id, email, token, expires_at, accepted_at

**Reference data tables (all tenant-scoped):**
- `departments` — id, tenant_id, name, is_active
- `vendors` — id, tenant_id, name, contact_email, contact_phone, contact_address
- `categories` — id, tenant_id, name (seeded with 10 defaults on tenant creation)
- `cost_centers` — id, tenant_id, code, name
- `gl_accounts` — id, tenant_id, code, name

**Contract tables:**
- `contracts` — id, tenant_id, vendor_id, product, description, contract_number, effective_date, expiration_date, notes

**Budget tables:**
- `budget_years` — id, tenant_id, year
- `budget_line_items` — id, budget_year_id, department_id, vendor_id, category_id, cost_center_id, gl_account_id, contract_id (nullable), product_service, opex_or_capex, plus 12 monthly amount columns (jan_amount through dec_amount)

**Invoice tables:**
- `invoices` — id, tenant_id, budget_year_id, line_item_id (nullable for unbudgeted), department_id, vendor_id, category_id, cost_center_id (nullable), gl_account_id (nullable), opex_or_capex, amount, invoice_date, internal_invoice_number, vendor_invoice_number, description, is_amortized, contract_id (nullable)
- `amortization_entries` — id, invoice_id, year, month, amount

**Reconciliation:**
- `reconciled_months` — id, tenant_id, budget_year_id, year, month, locked_at, locked_by_user_id

### Key Architectural Decisions

- **Fiscal year**: January–December, hardcoded. No per-tenant configuration needed.
- **Authentication**: custom implementation using D1 for users/sessions, no external auth provider. Passwords hashed with bcrypt. Session tokens stored in D1 `sessions` table. `tenant_id` carried in the session after tenant selection.
- **Amortization spend calculation**: actual spend from amortization entries is time-gated. Query filters `amortization_entries` where `(year < current_year) OR (year = current_year AND month <= current_month)`.
- **Reconciliation lock enforcement**: enforced in the Worker on every write operation. Checks `reconciled_months` before any INSERT or UPDATE on invoices or line items. Not just a UI guard.
- **Unbudgeted invoices**: require a department. In reports, shown as a separate section, not mixed with budgeted line items.
- **Server-side pagination**: all list views (line items, invoices, contracts, vendors) use `LIMIT`/`OFFSET` with server-side filtering and sorting. Never load all rows to the client.
- **D1 indexes**: required on department_id, vendor_id, category_id, contract_id, budget_year_id, year, and month columns across the main tables to support filtering and reporting performance.
- **Reports aggregate in SQL**: budget vs. actual totals are computed in D1 queries in the Worker, not in the browser.
- **Future commitments report**: when a new budget year is created, the Worker queries `amortization_entries` for entries in that year from invoices entered in prior years, and returns the total committed spend per department as a summary.
- **PWA**: Tier 2. Web app manifest in `public/manifest.json`. No service worker.
- **CORS**: Worker enforces strict `ALLOWED_ORIGIN`. All API calls from the React frontend go through the Worker.
- **Secrets**: session secrets and any API keys stored as Cloudflare Worker environment variables via `wrangler secret put`.

### Modules

1. **Auth module** (Worker): register, login, logout, invite, accept-invite, tenant-select. Issues and validates session tokens.
2. **Tenant admin module** (Worker): tenant CRUD (super admin only), user management, permission flag management.
3. **Reference data module** (Worker): CRUD for departments, vendors, categories, cost centers, GL accounts.
4. **Contract module** (Worker): CRUD for contracts, expiration filtering.
5. **Budget module** (Worker): budget year creation, line item CRUD, prior commitments summary.
6. **Invoice module** (Worker): invoice CRUD (budgeted and unbudgeted), amortization schedule generation and storage.
7. **Reconciliation module** (Worker): lock/unlock months, enforces lock on all write operations.
8. **Reporting module** (Worker): budget vs. actual queries for all four views, CSV export generation.
9. **Dashboard module** (Worker): aggregated KPI queries and chart data.

---

## Testing Decisions

**What makes a good test:** Tests should verify external behavior — what the module returns given specific inputs — not implementation details like internal function calls or query structure. A test should fail only when the behavior the user depends on breaks.

**Modules to test (Vitest):**
- **Amortization calculation logic**: given an invoice total, start month/year, and end month/year, verify the correct number of entries are generated with correct amounts, including cross-year spanning and edge cases (single month, partial year).
- **Spend time-gating logic**: given a set of amortization entries and a reference date, verify only entries on or before the reference date are counted as actual spend.
- **Budget vs. actual aggregation**: given a set of line items and invoices, verify the correct totals are produced for each report view.
- **Reconciliation lock enforcement**: verify that write operations against locked months are rejected and unlocked months are accepted.

**No UI component testing required** per architecture standards. Business logic functions should be extracted into pure functions in a `lib/` or `utils/` directory so they can be tested in isolation without Worker or D1 dependencies.

---

## Out of Scope

- Email/notification alerts for expiring contracts (filter on contracts list only for v1)
- PDF export (CSV only for v1)
- Self-service tenant creation (super admin only for v1; can be added behind a paywall in a future version)
- Integration with external accounting systems (future export functionality informed by managed cost center and GL account lists)
- OpEx/CapEx approval workflows
- Budget approval workflows
- Mobile-optimized native app (PWA Tier 2 only)
- Offline support (app requires live data for all meaningful actions)

---

## Further Notes

- **100–150 line items per department**: server-side pagination and filtering must be implemented from the start on all list views. This is not an optimization to add later.
- **Multi-year amortization**: the `amortization_entries` table handles any number of years. A 5-year amortized invoice generates 60 rows. No upper limit on contract or amortization duration.
- **Vendor data integrity**: vendors are shared across contracts, line items, and invoices within a tenant. Deleting a vendor should be prevented if it is referenced anywhere. Show a clear error message identifying what references it.
- **Category seed list**: Hardware, Hosting, Maintenance, Office Supplies, Payroll, Professional Services, Software & Subscriptions, Telecom & Internet, Travel & Lodging, Utilities. Applied automatically on tenant creation.
- **Future paywall hook**: the super-admin-only tenant creation path should be kept as a clean, isolated endpoint so that self-service creation (with a payment gate) can be added alongside it without restructuring the existing flow.
