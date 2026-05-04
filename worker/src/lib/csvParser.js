export function parseCsv(text) {
  const normalized = text.replace(/^﻿/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = normalized.split('\n').filter(l => l.trim())
  if (lines.length < 1) return []

  const headers = parseFields(lines[0]).map(h => h.trim())
  const rows = []

  for (let i = 1; i < lines.length; i++) {
    const values = parseFields(lines[i])
    const row = {}
    headers.forEach((h, idx) => { row[h] = values[idx] ?? '' })
    rows.push(row)
  }

  return rows
}

function parseFields(line) {
  const fields = []
  let i = 0

  while (i <= line.length) {
    if (i === line.length) {
      fields.push('')
      break
    }

    if (line[i] === '"') {
      let field = ''
      i++
      while (i < line.length) {
        if (line[i] === '"') {
          if (i + 1 < line.length && line[i + 1] === '"') { field += '"'; i += 2 }
          else { i++; break }
        } else { field += line[i++] }
      }
      fields.push(field)
      if (i < line.length && line[i] === ',') i++
      else break
    } else {
      let end = i
      while (end < line.length && line[end] !== ',') end++
      fields.push(line.slice(i, end))
      i = end
      if (i < line.length) i++
      else break
    }
  }

  return fields
}
