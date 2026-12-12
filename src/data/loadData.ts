import { parseCsv as parseCsvText } from './csv'
import { agencies, agencyScore, agencyStats, findAgency, statusText, suggestAgencies, type Agency } from './agencies'
import {
  LATEST_YEAR,
  deathRate,
  isoFromName,
  latestApprovals,
  latestReturnees,
  mapName,
  national,
  places,
  scoreFromDeathRate,
  series,
} from './pipelineData'

import deathsCsv from './worker_deaths/deaths_by_cause_destination_2021_22.csv?raw'
import remittanceCsv from './remittance/remittance_costs_nepal_corridors.csv?raw'
import wagesCsv from './wages_by_country_clean.csv?raw'

import costOfLivingData from './cost_of_living_index_2026.json'

export interface DestinationSafety {
  name: string
  score: number
  safe: boolean
  flag: string
  deathsPer1000: number | null
  lowConfidence: boolean
  conflictNote: string | null
}

export interface DeathRecord {
  fiscal_year: string
  destination_country: string
  cause_of_death: string
  deaths: number
}


export interface RemittanceRecord {
  sending_country: string
  sending_country_code: string
  period: string
  year: number
  quarter: string
  avg_cost_pct: number
}

type Row = Record<string, unknown>

function parseNum(v: unknown): number {
  const n = typeof v === 'string' ? parseInt(v.replace(/,/g, ''), 10) : Number(v)
  return isNaN(n) ? 0 : n
}

function parseCsv<T extends Row>(text: string): T[] {
  return parseCsvText(text) as unknown as T[]
}

export { findAgency, suggestAgencies }
export type AgencyEntry = Agency

export function getAgencies(): Agency[] {
  return agencies
}

export function getAgencyStats(): { total: number; notRecruiting: number } {
  const stats = agencyStats()
  return { total: stats.total, notRecruiting: stats.notRecruiting }
}

// Conflict zone overrides from what.py
const CONFLICT_ZONE_OVERRIDES: Record<string, { score: number; note: string }> = {
  'iran': { score: 10, note: 'Active conflict zone — MoFA travel advisory in effect' },
  'iraq': { score: 15, note: 'Active conflict zone — MoFA travel advisory in effect' },
  'syria': { score: 5, note: 'Active war zone — do not travel' },
  'afghanistan': { score: 5, note: 'Active conflict zone — MoFA travel advisory in effect' },
  'libya': { score: 8, note: 'Active conflict zone — MoFA travel advisory in effect' },
  'yemen': { score: 5, note: 'Active war zone — do not travel' },
}

export function getDeathsByCountry(country: string): { cause: string; count: number }[] {
  const causeMap: Record<string, number> = {}
  for (const d of deaths) {
    if (d.destination_country.toLowerCase() === country.toLowerCase()) {
      causeMap[d.cause_of_death] = (causeMap[d.cause_of_death] || 0) + d.deaths
    }
  }
  return Object.entries(causeMap)
    .sort((a, b) => b[1] - a[1])
    .map(([cause, count]) => ({ cause, count }))
}

// ── Data Analysis Functions ──

export interface RemittanceCost {
  sendingCountry: string
  code: string
  avgCostPct: number
  dataPoints: number
}

export function getRemittanceCosts(): RemittanceCost[] {
  const records = parseCsv<Record<string, unknown>>(remittanceCsv || '')
  const map = new Map<string, { sum: number; count: number; country: string }>()
  for (const r of records) {
    const country = String(r.sending_country || '').trim()
    const code = String(r.sending_country_code || '').trim()
    const cost = parseFloat(String(r.avg_cost_pct || 0))
    if (isNaN(cost)) continue
    const key = code || country
    const existing = map.get(key) || { sum: 0, count: 0, country }
    existing.sum += cost
    existing.count++
    if (!existing.country) existing.country = country
    map.set(key, existing)
  }
  const results: RemittanceCost[] = []
  for (const [code, d] of map) {
    results.push({ sendingCountry: d.country, code, avgCostPct: Math.round((d.sum / d.count) * 100) / 100, dataPoints: d.count })
  }
  results.sort((a, b) => a.avgCostPct - b.avgCostPct)
  return results
}

export interface DeathRate {
  country: string
  deaths: number
  approvals: number
  ratePer1000: number
}

/** Reported deaths per 1,000 workers sent, for destinations with enough data. */
export function getDeathRatePer1000(): DeathRate[] {
  const results: DeathRate[] = []
  for (const iso3 of Object.keys(series)) {
    const rate = deathRate(iso3)
    if (!rate || rate.deaths === 0) continue
    results.push({ country: mapName(iso3), deaths: rate.deaths, approvals: rate.workers, ratePer1000: rate.per1000 })
  }
  return results.sort((a, b) => b.ratePer1000 - a.ratePer1000)
}

export interface CauseTotal {
  cause: string
  deaths: number
}

/** National reported deaths by cause in the latest fiscal year (all countries). */
export function getAggregatedDeathsByCause(): CauseTotal[] {
  const latest = national.deaths[national.deaths.length - 1]
  return Object.entries(latest.by_cause)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([cause, deaths]) => ({ cause, deaths }))
}

export interface AnnualDeath {
  year: string
  total: number
}

/** National reported deaths per fiscal year, 2008/09 onward. */
export function getAnnualDeathTrends(): AnnualDeath[] {
  return national.deaths.map(d => ({ year: d.fiscal_year, total: d.total }))
}

/** New approvals in the last two fiscal years for the 15 biggest destinations. */
export function getApprovalComparison(): { country: string; year2023: number; year2024: number }[] {
  const previous = national.approvals[national.approvals.length - 2].fiscal_year
  return Object.entries(series)
    .map(([iso3, s]) => ({
      country: mapName(iso3),
      year2023: s.approvals.find(a => a.fiscal_year === previous)?.new_total ?? 0,
      year2024: s.approvals.find(a => a.fiscal_year === LATEST_YEAR)?.new_total ?? 0,
    }))
    .sort((a, b) => (b.year2024 + b.year2023) - (a.year2024 + a.year2023))
    .slice(0, 15)
}

/** Country-wide totals for headline stats: latest new approvals and reported deaths. */
export function getNationalStats(): { year: string; newApprovals: number; deaths: number } {
  const approvals = national.approvals[national.approvals.length - 1]
  const deathsLatest = national.deaths[national.deaths.length - 1]
  return { year: approvals.fiscal_year, newApprovals: approvals.new_approvals, deaths: deathsLatest.total }
}

let deaths: DeathRecord[] = []

// ── Wages from CSV ──

let wagesByCountry: Record<string, { minWageUsd: number | null; avgSalaryUsd: number | null }> = {}

function loadWages() {
  const rows = parseCsv<Record<string, unknown>>(wagesCsv || '')
  for (const r of rows) {
    const country = String(r.country || '').trim()
    if (!country || country === 'country') continue
    const minUsd = parseFloat(String(r.min_wage_usd_per_month || ''))
    const avgUsd = parseFloat(String(r.avg_salary_usd_per_month || ''))
    wagesByCountry[country.toLowerCase()] = {
      minWageUsd: isNaN(minUsd) ? null : minUsd,
      avgSalaryUsd: isNaN(avgUsd) ? null : avgUsd,
    }
  }
}

loadWages()

const countryAliases: Record<string, string> = {
  'uae': 'united arab emirates',
  'usa': 'united states',
  'uk': 'united kingdom',
}

export function getCountryAvgSalary(countryName: string): number | null {
  const raw = countryName.toLowerCase().trim()
  const key = countryAliases[raw] || raw
  const entry = wagesByCountry[key]
  if (!entry || entry.avgSalaryUsd === null) return null
  // Convert USD to NPR (1 USD ≈ 130 NPR)
  return Math.round(entry.avgSalaryUsd * 130)
}


// Deaths by cause per destination (2021/22 only) still come from the hackathon CSV,
// used by the per-country cause chart. The pipeline does not extract this table yet.
function initRemaining() {
  deaths = parseCsv<Row>(deathsCsv).map(r => ({
    fiscal_year: r.fiscal_year as string || '',
    destination_country: r.destination_country as string || '',
    cause_of_death: r.cause_of_death as string || '',
    deaths: parseNum(r.deaths),
  }))
}

initRemaining()

const MAP_KINDS = new Set(['country', 'territory'])

function isMappable(iso3: string): boolean {
  return MAP_KINDS.has(places.find(p => p.iso3 === iso3)?.kind ?? '')
}

/**
 * Destination safety from reported deaths per 1,000 workers sent.
 * Conflict zones are overridden with a low score. Destinations with too few
 * workers to judge are left out instead of being given a made-up score.
 */
export function getAllDestinations(): DestinationSafety[] {
  const results: DestinationSafety[] = []
  for (const iso3 of Object.keys(series)) {
    if (!isMappable(iso3)) continue
    const name = mapName(iso3)
    const conflict = CONFLICT_ZONE_OVERRIDES[name.toLowerCase()] ?? CONFLICT_ZONE_OVERRIDES[series[iso3].name.toLowerCase()]
    const rate = deathRate(iso3)
    if (!conflict && !rate) continue
    const score = conflict ? conflict.score : scoreFromDeathRate(rate!)
    results.push({
      name,
      score,
      safe: score >= 55,
      flag: iso3,
      deathsPer1000: rate?.per1000 ?? null,
      lowConfidence: rate?.lowConfidence ?? true,
      conflictNote: conflict?.note ?? null,
    })
  }
  return results.sort((a, b) => b.score - a.score)
}

export interface CountryMetric {
  name: string
  code: string
  deaths: number
  approvals: number
  returnees: number
  score: number
  lat: number
  lng: number
  costOfLivingIndex: number | null
  costOfLivingPlusRent: number | null
}

/**
 * One entry per destination for the map and dashboards, latest fiscal year.
 * deaths: reported deaths in the latest year (published for the top 10 countries only).
 * approvals: new approvals (renewals excluded). score: 0 when there is not enough data.
 */
export function getCountryMetrics(): CountryMetric[] {
  const scores = new Map(getAllDestinations().map(d => [d.flag, d.score]))
  const costOfLiving = new Map(costOfLivingData.map(c => [c.country.toLowerCase().trim(), c]))
  const results: CountryMetric[] = []
  for (const [iso3, s] of Object.entries(series)) {
    if (!isMappable(iso3)) continue
    const name = mapName(iso3)
    const col = costOfLiving.get(s.name.toLowerCase()) ?? costOfLiving.get(name.toLowerCase()) ?? null
    results.push({
      name,
      code: iso3,
      deaths: s.deaths.find(d => d.fiscal_year === LATEST_YEAR)?.deaths ?? 0,
      approvals: latestApprovals(iso3)?.new_total ?? 0,
      returnees: latestReturnees(iso3)?.total ?? 0,
      score: scores.get(iso3) ?? 0,
      lat: 0,
      lng: 0,
      costOfLivingIndex: col?.cost_of_living_index ?? null,
      costOfLivingPlusRent: col?.cost_of_living_plus_rent_index ?? null,
    })
  }
  return results
}

/** Find a destination by any spelling the user might pick (UAE, United Arab Emirates...). */
export function findDestination(name: string): DestinationSafety | undefined {
  const iso3 = isoFromName(name)
  const all = getAllDestinations()
  return all.find(d => d.flag === iso3) ?? all.find(d => d.name.toLowerCase() === name.toLowerCase().trim())
}

// ── Combined Reality Check (ported from what.py) ──

export interface RealityCheckResult {
  overallScore: number
  verdict: 'safe' | 'warn' | 'risk' | 'critical'
  verdictLabel: string
  reasons: string[]
  agencyScore: number
  destScore: number
  wageScore: number
}

export function realityCheck(
  agencyName: string | null,
  destination: string,
  promisedWage: number,
  iloWage: number
): RealityCheckResult {
  const reasons: string[] = []

  // ── Agency Score (0-100): licence status first, then dated history ──
  let agencyScoreValue = 50
  if (!agencyName) {
    reasons.push('Agency check was skipped — cannot verify')
  } else {
    const entry = findAgency(agencyName)
    agencyScoreValue = agencyScore(entry)
    if (!entry) {
      reasons.push("Agency not found in DoFE's register. Only licensed agencies may send workers abroad")
    } else {
      reasons.push(`${entry.name}: ${statusText(entry, 'en')}`)
      const official = entry.events.filter(e => e.match !== 'possible')
      if (official.length) {
        reasons.push(`${official.length} dated record(s) of official action or news reports. See the agency details`)
      }
    }
  }

  // ── Destination Score (0-100) ──
  let destScore = 50
  const destLower = destination.toLowerCase().trim()

  const conflictOverride = CONFLICT_ZONE_OVERRIDES[destLower]
  if (conflictOverride) {
    destScore = conflictOverride.score
    reasons.push(conflictOverride.note)
  } else {
    const match = findDestination(destination)
    if (match && match.deathsPer1000 !== null) {
      destScore = match.score
      const rateText = `${match.deathsPer1000} reported deaths per 1,000 Nepali workers sent`
      const caution = match.lowConfidence ? ' (based on few cases, treat as rough)' : ''
      reasons.push(`Destination safety score: ${match.score}/100: ${rateText}${caution}`)
    } else {
      destScore = 30
      reasons.push('Not enough official data on this destination. Verify through DoFE before going')
    }
  }

  // ── Wage Score (0-100) ──
  let wageScore = 50
  if (promisedWage > 0 && iloWage > 0) {
    const gap = Math.round(((promisedWage - iloWage) / iloWage) * 100)
    if (gap > 40) {
      wageScore = 10
      reasons.push(`Wage ${gap}% above market — classic fraud signal, unrealistically high`)
    } else if (gap > 0) {
      wageScore = 70
      reasons.push(`Wage ${gap}% above ILO median`)
    } else if (gap > -15) {
      wageScore = 90
      reasons.push(`Wage within normal range of ILO median`)
    } else if (gap > -30) {
      wageScore = 40
      reasons.push(`Wage ${Math.abs(gap)}% below ILO median — may be underpaid`)
    } else {
      wageScore = 10
      reasons.push(`Wage ${Math.abs(gap)}% below ILO median — exploitative`)
    }
  } else {
    wageScore = 50
    reasons.push('No wage benchmark available for comparison')
  }

  // ── Overall Score (weighted) ──
  const overallScore = Math.round(
    agencyScoreValue * 0.30 +
    destScore   * 0.35 +
    wageScore   * 0.35
  )

  let verdict: RealityCheckResult['verdict']
  let verdictLabel: string
  if (overallScore >= 70) {
    verdict = 'safe'
    verdictLabel = 'SAFE TO PROCEED'
  } else if (overallScore >= 45) {
    verdict = 'warn'
    verdictLabel = 'PROCEED WITH CAUTION'
  } else if (overallScore >= 25) {
    verdict = 'risk'
    verdictLabel = 'HIGH RISK — VERIFY EVERYTHING'
  } else {
    verdict = 'critical'
    verdictLabel = 'CRITICAL — DO NOT PROCEED'
  }

  return { overallScore, verdict, verdictLabel, reasons, agencyScore: agencyScoreValue, destScore, wageScore }
}
