function norm(v) {
  return (v ?? '').toString().toLowerCase().trim()
}

export function contractFingerprint(vendorName, product, effectiveDate) {
  return `${norm(vendorName)}|${norm(product)}|${norm(effectiveDate)}`
}

export function invoiceFingerprint(vendorName, amount, invoiceDate, vendorInvoiceNumber) {
  return `${norm(vendorName)}|${norm(amount)}|${norm(invoiceDate)}|${norm(vendorInvoiceNumber)}`
}

// rows: [{ rowNumber, record }]
// existingFingerprints: Set<string> of fingerprints already in the DB
// fingerprintFn: (record) => string
// Returns array of row numbers that are duplicates (including within-batch dupes)
export function findDuplicateRows(rows, existingFingerprints, fingerprintFn) {
  const seen = new Set(existingFingerprints)
  const duplicateRowNumbers = []

  for (const { rowNumber, record } of rows) {
    const fp = fingerprintFn(record)
    if (seen.has(fp)) {
      duplicateRowNumbers.push(rowNumber)
    } else {
      seen.add(fp)
    }
  }

  return duplicateRowNumbers
}
