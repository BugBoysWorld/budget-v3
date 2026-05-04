import { describe, it, expect } from 'vitest'
import { pivotCommitments, totalCommitments } from './commitments'

const DEPT_A = { department_id: 'dept-a', department_name: 'Engineering' }
const DEPT_B = { department_id: 'dept-b', department_name: 'Marketing' }

describe('pivotCommitments', () => {
  it('returns empty array for no rows', () => {
    expect(pivotCommitments([])).toEqual([])
  })

  it('groups months under correct department', () => {
    const rows = [
      { ...DEPT_A, month: 1, total: 1000 },
      { ...DEPT_A, month: 2, total: 1000 },
      { ...DEPT_B, month: 1, total: 500 },
    ]
    const result = pivotCommitments(rows)
    expect(result).toHaveLength(2)

    const a = result.find(r => r.department_id === 'dept-a')
    expect(a.months[1]).toBe(1000)
    expect(a.months[2]).toBe(1000)
    expect(a.months[3]).toBeUndefined()
    expect(a.total).toBe(2000)

    const b = result.find(r => r.department_id === 'dept-b')
    expect(b.months[1]).toBe(500)
    expect(b.total).toBe(500)
  })

  it('excludes months not present in source rows (no zero-fill)', () => {
    const rows = [{ ...DEPT_A, month: 6, total: 200 }]
    const result = pivotCommitments(rows)
    expect(Object.keys(result[0].months)).toEqual(['6'])
  })

  it('accumulates multiple rows for same dept+month', () => {
    const rows = [
      { ...DEPT_A, month: 3, total: 400 },
      { ...DEPT_A, month: 3, total: 600 },
    ]
    const result = pivotCommitments(rows)
    expect(result[0].months[3]).toBe(1000)
    expect(result[0].total).toBe(1000)
  })

  it('handles multi-year spanning entries for multiple depts', () => {
    const rows = [
      { ...DEPT_A, month: 11, total: 333.34 },
      { ...DEPT_A, month: 12, total: 333.33 },
      { ...DEPT_B, month: 1, total: 250 },
      { ...DEPT_B, month: 6, total: 250 },
      { ...DEPT_B, month: 12, total: 250 },
    ]
    const result = pivotCommitments(rows)
    const a = result.find(r => r.department_id === 'dept-a')
    expect(a.total).toBeCloseTo(666.67, 2)
    const b = result.find(r => r.department_id === 'dept-b')
    expect(b.total).toBe(750)
  })
})

describe('totalCommitments', () => {
  it('returns 0 for no rows', () => {
    expect(totalCommitments([])).toBe(0)
  })

  it('sums all row totals', () => {
    const rows = [
      { total: 1000 },
      { total: 500 },
      { total: 250 },
    ]
    expect(totalCommitments(rows)).toBe(1750)
  })
})
