-- Users (global, not tenant-scoped)
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_super_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Tenants
CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- User ↔ Tenant membership + permission flags
CREATE TABLE user_tenants (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  can_manage_vendors INTEGER NOT NULL DEFAULT 0,
  can_manage_contracts INTEGER NOT NULL DEFAULT 0,
  can_manage_budget INTEGER NOT NULL DEFAULT 0,
  can_manage_invoices INTEGER NOT NULL DEFAULT 0,
  can_reconcile INTEGER NOT NULL DEFAULT 0,
  can_manage_users INTEGER NOT NULL DEFAULT 0,
  can_manage_tenant INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, tenant_id)
);

-- Sessions
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tenant_id TEXT REFERENCES tenants(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_sessions_token ON sessions(token);

-- Invitations
CREATE TABLE invitations (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  accepted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_invitations_token ON invitations(token);

-- Departments (tenant-scoped, reused across budget years)
CREATE TABLE departments (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_departments_tenant ON departments(tenant_id);

-- Vendors (tenant-scoped)
CREATE TABLE vendors (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  contact_email TEXT,
  contact_phone TEXT,
  contact_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_vendors_tenant ON vendors(tenant_id);

-- Categories (tenant-scoped, seeded on tenant creation)
CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_categories_tenant ON categories(tenant_id);

-- Cost Centers (tenant-scoped)
CREATE TABLE cost_centers (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_cost_centers_tenant ON cost_centers(tenant_id);

-- GL Accounts (tenant-scoped)
CREATE TABLE gl_accounts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_gl_accounts_tenant ON gl_accounts(tenant_id);

-- Contracts
CREATE TABLE contracts (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  product TEXT NOT NULL,
  description TEXT,
  contract_number TEXT,
  effective_date TEXT NOT NULL,
  expiration_date TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_contracts_tenant ON contracts(tenant_id);
CREATE INDEX idx_contracts_vendor ON contracts(vendor_id);
CREATE INDEX idx_contracts_expiration ON contracts(expiration_date);

-- Budget Years
CREATE TABLE budget_years (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (tenant_id, year)
);
CREATE INDEX idx_budget_years_tenant ON budget_years(tenant_id);

-- Budget Line Items
CREATE TABLE budget_line_items (
  id TEXT PRIMARY KEY,
  budget_year_id TEXT NOT NULL REFERENCES budget_years(id) ON DELETE CASCADE,
  department_id TEXT NOT NULL REFERENCES departments(id),
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  category_id TEXT NOT NULL REFERENCES categories(id),
  cost_center_id TEXT NOT NULL REFERENCES cost_centers(id),
  gl_account_id TEXT NOT NULL REFERENCES gl_accounts(id),
  contract_id TEXT REFERENCES contracts(id),
  product_service TEXT NOT NULL,
  opex_or_capex TEXT NOT NULL CHECK (opex_or_capex IN ('opex', 'capex')),
  jan_amount REAL NOT NULL DEFAULT 0,
  feb_amount REAL NOT NULL DEFAULT 0,
  mar_amount REAL NOT NULL DEFAULT 0,
  apr_amount REAL NOT NULL DEFAULT 0,
  may_amount REAL NOT NULL DEFAULT 0,
  jun_amount REAL NOT NULL DEFAULT 0,
  jul_amount REAL NOT NULL DEFAULT 0,
  aug_amount REAL NOT NULL DEFAULT 0,
  sep_amount REAL NOT NULL DEFAULT 0,
  oct_amount REAL NOT NULL DEFAULT 0,
  nov_amount REAL NOT NULL DEFAULT 0,
  dec_amount REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_line_items_budget_year ON budget_line_items(budget_year_id);
CREATE INDEX idx_line_items_department ON budget_line_items(department_id);
CREATE INDEX idx_line_items_vendor ON budget_line_items(vendor_id);
CREATE INDEX idx_line_items_category ON budget_line_items(category_id);
CREATE INDEX idx_line_items_contract ON budget_line_items(contract_id);

-- Invoices (budgeted and unbudgeted)
CREATE TABLE invoices (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  budget_year_id TEXT NOT NULL REFERENCES budget_years(id),
  line_item_id TEXT REFERENCES budget_line_items(id),
  department_id TEXT NOT NULL REFERENCES departments(id),
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  category_id TEXT NOT NULL REFERENCES categories(id),
  cost_center_id TEXT REFERENCES cost_centers(id),
  gl_account_id TEXT REFERENCES gl_accounts(id),
  contract_id TEXT REFERENCES contracts(id),
  opex_or_capex TEXT NOT NULL CHECK (opex_or_capex IN ('opex', 'capex')),
  amount REAL NOT NULL,
  invoice_date TEXT NOT NULL,
  internal_invoice_number TEXT,
  vendor_invoice_number TEXT,
  description TEXT,
  is_amortized INTEGER NOT NULL DEFAULT 0,
  amortization_start_year INTEGER,
  amortization_start_month INTEGER,
  amortization_end_year INTEGER,
  amortization_end_month INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_invoices_tenant ON invoices(tenant_id);
CREATE INDEX idx_invoices_budget_year ON invoices(budget_year_id);
CREATE INDEX idx_invoices_line_item ON invoices(line_item_id);
CREATE INDEX idx_invoices_department ON invoices(department_id);
CREATE INDEX idx_invoices_vendor ON invoices(vendor_id);
CREATE INDEX idx_invoices_category ON invoices(category_id);
CREATE INDEX idx_invoices_date ON invoices(invoice_date);

-- Amortization Entries (one row per month per amortized invoice)
CREATE TABLE amortization_entries (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  amount REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_amortization_invoice ON amortization_entries(invoice_id);
CREATE INDEX idx_amortization_year_month ON amortization_entries(year, month);

-- Reconciled Months (locked months per budget year)
CREATE TABLE reconciled_months (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  budget_year_id TEXT NOT NULL REFERENCES budget_years(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  locked_at TEXT NOT NULL DEFAULT (datetime('now')),
  locked_by_user_id TEXT NOT NULL REFERENCES users(id),
  UNIQUE (budget_year_id, year, month)
);
CREATE INDEX idx_reconciled_budget_year ON reconciled_months(budget_year_id);

-- No seed data — use POST /api/auth/setup to create the first super admin.
