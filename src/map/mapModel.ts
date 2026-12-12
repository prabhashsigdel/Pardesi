import { geoEquirectangular, geoPath } from 'd3-geo'
import type { CountryMetric } from '../data/loadData'

export const VB_W = 1000
export const VB_H = 500
export const NEPAL: [number, number] = [84.124, 28.3949]

export const projection = geoEquirectangular().fitSize([VB_W, VB_H], { type: 'Sphere' })
export const pathGen = geoPath(projection)

export function projectPoint(lon: number, lat: number): [number, number] {
  const p = projection([lon, lat])
  return p ? [p[0], p[1]] : [0, 0]
}

// ── Safety tiers (destination score 0–100, 0 = not enough data) ──
export type Tier = 'safe' | 'caution' | 'danger' | 'none'

const SAFE_MIN = 65
const CAUTION_MIN = 40

export function tierFor(score: number): Tier {
  if (!score) return 'none'
  if (score >= SAFE_MIN) return 'safe'
  if (score >= CAUTION_MIN) return 'caution'
  return 'danger'
}

export const TIER_LABEL: Record<Tier, { en: string; ne: string }> = {
  safe: { en: 'Safer', ne: 'बढी सुरक्षित' },
  caution: { en: 'Caution', ne: 'सावधानी' },
  danger: { en: 'High risk', ne: 'उच्च जोखिम' },
  none: { en: 'Not enough data', ne: 'पर्याप्त डेटा छैन' },
}

// ── Metrics the map can colour by ──
export type MetricKey = 'safety' | 'deaths' | 'approvals' | 'returnees' | 'costOfLivingIndex'

export const METRICS: { key: MetricKey; en: string; ne: string; color: string }[] = [
  { key: 'safety', en: 'Safety', ne: 'सुरक्षा', color: '' },
  { key: 'approvals', en: 'Workers sent', ne: 'पठाइएका कामदार', color: '#3B82C4' },
  { key: 'deaths', en: 'Reported deaths', ne: 'रिपोर्ट गरिएका मृत्यु', color: '#D9534F' },
  { key: 'returnees', en: 'Returnees', ne: 'फर्किएका', color: '#C98A2E' },
  { key: 'costOfLivingIndex', en: 'Cost of living', ne: 'जीवनयापन खर्च', color: '#8E5BB5' },
]

export function metricValue(c: CountryMetric, key: Exclude<MetricKey, 'safety'>): number {
  const v = c[key]
  return typeof v === 'number' ? v : 0
}

export function maxOf(countries: CountryMetric[], key: Exclude<MetricKey, 'safety'>): number {
  return Math.max(1, ...countries.map(c => metricValue(c, key)))
}

export interface CountryShape {
  id: string
  d: string
  name: string
  centroid: [number, number]
}

const NO_PERMIT_NEEDED = new Set(['IND'])

/** "Sent" and "Deaths" text for a country, never showing a missing figure as 0. */
export function countryFacts(c: CountryMetric, ne: boolean) {
  const dash = ne ? 'डेटा छैन' : 'No data'
  const sent = !c.hasPermitRecords ? dash : c.approvals.toLocaleString()
  const deaths = c.lastDeaths ? `${c.lastDeaths.n.toLocaleString()} (${c.lastDeaths.year})` : dash
  let note: string | null = null
  if (NO_PERMIT_NEEDED.has(c.code)) {
    note = ne
      ? 'भारतमा काम गर्न श्रम स्वीकृति चाहिँदैन (खुला सिमाना), त्यसैले DoFE ले संख्या राख्दैन।'
      : 'No labour permit is needed to work in India (open border), so DoFE keeps no count.'
  } else if (!c.hasPermitRecords) {
    note = ne ? 'DoFE ले यहाँको श्रम स्वीकृति रेकर्ड गरेको छैन।' : 'DoFE has no labour permits on record for this country.'
  }
  return { sent, deaths, note }
}
