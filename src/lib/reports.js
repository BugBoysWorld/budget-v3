const MONTH_COLS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']

/**
 * Aggregate overall budget vs actual from raw in-memory data.
 * lineItems: [{ jan_amount, feb_amount, ..., dec_amount, department_id }]
 * invoices: [{ amount, invoice_date, line_item_id, is_amortized, department_id }]
 * amorEntries: [{ invoice_id, year, month, amount }]
 */
export function aggregateOverall(lineItems, invoices, amorEntries, budgetYear, currentYear, currentMonth) {
  const budget = lineItems.reduce((s, li) =>
    s + MONTH_COLS.reduce((ms, m) => ms + (li[`${m}_amount`] || 0), 0), 0)

  let budgetedActual = 0
  let unbudgetedActual = 0
  const invoiceMap = new Map(invoices.map(i => [i.id, i]))

  for (const inv of invoices) {
    if (inv.is_amortized) continue
    if (inv.line_item_id) budgetedActual += inv.amount
    else unbudgetedActual += inv.amount
  }

  for (const ae of amorEntries) {
    if (ae.year !== budgetYear || (budgetYear === currentYear && ae.month > currentMonth)) continue
    const inv = invoiceMap.get(ae.invoice_id)
    if (!inv) continue
    if (inv.line_item_id) budgetedActual += ae.amount
    else unbudgetedActual += ae.amount
  }

  return {
    budgeted: { budget, actual: budgetedActual },
    unbudgeted: { actual: unbudgetedActual },
  }
}

/**
 * Aggregate by-month from raw in-memory data.
 * Returns array of 12 month objects: { month, month_name, budget, actual_budgeted, actual_unbudgeted }
 */
export function aggregateByMonth(lineItems, invoices, amorEntries, budgetYear, currentYear, currentMonth) {
  const NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const budget = Array(12).fill(0)
  for (const li of lineItems) {
    MONTH_COLS.forEach((m, i) => { budget[i] += li[`${m}_amount`] || 0 })
  }

  const actualBudgeted = Array(12).fill(0)
  const actualUnbudgeted = Array(12).fill(0)
  const invoiceMap = new Map(invoices.map(i => [i.id, i]))

  for (const inv of invoices) {
    if (inv.is_amortized) continue
    const m = new Date(inv.invoice_date).getUTCMonth()
    if (inv.line_item_id) actualBudgeted[m] += inv.amount
    else actualUnbudgeted[m] += inv.amount
  }

  for (const ae of amorEntries) {
    if (ae.year !== budgetYear || (budgetYear === currentYear && ae.month > currentMonth)) continue
    const inv = invoiceMap.get(ae.invoice_id)
    if (!inv) continue
    if (inv.line_item_id) actualBudgeted[ae.month - 1] += ae.amount
    else actualUnbudgeted[ae.month - 1] += ae.amount
  }

  return Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    month_name: NAMES[i],
    budget: budget[i],
    actual_budgeted: actualBudgeted[i],
    actual_unbudgeted: actualUnbudgeted[i],
  }))
}
