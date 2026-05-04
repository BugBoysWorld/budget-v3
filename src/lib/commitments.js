/**
 * Pivots flat commitment rows [{department_id, department_name, month, total}]
 * into [{department_id, department_name, months: {1..12: amount}, total}].
 * Departments with no entry for a given month get 0.
 */
export function pivotCommitments(rows) {
  const depts = new Map()

  for (const row of rows) {
    if (!depts.has(row.department_id)) {
      depts.set(row.department_id, {
        department_id: row.department_id,
        department_name: row.department_name,
        months: {},
        total: 0,
      })
    }
    const dept = depts.get(row.department_id)
    dept.months[row.month] = (dept.months[row.month] || 0) + row.total
    dept.total += row.total
  }

  return Array.from(depts.values())
}

/** Sum of all commitment amounts across all departments and months. */
export function totalCommitments(rows) {
  return rows.reduce((sum, r) => sum + r.total, 0)
}
