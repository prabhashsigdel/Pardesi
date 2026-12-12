// Recruitment agencies: DoFE register status plus dated official actions and news reports.
// Built by pipeline/clean/agencies.py. Wording rule: say what an authority did or what
// a news outlet reported, with date and source. Never call an agency a fraud.

import agenciesJson from './pipeline/agencies.json'
import type { Agency, AgencyEvent, AgencySource } from './agencyLabels'

export * from './agencyLabels'

interface AgencyData {
  register_date: string
  register_url: string
  recent_years: number
  sources: Record<string, AgencySource>
  agencies: Agency[]
}

const data = agenciesJson as unknown as AgencyData

export const agencies: Agency[] = data.agencies
export const REGISTER_DATE = data.register_date
export const REGISTER_URL = data.register_url

export function sourceOf(event: AgencyEvent): AgencySource {
  return data.sources[event.source_id]
}

/** Short source label for a link: outlet and date, never the outlet's headline. */
export function sourceLabel(event: AgencyEvent): string {
  const s = sourceOf(event)
  return `${s.outlet}, ${s.date}`
}

// ── Search ──

function normalize(s: string): string {
  return s.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\b(pvt|private|ltd|limited|p)\b/g, ' ').replace(/[^a-z0-9]/g, '')
}

function levenshtein(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}

function similarity(query: string, name: string): number {
  const q = normalize(query)
  const n = normalize(name)
  if (!q || !n) return 0
  if (q === n) return 1
  if (n.startsWith(q)) return 0.95
  if (n.includes(q)) return 0.9
  return 1 - levenshtein(q, n) / Math.max(q.length, n.length)
}

const keyed = agencies.map(a => ({ agency: a, serial: (a.permit_no.match(/^\s*(\d+)/) || [])[1] }))

/** Licence number ("1241/074/75" or "1241") or name. */
export function findAgency(query: string): Agency | null {
  const q = query.trim()
  if (q.length < 2) return null
  const serial = (q.match(/^(\d+)(\s*[/|].*)?$/) || [])[1]
  if (serial) return keyed.find(k => k.serial === serial)?.agency ?? null
  let best: Agency | null = null
  let bestScore = 0
  for (const a of agencies) {
    const score = similarity(q, a.name)
    if (score > bestScore) {
      bestScore = score
      best = a
    }
  }
  return bestScore >= 0.85 ? best : null
}

export function suggestAgencies(query: string, limit = 20): Agency[] {
  const q = query.trim()
  if (q.length < 2) return []
  return agencies
    .map(a => ({ a, score: similarity(q, a.name) }))
    .filter(x => x.score >= 0.5)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map(x => x.a)
}

export function agencyStats() {
  const registered = agencies.filter(a => a.in_register)
  return {
    total: registered.length,
    canRecruit: registered.filter(a => a.can_recruit).length,
    notRecruiting: registered.filter(a => !a.can_recruit).length,
    withOfficialAction: agencies.filter(a => a.events.some(e => sourceOf(e).kind !== 'news')).length,
  }
}

