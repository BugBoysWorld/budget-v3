/**
 * Generates a monthly amortization schedule for an invoice.
 * Returns one entry per month between startYear/startMonth and endYear/endMonth (inclusive).
 * The total is divided evenly; any remainder cents go on the last entry.
 */
export function generateAmortizationSchedule(totalAmount, startYear, startMonth, endYear, endMonth) {
  const entries = []
  let year = startYear
  let month = startMonth

  while (year < endYear || (year === endYear && month <= endMonth)) {
    entries.push({ year, month, amount: 0 })
    month++
    if (month > 12) {
      month = 1
      year++
    }
  }

  if (entries.length === 0) return []

  const baseAmount = Math.floor((totalAmount / entries.length) * 100) / 100
  const remainder = Math.round((totalAmount - baseAmount * entries.length) * 100) / 100

  entries.forEach((entry, i) => {
    entry.amount = i === entries.length - 1 ? baseAmount + remainder : baseAmount
  })

  return entries
}

/**
 * Sums amortization entries that fall on or before the given reference date.
 * Only months that have already occurred count as actual spend.
 */
export function sumTimeGatedAmortization(entries, referenceYear, referenceMonth) {
  return entries
    .filter(e => e.year < referenceYear || (e.year === referenceYear && e.month <= referenceMonth))
    .reduce((sum, e) => sum + e.amount, 0)
}
