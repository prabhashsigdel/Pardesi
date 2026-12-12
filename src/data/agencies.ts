// Recruitment agencies: DoFE register status plus dated official actions and news reports.
// Built by pipeline/clean/agencies.py. Wording rule: say what an authority did or what
// a news outlet reported, with date and source. Never call an agency a fraud.

import agenciesJson from './pipeline/agencies.json'

export type Tier = 'none' | 'note' | 'caution' | 'high'
export type Lang = 'en' | 'ne'

export interface AgencyEvent {
  source_id: string
  date: string
  action: 'licence_cancelled' | 'operator_arrested' | 'fined' | 'warned' | 'complaints_reported'
  tier: Tier
  reason: string
  match: 'licence_number' | 'exact_name' | 'spelling_variant' | 'possible' | 'unmatched'
}

export interface AgencySource {
  date: string
  kind: 'official' | 'reported_official' | 'news'
  authority: string
  outlet: string
  title: string
  url: string
}

export interface Agency {
  permit_no: string
  name: string
  district: string
  address: string
  telephone: string
  website: string
  status: string
  in_register: boolean
  can_recruit: boolean
  tier: Tier
  events: AgencyEvent[]
}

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

// ── Labels ──

const STATUS_TEXT: Record<string, Record<Lang, string>> = {
  Active: {
    en: 'Licensed: active in the DoFE register',
    ne: 'इजाजतप्राप्त: DoFE दर्तामा सक्रिय',
  },
  Blocked: {
    en: 'Licence blocked by DoFE. This agency may not send workers abroad',
    ne: 'DoFE ले इजाजतपत्र रोकेको छ। यो संस्थाले कामदार विदेश पठाउन पाउँदैन',
  },
  Suspended: {
    en: 'Licence suspended by DoFE. This agency may not send workers abroad',
    ne: 'DoFE ले इजाजतपत्र निलम्बन गरेको छ। यो संस्थाले कामदार विदेश पठाउन पाउँदैन',
  },
  'Deactivated By System (Renewal Expired)': {
    en: 'Licence not renewed. This agency may not send workers abroad until it renews',
    ne: 'इजाजतपत्र नवीकरण भएको छैन। नवीकरण नभएसम्म कामदार पठाउन पाउँदैन',
  },
  Inactive: {
    en: 'Licence inactive in the DoFE register. This agency may not send workers abroad',
    ne: 'DoFE दर्तामा इजाजतपत्र निष्क्रिय। यो संस्थाले कामदार विदेश पठाउन पाउँदैन',
  },
  'Not in register': {
    en: "Not in DoFE's current register. Only licensed agencies may send workers abroad",
    ne: 'DoFE को हालको दर्तामा छैन। इजाजतप्राप्त संस्थाले मात्र कामदार पठाउन पाउँछन्',
  },
}

export function statusText(agency: Agency, lang: Lang): string {
  const text = STATUS_TEXT[agency.status]
  if (text) return text[lang]
  return lang === 'ne' ? `DoFE दर्तामा स्थिति: ${agency.status}` : `DoFE register status: ${agency.status}`
}

export const TIER_TEXT: Record<Tier, Record<Lang, string>> = {
  high: { en: 'High risk', ne: 'उच्च जोखिम' },
  caution: { en: 'Caution', ne: 'सावधानी' },
  note: { en: 'Be careful', ne: 'होसियार रहनुहोस्' },
  none: { en: 'No record of action', ne: 'कारबाहीको रेकर्ड छैन' },
}

const ACTION_TEXT_NE: Record<AgencyEvent['action'], string> = {
  licence_cancelled: 'DoFE ले इजाजतपत्र खारेज गर्‍यो',
  operator_arrested: 'सञ्चालक पक्राउ परेको समाचार',
  fined: 'DoFE ले जरिवाना गर्‍यो',
  warned: 'DoFE ले औपचारिक चेतावनी दियो',
  complaints_reported: 'DoFE मा उजुरी परेको भनी समाचारमा नाम आएको',
}

/** One line per event, e.g. "Fined Rs 50,000 ... (DoFE, 2026-07-10, 5 months ago)". */
export function eventText(event: AgencyEvent, lang: Lang): string {
  const what = lang === 'ne' ? ACTION_TEXT_NE[event.action] : event.reason
  const similar = event.match === 'possible'
    ? (lang === 'ne' ? 'मिल्दोजुल्दो नामको संस्था: ' : 'A report names an agency with a similar name: ')
    : ''
  return `${similar}${what}`
}

export function timeAgo(isoDate: string, lang: Lang, today = new Date()): string {
  const years = (today.getTime() - new Date(isoDate).getTime()) / (365.25 * 24 * 3600 * 1000)
  if (years < 1) {
    const months = Math.max(1, Math.round(years * 12))
    return lang === 'ne' ? `${months} महिना अघि` : `${months} month${months === 1 ? '' : 's'} ago`
  }
  const whole = Math.floor(years)
  return lang === 'ne' ? `${whole} वर्ष अघि` : `${whole} year${whole === 1 ? '' : 's'} ago`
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

/** 0-100 for the reality check. Licence status first, then history. */
export function agencyScore(agency: Agency | null): number {
  if (!agency) return 20
  if (!agency.can_recruit) return 5
  return { high: 15, caution: 45, note: 70, none: 90 }[agency.tier]
}
