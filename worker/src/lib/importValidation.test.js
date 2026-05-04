import { describe, it, expect } from 'vitest'
import { validateContractRow, validateLineItemRow, validateInvoiceRow } from './importValidation.js'

// ─── validateContractRow ──────────────────────────────────────────────────────

describe('validateContractRow', () => {
  const valid = {
    vendor_name: 'Acme Corp',
    product: 'Widget Pro',
    effective_date: '2025-01-01',
    expiration_date: '2026-01-01',
    contract_number: 'CN-001',
    description: 'A contract',
    notes: 'Some notes',
  }

  it('returns a record for a valid row', () => {
    const result = validateContractRow(valid)
    expect(result.errors).toBeUndefined()
    expect(result.record.vendor_name).toBe('Acme Corp')
    expect(result.record.product).toBe('Widget Pro')
  })

  it('trims whitespace from all string fields', () => {
    const result = validateContractRow({ ...valid, vendor_name: '  Acme Corp  ', product: ' Widget Pro ' })
    expect(result.record.vendor_name).toBe('Acme Corp')
    expect(result.record.product).toBe('Widget Pro')
  })

  it('errors on missing vendor_name', () => {
    const result = validateContractRow({ ...valid, vendor_name: '' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'vendor_name' }))
  })

  it('errors on missing product', () => {
    const result = validateContractRow({ ...valid, product: '' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'product' }))
  })

  it('errors on missing effective_date', () => {
    const result = validateContractRow({ ...valid, effective_date: '' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'effective_date' }))
  })

  it('errors on missing expiration_date', () => {
    const result = validateContractRow({ ...valid, expiration_date: '' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'expiration_date' }))
  })

  it('errors on invalid effective_date format', () => {
    const result = validateContractRow({ ...valid, effective_date: '01/01/2025' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'effective_date', message: expect.stringContaining('YYYY-MM-DD') }))
  })

  it('errors on invalid expiration_date format', () => {
    const result = validateContractRow({ ...valid, expiration_date: '2026/01/01' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'expiration_date', message: expect.stringContaining('YYYY-MM-DD') }))
  })

  it('errors when expiration_date is before effective_date', () => {
    const result = validateContractRow({ ...valid, effective_date: '2026-01-01', expiration_date: '2025-01-01' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'expiration_date' }))
  })

  it('errors when expiration_date equals effective_date', () => {
    const result = validateContractRow({ ...valid, effective_date: '2025-01-01', expiration_date: '2025-01-01' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'expiration_date' }))
  })

  it('nulls optional fields when blank', () => {
    const result = validateContractRow({ ...valid, contract_number: '', description: '', notes: '' })
    expect(result.record.contract_number).toBeNull()
    expect(result.record.description).toBeNull()
    expect(result.record.notes).toBeNull()
  })

  it('collects multiple errors at once', () => {
    const result = validateContractRow({ vendor_name: '', product: '', effective_date: '', expiration_date: '' })
    expect(result.errors.length).toBeGreaterThanOrEqual(4)
  })
})

// ─── validateLineItemRow ──────────────────────────────────────────────────────

describe('validateLineItemRow', () => {
  const valid = {
    vendor_name: 'Acme Corp',
    department: 'Engineering',
    category: 'Software',
    cost_center_code: '1001',
    gl_account_code: '7100',
    product_service: 'SaaS License',
    opex_or_capex: 'opex',
    jan_amount: '1000', feb_amount: '1000', mar_amount: '', apr_amount: '',
    may_amount: '', jun_amount: '', jul_amount: '', aug_amount: '',
    sep_amount: '', oct_amount: '', nov_amount: '', dec_amount: '',
  }

  it('returns a record for a valid row', () => {
    const result = validateLineItemRow(valid)
    expect(result.errors).toBeUndefined()
    expect(result.record.product_service).toBe('SaaS License')
  })

  it('defaults blank monthly amounts to 0', () => {
    const result = validateLineItemRow(valid)
    expect(result.record.mar_amount).toBe(0)
    expect(result.record.jan_amount).toBe(1000)
  })

  it('accepts OPEX case-insensitively', () => {
    expect(validateLineItemRow({ ...valid, opex_or_capex: 'OPEX' }).record?.opex_or_capex).toBe('opex')
    expect(validateLineItemRow({ ...valid, opex_or_capex: 'Capex' }).record?.opex_or_capex).toBe('capex')
    expect(validateLineItemRow({ ...valid, opex_or_capex: ' OPEX ' }).record?.opex_or_capex).toBe('opex')
  })

  it('errors on invalid opex_or_capex value', () => {
    const result = validateLineItemRow({ ...valid, opex_or_capex: 'other' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'opex_or_capex' }))
  })

  it('errors on non-numeric monthly amount', () => {
    const result = validateLineItemRow({ ...valid, jan_amount: 'abc' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'jan_amount' }))
  })

  it('errors on missing required fields', () => {
    const result = validateLineItemRow({ ...valid, vendor_name: '', department: '', category: '' })
    expect(result.errors.length).toBeGreaterThanOrEqual(3)
  })

  it('trims whitespace from string fields', () => {
    const result = validateLineItemRow({ ...valid, vendor_name: '  Acme Corp  ', cost_center_code: ' 1001 ' })
    expect(result.record.vendor_name).toBe('Acme Corp')
    expect(result.record.cost_center_code).toBe('1001')
  })
})

// ─── validateInvoiceRow ───────────────────────────────────────────────────────

describe('validateInvoiceRow', () => {
  const valid = {
    vendor_name: 'Acme Corp',
    department: 'Engineering',
    category: 'Software',
    amount: '500.00',
    invoice_date: '2025-03-15',
    opex_or_capex: 'opex',
    description: 'March invoice',
    internal_invoice_number: 'INT-001',
    vendor_invoice_number: 'VND-001',
  }

  it('returns a record for a valid row', () => {
    const result = validateInvoiceRow(valid)
    expect(result.errors).toBeUndefined()
    expect(result.record.amount).toBe(500)
    expect(result.record.vendor_name).toBe('Acme Corp')
  })

  it('errors on missing amount', () => {
    const result = validateInvoiceRow({ ...valid, amount: '' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'amount' }))
  })

  it('errors on non-numeric amount', () => {
    const result = validateInvoiceRow({ ...valid, amount: 'abc' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'amount' }))
  })

  it('errors on invalid invoice_date format', () => {
    const result = validateInvoiceRow({ ...valid, invoice_date: '03/15/2025' })
    expect(result.errors).toContainEqual(expect.objectContaining({ field: 'invoice_date', message: expect.stringContaining('YYYY-MM-DD') }))
  })

  it('accepts opex/capex case-insensitively with whitespace', () => {
    expect(validateInvoiceRow({ ...valid, opex_or_capex: 'CAPEX' }).record?.opex_or_capex).toBe('capex')
    expect(validateInvoiceRow({ ...valid, opex_or_capex: ' Opex ' }).record?.opex_or_capex).toBe('opex')
  })

  it('nulls optional fields when blank', () => {
    const result = validateInvoiceRow({ ...valid, description: '', internal_invoice_number: '', vendor_invoice_number: '' })
    expect(result.record.description).toBeNull()
    expect(result.record.internal_invoice_number).toBeNull()
    expect(result.record.vendor_invoice_number).toBeNull()
  })

  it('errors on missing vendor_name, department, category', () => {
    const result = validateInvoiceRow({ ...valid, vendor_name: '', department: '', category: '' })
    expect(result.errors.length).toBeGreaterThanOrEqual(3)
  })

  it('trims whitespace from all string fields', () => {
    const result = validateInvoiceRow({ ...valid, vendor_name: '  Acme Corp  ', department: ' Engineering ' })
    expect(result.record.vendor_name).toBe('Acme Corp')
    expect(result.record.department).toBe('Engineering')
  })
})
