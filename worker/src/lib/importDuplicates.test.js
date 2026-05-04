import { describe, it, expect } from 'vitest'
import { contractFingerprint, invoiceFingerprint, findDuplicateRows } from './importDuplicates.js'

describe('contractFingerprint', () => {
  it('produces the same fingerprint for same inputs', () => {
    expect(contractFingerprint('Acme Corp', 'Widget Pro', '2025-01-01'))
      .toBe(contractFingerprint('Acme Corp', 'Widget Pro', '2025-01-01'))
  })

  it('is case-insensitive on vendor name', () => {
    expect(contractFingerprint('acme corp', 'Widget Pro', '2025-01-01'))
      .toBe(contractFingerprint('ACME CORP', 'Widget Pro', '2025-01-01'))
  })

  it('trims whitespace on vendor name', () => {
    expect(contractFingerprint('  Acme Corp  ', 'Widget Pro', '2025-01-01'))
      .toBe(contractFingerprint('Acme Corp', 'Widget Pro', '2025-01-01'))
  })

  it('differs when product differs', () => {
    expect(contractFingerprint('Acme', 'Product A', '2025-01-01'))
      .not.toBe(contractFingerprint('Acme', 'Product B', '2025-01-01'))
  })

  it('differs when effective_date differs', () => {
    expect(contractFingerprint('Acme', 'Product A', '2025-01-01'))
      .not.toBe(contractFingerprint('Acme', 'Product A', '2026-01-01'))
  })
})

describe('invoiceFingerprint', () => {
  it('matches on vendor + amount + date + vendor_invoice_number', () => {
    expect(invoiceFingerprint('Acme', 500, '2025-03-01', 'INV-001'))
      .toBe(invoiceFingerprint('Acme', 500, '2025-03-01', 'INV-001'))
  })

  it('is case-insensitive on vendor name', () => {
    expect(invoiceFingerprint('acme corp', 500, '2025-03-01', 'INV-001'))
      .toBe(invoiceFingerprint('ACME CORP', 500, '2025-03-01', 'INV-001'))
  })

  it('differs when amount differs', () => {
    expect(invoiceFingerprint('Acme', 500, '2025-03-01', 'INV-001'))
      .not.toBe(invoiceFingerprint('Acme', 600, '2025-03-01', 'INV-001'))
  })

  it('treats null and empty string vendor_invoice_number the same', () => {
    expect(invoiceFingerprint('Acme', 500, '2025-03-01', null))
      .toBe(invoiceFingerprint('Acme', 500, '2025-03-01', ''))
  })
})

describe('findDuplicateRows', () => {
  const fpFn = (r) => contractFingerprint(r.vendor_name, r.product, r.effective_date)

  it('returns empty array when no duplicates', () => {
    const rows = [
      { rowNumber: 2, record: { vendor_name: 'Acme', product: 'A', effective_date: '2025-01-01' } },
      { rowNumber: 3, record: { vendor_name: 'Beta', product: 'B', effective_date: '2025-01-01' } },
    ]
    expect(findDuplicateRows(rows, new Set(), fpFn)).toEqual([])
  })

  it('flags rows that match existing fingerprints', () => {
    const existing = new Set([contractFingerprint('Acme', 'Widget', '2025-01-01')])
    const rows = [
      { rowNumber: 2, record: { vendor_name: 'Acme', product: 'Widget', effective_date: '2025-01-01' } },
    ]
    expect(findDuplicateRows(rows, existing, fpFn)).toEqual([2])
  })

  it('flags within-batch duplicates on the second occurrence', () => {
    const rows = [
      { rowNumber: 2, record: { vendor_name: 'Acme', product: 'Widget', effective_date: '2025-01-01' } },
      { rowNumber: 3, record: { vendor_name: 'Acme', product: 'Widget', effective_date: '2025-01-01' } },
    ]
    expect(findDuplicateRows(rows, new Set(), fpFn)).toEqual([3])
  })

  it('matching is case-insensitive on vendor name', () => {
    const existing = new Set([contractFingerprint('acme corp', 'Widget', '2025-01-01')])
    const rows = [
      { rowNumber: 2, record: { vendor_name: 'ACME CORP', product: 'Widget', effective_date: '2025-01-01' } },
    ]
    expect(findDuplicateRows(rows, existing, fpFn)).toEqual([2])
  })

  it('does not flag non-matching rows', () => {
    const existing = new Set([contractFingerprint('Acme', 'Widget', '2025-01-01')])
    const rows = [
      { rowNumber: 2, record: { vendor_name: 'Beta', product: 'Other', effective_date: '2025-01-01' } },
    ]
    expect(findDuplicateRows(rows, existing, fpFn)).toEqual([])
  })
})
