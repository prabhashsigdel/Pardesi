// Agency labels and scoring with no data attached, so pages can use them
// without loading the full agency list. Wording rule: say what an authority did
// or what a news outlet reported, with date and source. Never call an agency a fraud.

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

/** 0-100 for the reality check. Licence status first, then history. */
export function agencyScore(agency: Agency | null): number {
  if (!agency) return 20
  if (!agency.can_recruit) return 5
  return { high: 15, caution: 45, note: 70, none: 90 }[agency.tier]
}
