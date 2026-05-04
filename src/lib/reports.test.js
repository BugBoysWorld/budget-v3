import { describe, it, expect } from 'vitest'
import { aggregateOverall, aggregateByMonth } from './reports'

const LINE_ITEMS = [
  { id: 'li-1', department_id: 'dept-a', jan_amount: 1000, feb_amount: 1000, mar_amount: 0, apr_amount: 0, may_amount: 0, jun_amount: 0, jul_amount: 0, aug_amount: 0, sep_amount: 0, oct_amount: 0, nov_amount: 0, dec_amount: 0 },
  { id: 'li-2', department_id: 'dept-a', jan_amount: 500, feb_amount: 500, mar_amount: 500, apr_amount: 0, may_amount: 0, jun_amount: 0, jul_amount: 0, aug_amount: 0, sep_amount: 0, oct_amount: 0, nov_amount: 0, dec_amount: 0 },
]

const INVOICES = [
  { id: 'inv-1', line_item_id: 'li-1', department_id: 'dept-a', amount: 800, invoice_date: '2025-01-15', is_amortized: false },
  { id: 'inv-2', line_item_id: null,   department_id: 'dept-a', amount: 300, invoice_date: '2025-02-10', is_amortized: false },
  { id: 'inv-3', line_item_id: 'li-2', department_id: 'dept-a', amount: 1200, invoice_date: '2025-01-01', is_amortized: true },
]

const AMOR_ENTRIES = [
  { invoice_id: 'inv-3', year: 2025, month: 1, amount: 400 },
  { invoice_id: 'inv-3', year: 2025, month: 2, amount: 400 },
  { invoice_id: 'inv-3', year: 2025, month: 3, amount: 400 },
]

describe('aggregateOverall', () => {
  it('sums budget correctly across all line items and months', () => {
    const result = aggregateOverall(LINE_ITEMS, INVOICES, AMOR_ENTRIES, 2025, 2025, 12)
    // li-1: 2000, li-2: 1500
    expect(result.budgeted.budget).toBe(3500)
  })

  it('includes non-amortized invoices with line_item_id in budgeted actual', () => {
    const result = aggregateOverall(LINE_ITEMS, INVOICES, AMOR_ENTRIES, 2025, 2025, 12)
    // inv-1 (800) + all amor entries for inv-3 (1200) = 2000
    expect(result.budgeted.actual).toBe(2000)
  })

  it('puts unlinked invoices in unbudgeted actual', () => {
    const result = aggregateOverall(LINE_ITEMS, INVOICES, AMOR_ENTRIES, 2025, 2025, 12)
    expect(result.unbudgeted.actual).toBe(300)
  })

  it('time-gates amortization — excludes future months in current year', () => {
    // currentMonth = 1, so only Jan entry should count for inv-3
    const result = aggregateOverall(LINE_ITEMS, INVOICES, AMOR_ENTRIES, 2025, 2025, 1)
    // inv-1 (800) + inv-3 Jan amor (400) = 1200
    expect(result.budgeted.actual).toBe(1200)
  })

  it('includes all months if budgetYear < currentYear', () => {
    // budget year 2024 vs current year 2025 — all 3 amor entries should count
    const entries = AMOR_ENTRIES.map(e => ({ ...e, year: 2024 }))
    const lineItems = LINE_ITEMS
    const invoices = INVOICES.map(i => ({ ...i }))
    const result = aggregateOverall(lineItems, invoices, entries, 2024, 2025, 1)
    // inv-1 (800) + all 3 amor entries (1200) = 2000
    expect(result.budgeted.actual).toBe(2000)
  })

  it('returns zeros for empty inputs', () => {
    const result = aggregateOverall([], [], [], 2025, 2025, 6)
    expect(result.budgeted.budget).toBe(0)
    expect(result.budgeted.actual).toBe(0)
    expect(result.unbudgeted.actual).toBe(0)
  })
})

describe('aggregateByMonth', () => {
  it('returns 12 month objects', () => {
    const result = aggregateByMonth(LINE_ITEMS, INVOICES, AMOR_ENTRIES, 2025, 2025, 12)
    expect(result).toHaveLength(12)
    expect(result[0].month).toBe(1)
    expect(result[11].month).toBe(12)
  })

  it('puts correct budget per month', () => {
    const result = aggregateByMonth(LINE_ITEMS, INVOICES, AMOR_ENTRIES, 2025, 2025, 12)
    // Jan: li-1(1000) + li-2(500) = 1500
    expect(result[0].budget).toBe(1500)
    // Feb: li-1(1000) + li-2(500) = 1500
    expect(result[1].budget).toBe(1500)
    // Mar: li-2(500) = 500
    expect(result[2].budget).toBe(500)
    // Apr onwards: 0
    expect(result[3].budget).toBe(0)
  })

  it('puts non-amortized invoices in correct month', () => {
    const result = aggregateByMonth(LINE_ITEMS, INVOICES, AMOR_ENTRIES, 2025, 2025, 12)
    // inv-1 is Jan, budgeted
    expect(result[0].actual_budgeted).toBe(800 + 400) // inv-1 + amor Jan
    // inv-2 is Feb, unbudgeted
    expect(result[1].actual_unbudgeted).toBe(300)
  })

  it('time-gates amortization by month', () => {
    const result = aggregateByMonth(LINE_ITEMS, INVOICES, AMOR_ENTRIES, 2025, 2025, 2)
    // Mar amor entry should be excluded (month 3 > currentMonth 2)
    expect(result[2].actual_budgeted).toBe(0)
    expect(result[1].actual_budgeted).toBe(400) // Feb amor entry included
  })
})
