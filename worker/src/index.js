import { setup, login, logout, tenantSelect, me } from './routes/auth.js'
import { listTenants, createTenant, deleteTenant } from './routes/admin.js'
import {
  listUsers, updatePermissions, removeUser,
  createInvitation, checkInvite, acceptInvite,
} from './routes/tenants.js'
import { listContracts, getContract, createContract, updateContract, deleteContract } from './routes/contracts.js'
import { importContracts, importLineItems, importInvoices } from './routes/import.js'
import { listBudgetYears, createBudgetYear, listLineItems, createLineItem, updateLineItem, deleteLineItem, copyLineItems, getPriorCommitments } from './routes/budget.js'
import { listInvoices, createInvoice, updateInvoice, deleteInvoice } from './routes/invoices.js'
import { getReconciliation, lockMonth, unlockMonth } from './routes/reconciliation.js'
import { getDashboard } from './routes/dashboard.js'
import { getReport, getReportCsv, getLineItemInvoices, getLineItemInvoicesCsv, getMonthInvoices, getMonthInvoicesCsv, getCategoryInvoices, getCategoryInvoicesCsv } from './routes/reports.js'
import {
  listVendors, createVendor, updateVendor, deleteVendor,
  listDepartments, createDepartment, updateDepartment,
  listCategories, createCategory, deleteCategory,
  listCostCenters, createCostCenter, updateCostCenter, deleteCostCenter,
  listGlAccounts, createGlAccount, updateGlAccount, deleteGlAccount,
} from './routes/reference.js'
import { json } from './utils.js'

function corsHeaders(req) {
  const origin = req.headers.get('Origin') || ''
  const allowed =
    origin === 'https://bt.timrjlove.com' ||
    origin === 'https://budget-v3.pages.dev' ||
    origin.endsWith('.budget-v3.pages.dev') ||
    origin === 'http://localhost:5173'
  if (!allowed && origin !== '') return null
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  }
}

async function router(req, env) {
  const url = new URL(req.url)
  const path = url.pathname
  const method = req.method

  // Health
  if (path === '/api/health' && method === 'GET') return json({ status: 'ok' })

  // Dashboard
  if (path === '/api/dashboard' && method === 'GET') return getDashboard(req, env)

  // Reports
  const reportCsvMatch = path.match(/^\/api\/reports\/(overall|by-month|by-line-item|by-category)\/csv$/)
  if (reportCsvMatch && method === 'GET') return getReportCsv(req, env, reportCsvMatch[1])
  const reportMatch = path.match(/^\/api\/reports\/(overall|by-month|by-line-item|by-category)$/)
  if (reportMatch && method === 'GET') return getReport(req, env, reportMatch[1])
  const liInvoicesCsvMatch = path.match(/^\/api\/reports\/line-item\/([^/]+)\/invoices\/csv$/)
  if (liInvoicesCsvMatch && method === 'GET') return getLineItemInvoicesCsv(req, env, liInvoicesCsvMatch[1])
  const liInvoicesMatch = path.match(/^\/api\/reports\/line-item\/([^/]+)\/invoices$/)
  if (liInvoicesMatch && method === 'GET') return getLineItemInvoices(req, env, liInvoicesMatch[1])
  if (path === '/api/reports/month-invoices/csv' && method === 'GET') return getMonthInvoicesCsv(req, env)
  if (path === '/api/reports/month-invoices' && method === 'GET') return getMonthInvoices(req, env)
  const catInvoicesCsvMatch = path.match(/^\/api\/reports\/category\/([^/]+)\/invoices\/csv$/)
  if (catInvoicesCsvMatch && method === 'GET') return getCategoryInvoicesCsv(req, env, catInvoicesCsvMatch[1])
  const catInvoicesMatch = path.match(/^\/api\/reports\/category\/([^/]+)\/invoices$/)
  if (catInvoicesMatch && method === 'GET') return getCategoryInvoices(req, env, catInvoicesMatch[1])

  // Auth
  if (path === '/api/auth/setup' && method === 'POST') return setup(req, env)
  if (path === '/api/auth/login' && method === 'POST') return login(req, env)
  if (path === '/api/auth/logout' && method === 'POST') return logout(req, env)
  if (path === '/api/auth/tenant-select' && method === 'POST') return tenantSelect(req, env)
  if (path === '/api/auth/me' && method === 'GET') return me(req, env)
  if (path === '/api/auth/check-invite' && method === 'GET') return checkInvite(req, env)
  if (path === '/api/auth/accept-invite' && method === 'POST') return acceptInvite(req, env)

  // Super admin — tenant management
  if (path === '/api/admin/tenants' && method === 'GET') return listTenants(req, env)
  if (path === '/api/admin/tenants' && method === 'POST') return createTenant(req, env)
  const adminTenantMatch = path.match(/^\/api\/admin\/tenants\/([^/]+)$/)
  if (adminTenantMatch && method === 'DELETE') return deleteTenant(req, env, adminTenantMatch[1])

  // Tenant — user management
  const tenantUsersMatch = path.match(/^\/api\/tenants\/([^/]+)\/users$/)
  if (tenantUsersMatch && method === 'GET') return listUsers(req, env, tenantUsersMatch[1])

  const tenantInviteMatch = path.match(/^\/api\/tenants\/([^/]+)\/invitations$/)
  if (tenantInviteMatch && method === 'POST') return createInvitation(req, env, tenantInviteMatch[1])

  const tenantUserPermMatch = path.match(/^\/api\/tenants\/([^/]+)\/users\/([^/]+)\/permissions$/)
  if (tenantUserPermMatch && method === 'PUT') return updatePermissions(req, env, tenantUserPermMatch[1], tenantUserPermMatch[2])

  const tenantUserMatch = path.match(/^\/api\/tenants\/([^/]+)\/users\/([^/]+)$/)
  if (tenantUserMatch && method === 'DELETE') return removeUser(req, env, tenantUserMatch[1], tenantUserMatch[2])

  // Budget years
  if (path === '/api/budget-years' && method === 'GET') return listBudgetYears(req, env)
  if (path === '/api/budget-years' && method === 'POST') return createBudgetYear(req, env)
  const priorCommitmentsMatch = path.match(/^\/api\/budget-years\/([^/]+)\/prior-commitments$/)
  if (priorCommitmentsMatch && method === 'GET') return getPriorCommitments(req, env, priorCommitmentsMatch[1])
  const copyMatch = path.match(/^\/api\/budget-years\/([^/]+)\/line-items\/copy-from\/([^/]+)$/)
  if (copyMatch && method === 'POST') return copyLineItems(req, env, copyMatch[1], copyMatch[2])
  const lineItemsImportMatch = path.match(/^\/api\/budget-years\/([^/]+)\/line-items\/import$/)
  if (lineItemsImportMatch && method === 'POST') return importLineItems(req, env, lineItemsImportMatch[1])
  const lineItemsMatch = path.match(/^\/api\/budget-years\/([^/]+)\/line-items$/)
  if (lineItemsMatch && method === 'GET') return listLineItems(req, env, lineItemsMatch[1])
  if (lineItemsMatch && method === 'POST') return createLineItem(req, env, lineItemsMatch[1])
  const lineItemMatch = path.match(/^\/api\/budget-years\/([^/]+)\/line-items\/([^/]+)$/)
  if (lineItemMatch && method === 'PUT') return updateLineItem(req, env, lineItemMatch[1], lineItemMatch[2])
  if (lineItemMatch && method === 'DELETE') return deleteLineItem(req, env, lineItemMatch[1], lineItemMatch[2])

  // Reconciliation
  const reconBase = path.match(/^\/api\/budget-years\/([^/]+)\/reconciliation$/)
  if (reconBase && method === 'GET') return getReconciliation(req, env, reconBase[1])
  const reconLock = path.match(/^\/api\/budget-years\/([^/]+)\/reconciliation\/(lock|unlock)$/)
  if (reconLock && method === 'POST') return reconLock[2] === 'lock' ? lockMonth(req, env, reconLock[1]) : unlockMonth(req, env, reconLock[1])

  // Budgeted invoices
  const invoicesImportMatch = path.match(/^\/api\/budget-years\/([^/]+)\/invoices\/import$/)
  if (invoicesImportMatch && method === 'POST') return importInvoices(req, env, invoicesImportMatch[1])
  const byInvoicesMatch = path.match(/^\/api\/budget-years\/([^/]+)\/invoices$/)
  if (byInvoicesMatch && method === 'GET') return listInvoices(req, env, byInvoicesMatch[1])
  if (byInvoicesMatch && method === 'POST') return createInvoice(req, env, byInvoicesMatch[1])
  const byInvoiceMatch = path.match(/^\/api\/budget-years\/([^/]+)\/invoices\/([^/]+)$/)
  if (byInvoiceMatch && method === 'PUT') return updateInvoice(req, env, byInvoiceMatch[1], byInvoiceMatch[2])
  if (byInvoiceMatch && method === 'DELETE') return deleteInvoice(req, env, byInvoiceMatch[1], byInvoiceMatch[2])

  // Contracts
  if (path === '/api/contracts/import' && method === 'POST') return importContracts(req, env)
  if (path === '/api/contracts' && method === 'GET') return listContracts(req, env)
  if (path === '/api/contracts' && method === 'POST') return createContract(req, env)
  const contractMatch = path.match(/^\/api\/contracts\/([^/]+)$/)
  if (contractMatch && method === 'GET') return getContract(req, env, contractMatch[1])
  if (contractMatch && method === 'PUT') return updateContract(req, env, contractMatch[1])
  if (contractMatch && method === 'DELETE') return deleteContract(req, env, contractMatch[1])

  // Reference data — Vendors
  if (path === '/api/vendors' && method === 'GET') return listVendors(req, env)
  if (path === '/api/vendors' && method === 'POST') return createVendor(req, env)
  const vendorMatch = path.match(/^\/api\/vendors\/([^/]+)$/)
  if (vendorMatch && method === 'PUT') return updateVendor(req, env, vendorMatch[1])
  if (vendorMatch && method === 'DELETE') return deleteVendor(req, env, vendorMatch[1])

  // Reference data — Departments
  if (path === '/api/departments' && method === 'GET') return listDepartments(req, env)
  if (path === '/api/departments' && method === 'POST') return createDepartment(req, env)
  const deptMatch = path.match(/^\/api\/departments\/([^/]+)$/)
  if (deptMatch && method === 'PUT') return updateDepartment(req, env, deptMatch[1])

  // Reference data — Categories
  if (path === '/api/categories' && method === 'GET') return listCategories(req, env)
  if (path === '/api/categories' && method === 'POST') return createCategory(req, env)
  const catMatch = path.match(/^\/api\/categories\/([^/]+)$/)
  if (catMatch && method === 'DELETE') return deleteCategory(req, env, catMatch[1])

  // Reference data — Cost Centers
  if (path === '/api/cost-centers' && method === 'GET') return listCostCenters(req, env)
  if (path === '/api/cost-centers' && method === 'POST') return createCostCenter(req, env)
  const ccMatch = path.match(/^\/api\/cost-centers\/([^/]+)$/)
  if (ccMatch && method === 'PUT') return updateCostCenter(req, env, ccMatch[1])
  if (ccMatch && method === 'DELETE') return deleteCostCenter(req, env, ccMatch[1])

  // Reference data — GL Accounts
  if (path === '/api/gl-accounts' && method === 'GET') return listGlAccounts(req, env)
  if (path === '/api/gl-accounts' && method === 'POST') return createGlAccount(req, env)
  const glMatch = path.match(/^\/api\/gl-accounts\/([^/]+)$/)
  if (glMatch && method === 'PUT') return updateGlAccount(req, env, glMatch[1])
  if (glMatch && method === 'DELETE') return deleteGlAccount(req, env, glMatch[1])

  return json({ error: 'Not found' }, 404)
}

export default {
  async fetch(req, env) {
    const headers = corsHeaders(req)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers || {} })
    if (headers === null) return new Response('Forbidden', { status: 403 })

    const response = await router(req, env)
    const newHeaders = new Headers(response.headers)
    Object.entries(headers).forEach(([k, v]) => newHeaders.set(k, v))
    return new Response(response.body, { status: response.status, headers: newHeaders })
  },
}
