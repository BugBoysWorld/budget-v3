import { describe, it, expect } from 'vitest'
import { generateAmortizationSchedule, sumTimeGatedAmortization } from './amortization'

describe('generateAmortizationSchedule', () => {
  it('generates one entry for a single month', () => {
    const entries = generateAmortizationSchedule(1000, 2025, 1, 2025, 1)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toEqual({ year: 2025, month: 1, amount: 1000 })
  })

  it('divides evenly across 12 months', () => {
    const entries = generateAmortizationSchedule(12000, 2025, 1, 2025, 12)
    expect(entries).toHaveLength(12)
    entries.forEach(e => expect(e.amount).toBe(1000))
  })

  it('spans a year boundary correctly', () => {
    const entries = generateAmortizationSchedule(2400, 2025, 11, 2026, 2)
    expect(entries).toHaveLength(4)
    expect(entries[0]).toMatchObject({ year: 2025, month: 11 })
    expect(entries[1]).toMatchObject({ year: 2025, month: 12 })
    expect(entries[2]).toMatchObject({ year: 2026, month: 1 })
    expect(entries[3]).toMatchObject({ year: 2026, month: 2 })
    const total = entries.reduce((s, e) => s + e.amount, 0)
    expect(Math.round(total * 100) / 100).toBe(2400)
  })

  it('puts remainder on the last entry', () => {
    const entries = generateAmortizationSchedule(100, 2025, 1, 2025, 3)
    expect(entries).toHaveLength(3)
    const total = entries.reduce((s, e) => s + e.amount, 0)
    expect(Math.round(total * 100) / 100).toBe(100)
  })

  it('returns empty array when start is after end', () => {
    const entries = generateAmortizationSchedule(1000, 2025, 6, 2025, 5)
    expect(entries).toHaveLength(0)
  })
})

describe('sumTimeGatedAmortization', () => {
  const entries = [
    { year: 2026, month: 1, amount: 100 },
    { year: 2026, month: 2, amount: 100 },
    { year: 2026, month: 3, amount: 100 },
    { year: 2026, month: 4, amount: 100 },
    { year: 2026, month: 5, amount: 100 },
    { year: 2026, month: 6, amount: 100 },
  ]

  it('includes entries up to and including the reference month', () => {
    expect(sumTimeGatedAmortization(entries, 2026, 5)).toBe(500)
  })

  it('excludes future entries', () => {
    expect(sumTimeGatedAmortization(entries, 2026, 3)).toBe(300)
  })

  it('includes entries from prior years entirely', () => {
    const mixed = [
      { year: 2025, month: 12, amount: 200 },
      ...entries,
    ]
    expect(sumTimeGatedAmortization(mixed, 2026, 2)).toBe(400)
  })

  it('returns 0 when reference is before all entries', () => {
    expect(sumTimeGatedAmortization(entries, 2025, 12)).toBe(0)
  })
})
