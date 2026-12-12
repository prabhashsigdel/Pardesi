// Data built by the Python pipeline (pipeline/build.py -> src/data/pipeline/).
// All figures come from official reports; see pipeline/SOURCES.md.

import countriesJson from './pipeline/countries.json'
import seriesJson from './pipeline/country_series.json'
import nationalJson from './pipeline/national.json'
import metadataJson from './pipeline/metadata.json'

export interface ApprovalYear {
  fiscal_year: string
  new_total: number
  new_female: number
  new_male: number
  renewals: number | null
  coverage: 'full' | 'agency_only'
}

export interface DeathYear {
  fiscal_year: string
  deaths: number
  female: number | null
  male: number | null
}

export interface ReturneeYear {
  fiscal_year: string
  total: number
  female: number
  male: number
}

export interface CountrySeries {
  name: string
  approvals: ApprovalYear[]
  deaths: DeathYear[]
  returnees: ReturneeYear[]
}

export interface DeathRate {
  per1000: number
  deaths: number
  workers: number
  years: string[]
  lowConfidence: boolean
}

interface Place { iso3: string; name: string; kind: string }

export const places = countriesJson as Place[]
export const series = seriesJson as unknown as Record<string, CountrySeries>
export const national = nationalJson as {
  approvals: { fiscal_year: string; new_approvals: number; basis: string }[]
  deaths: { fiscal_year: string; total: number; by_cause: Record<string, number> }[]
}
export const metadata = metadataJson as { built: string; sources: string[]; caveats: Record<string, string> }

export const LATEST_YEAR = national.approvals[national.approvals.length - 1].fiscal_year

// Names used by the world-atlas map file, where they differ from our standard names.
const MAP_NAMES: Record<string, string> = {
  USA: 'United States of America',
  COD: 'Dem. Rep. Congo',
  COG: 'Congo',
  BIH: 'Bosnia and Herz.',
  CAF: 'Central African Rep.',
  DOM: 'Dominican Rep.',
  GNQ: 'Eq. Guinea',
  SSD: 'S. Sudan',
  CIV: "Côte d'Ivoire",
  SWZ: 'eSwatini',
  MKD: 'Macedonia',
}

/** Country name as the map file spells it (also used as the display name). */
export function mapName(iso3: string): string {
  return MAP_NAMES[iso3] ?? places.find(p => p.iso3 === iso3)?.name ?? iso3
}

const nameToIso = new Map<string, string>()
for (const p of places) nameToIso.set(p.name.toLowerCase(), p.iso3)
for (const [iso3, name] of Object.entries(MAP_NAMES)) nameToIso.set(name.toLowerCase(), iso3)
for (const [alias, iso3] of [['uae', 'ARE'], ['usa', 'USA'], ['uk', 'GBR'], ['united states', 'USA']]) {
  nameToIso.set(alias, iso3)
}

/** ISO3 code for a country name typed or shown anywhere in the app. */
export function isoFromName(name: string): string | undefined {
  return nameToIso.get(name.toLowerCase().trim())
}

export function latestApprovals(iso3: string): ApprovalYear | undefined {
  return series[iso3]?.approvals.find(a => a.fiscal_year === LATEST_YEAR)
}

export function latestReturnees(iso3: string): ReturneeYear | undefined {
  const r = series[iso3]?.returnees
  return r && r.length ? r[r.length - 1] : undefined
}

// Per-country deaths: full lists 2012/13-2016/17, only the top 10 countries from 2019/20.
const RECENT_YEARS = ['2019/20', '2020/21', '2021/22', '2022/23', '2023/24']
const OLDER_YEARS = ['2012/13', '2013/14', '2014/15', '2015/16', '2016/17']
const MIN_WORKERS = 1000
const LOW_CONFIDENCE_DEATHS = 20

/**
 * Reported deaths per 1,000 workers sent (approvals including renewals).
 * Uses 2019/20-2023/24 when the country is in those years' top-10 tables,
 * otherwise 2012/13-2016/17, when every country with a death was listed.
 * Returns null when too few workers went there to say anything.
 */
export function deathRate(iso3: string): DeathRate | null {
  const s = series[iso3]
  if (!s) return null
  const deathsByYear = new Map(s.deaths.map(d => [d.fiscal_year, d.deaths]))
  const approvalsByYear = new Map(s.approvals.map(a => [a.fiscal_year, a]))
  const recent = RECENT_YEARS.filter(y => deathsByYear.has(y))
  const years = recent.length ? recent : OLDER_YEARS
  const deaths = years.reduce((sum, y) => sum + (deathsByYear.get(y) ?? 0), 0)
  const workers = years.reduce((sum, y) => {
    const a = approvalsByYear.get(y)
    return sum + (a ? a.new_total + (a.renewals ?? 0) : 0)
  }, 0)
  if (workers < MIN_WORKERS) return null
  return {
    per1000: Math.round((deaths / workers) * 1000 * 100) / 100,
    deaths,
    workers,
    years,
    lowConfidence: deaths < LOW_CONFIDENCE_DEATHS,
  }
}

/** 0-100 safety score from the death rate: 0 deaths -> 95, 3 per 1,000 -> 40. */
export function scoreFromDeathRate(rate: DeathRate): number {
  return Math.round(Math.max(20, Math.min(95, 100 - rate.per1000 * 20)))
}
