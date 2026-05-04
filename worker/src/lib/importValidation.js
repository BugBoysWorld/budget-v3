const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function t(v) {
  return (v ?? '').toString().trim()
}

function normalizeOpex(v) {
  const s = t(v).toLowerCase()
  if (s === 'opex' || s === 'capex') return s
  return null
}

function parseMonthAmount(v) {
  const s = t(v)
  if (s === '') return 0
  const n = parseFloat(s)
  return isNaN(n) ? null : n
}

export function validateContractRow(row) {
  const errors = []

  const vendor_name = t(row.vendor_name)
  const product = t(row.product)
  const effective_date = t(row.effective_date)
  const expiration_date = t(row.expiration_date)

  if (!vendor_name) errors.push({ field: 'vendor_name', message: 'Vendor name is required' })
  if (!product) errors.push({ field: 'product', message: 'Product is required' })

  if (!effective_date) {
    errors.push({ field: 'effective_date', message: 'Effective date is required' })
  } else if (!DATE_RE.test(effective_date)) {
    errors.push({ field: 'effective_date', message: 'Invalid date format. Use YYYY-MM-DD.' })
  }

  if (!expiration_date) {
    errors.push({ field: 'expiration_date', message: 'Expiration date is required' })
  } else if (!DATE_RE.test(expiration_date)) {
    errors.push({ field: 'expiration_date', message: 'Invalid date format. Use YYYY-MM-DD.' })
  }

  if (errors.length === 0 && expiration_date <= effective_date) {
    errors.push({ field: 'expiration_date', message: 'Expiration date must be after effective date' })
  }

  if (errors.length > 0) return { errors }

  return {
    record: {
      vendor_name,
      product,
      effective_date,
      expiration_date,
      contract_number: t(row.contract_number) || null,
      description: t(row.description) || null,
      notes: t(row.notes) || null,
    },
  }
}

export function validateLineItemRow(row) {
  const errors = []

  const vendor_name = t(row.vendor_name)
  const department = t(row.department)
  const category = t(row.category)
  const cost_center_code = t(row.cost_center_code)
  const gl_account_code = t(row.gl_account_code)
  const product_service = t(row.product_service)

  if (!vendor_name) errors.push({ field: 'vendor_name', message: 'Vendor name is required' })
  if (!department) errors.push({ field: 'department', message: 'Department is required' })
  if (!category) errors.push({ field: 'category', message: 'Category is required' })
  if (!cost_center_code) errors.push({ field: 'cost_center_code', message: 'Cost center code is required' })
  if (!gl_account_code) errors.push({ field: 'gl_account_code', message: 'GL account code is required' })
  if (!product_service) errors.push({ field: 'product_service', message: 'Product/service is required' })

  const opex_or_capex = normalizeOpex(row.opex_or_capex)
  if (!opex_or_capex) errors.push({ field: 'opex_or_capex', message: 'Must be "opex" or "capex"' })

  const monthAmounts = {}
  for (const m of MONTHS) {
    const val = parseMonthAmount(row[`${m}_amount`])
    if (val === null) {
      errors.push({ field: `${m}_amount`, message: `${m}_amount must be a number` })
    } else {
      monthAmounts[`${m}_amount`] = val
    }
  }

  if (errors.length > 0) return { errors }

  return { record: { vendor_name, department, category, cost_center_code, gl_account_code, product_service, opex_or_capex, ...monthAmounts } }
}

export function validateInvoiceRow(row) {
  const errors = []

  const vendor_name = t(row.vendor_name)
  const department = t(row.department)
  const category = t(row.category)
  const invoice_date = t(row.invoice_date)

  if (!vendor_name) errors.push({ field: 'vendor_name', message: 'Vendor name is required' })
  if (!department) errors.push({ field: 'department', message: 'Department is required' })
  if (!category) errors.push({ field: 'category', message: 'Category is required' })

  if (!invoice_date) {
    errors.push({ field: 'invoice_date', message: 'Invoice date is required' })
  } else if (!DATE_RE.test(invoice_date)) {
    errors.push({ field: 'invoice_date', message: 'Invalid date format. Use YYYY-MM-DD.' })
  }

  const amountRaw = t(row.amount)
  let amount = null
  if (!amountRaw) {
    errors.push({ field: 'amount', message: 'Amount is required' })
  } else {
    amount = parseFloat(amountRaw)
    if (isNaN(amount)) errors.push({ field: 'amount', message: 'Amount must be a number' })
  }

  const opex_or_capex = normalizeOpex(row.opex_or_capex)
  if (!opex_or_capex) errors.push({ field: 'opex_or_capex', message: 'Must be "opex" or "capex"' })

  if (errors.length > 0) return { errors }

  return {
    record: {
      vendor_name,
      department,
      category,
      amount,
      invoice_date,
      opex_or_capex,
      description: t(row.description) || null,
      internal_invoice_number: t(row.internal_invoice_number) || null,
      vendor_invoice_number: t(row.vendor_invoice_number) || null,
    },
  }
}
