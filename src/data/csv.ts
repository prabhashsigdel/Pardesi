// Minimal CSV parser for the small data files bundled with the app.
// Handles quoted fields, escaped quotes ("") and commas or newlines inside quotes.
// Replaces the xlsx package, which had unpatched security advisories.

export type CsvRow = Record<string, string>

function splitRecords(text: string): string[][] {
  const records: string[][] = []
  let field = ''
  let record: string[] = []
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      record.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      record.push(field)
      records.push(record)
      record = []
      field = ''
    } else {
      field += ch
    }
  }
  if (field !== '' || record.length > 0) {
    record.push(field)
    records.push(record)
  }
  return records.filter(r => r.some(cell => cell.trim() !== ''))
}

/** Parse CSV text with a header row into objects keyed by column name. */
export function parseCsv(text: string): CsvRow[] {
  const [header, ...rows] = splitRecords(text.replace(/^﻿/, ''))
  if (!header) return []
  const keys = header.map(h => h.trim())
  return rows.map(cells => Object.fromEntries(keys.map((k, i) => [k, (cells[i] ?? '').trim()])))
}
