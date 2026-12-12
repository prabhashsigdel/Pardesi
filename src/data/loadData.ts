import type { WageCheck } from './wages'
import { parseCsv as parseCsvText } from './csv'
import { agencyScore, statusText, type Agency } from './agencyLabels'
import {
  LATEST_YEAR,
  metadata,
  conflictText,
  deathRate,
  isoFromName,
  latestApprovals,
  latestReturnees,
  mapName,
  national,
  places,
  restrictionText,
  safetyCap,
  scoreFromDeathRate,
  series,
} from './pipelineData'

import deathsCsv from './worker_deaths/deaths_by_cause_destination_2021_22.csv?raw'
import remittanceCsv from './remittance/remittance_costs_nepal_corridors.csv?raw'

import costOfLivingData from './cost_of_living_index_2026.json'

export interface DestinationSafety {
  name: string
  score: number
  safe: boolean
  flag: string
  deathsPer1000: number | null
  lowConfidence: boolean
  conflictNote: string | null
  conflictNoteNe: string | null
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

export type AgencyEntry = Agency

/** Agency counts from the DoFE register, precomputed by the pipeline (keeps the full list out of most pages). */
export function getAgencyStats(): { total: number; notRecruiting: number } {
  return { total: metadata.agencies.total, notRecruiting: metadata.agencies.not_recruiting }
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
  /** Average cost of sending $200, latest quarter in the snapshot (World Bank Remittance Prices Worldwide). */
  avgCostPct: number
  period: string
}

/** Latest quarter per corridor. The snapshot ends 2020-Q3; the app shows that date with the numbers. */
export function getRemittanceCosts(): RemittanceCost[] {
  const latest = new Map<string, RemittanceCost>()
  for (const r of parseCsv<Record<string, unknown>>(remittanceCsv || '')) {
    const cost = parseFloat(String(r.avg_cost_pct ?? ''))
    const period = String(r.period || '')
    const code = String(r.sending_country_code || r.sending_country || '').trim()
    if (isNaN(cost) || !code) continue
    const prev = latest.get(code)
    if (!prev || period > prev.period) {
      latest.set(code, { sendingCountry: String(r.sending_country).trim(), code, avgCostPct: Math.round(cost * 100) / 100, period })
    }
  }
  return [...latest.values()].sort((a, b) => a.avgCostPct - b.avgCostPct)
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

const NO_RATE_SCORE = 50 // no death-rate data; conflict or restriction caps decide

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
    const rate = deathRate(iso3)
    const notesEn = [restrictionText(iso3, 'en'), conflictText(iso3, 'en')].filter(Boolean) as string[]
    const notesNe = [restrictionText(iso3, 'ne'), conflictText(iso3, 'ne')].filter(Boolean) as string[]
    if (!rate && notesEn.length === 0) continue
    // No permits on record (e.g. India, open border) and no official ban: conflict data alone
    // would paint the whole country, so it gets "not enough data" instead of a score.
    if (!rate && series[iso3].approvals.length === 0 && !restrictionText(iso3, 'en')) continue
    const base = rate ? scoreFromDeathRate(rate) : NO_RATE_SCORE
    const score = Math.min(base, safetyCap(iso3))
    results.push({
      name,
      score,
      safe: score >= 55,
      flag: iso3,
      deathsPer1000: rate?.per1000 ?? null,
      lowConfidence: rate?.lowConfidence ?? true,
      conflictNote: notesEn.length ? notesEn.join('. ') : null,
      conflictNoteNe: notesNe.length ? notesNe.join('। ') : null,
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
  /** Latest year with a published deaths figure (per-country deaths are top 10 only in recent years). */
  lastDeaths: { year: string; n: number } | null
  /** False when DoFE has never recorded labour permits for this country (e.g. India: no permit needed). */
  hasPermitRecords: boolean
}

/**
 * One entry per destination for the map and dashboards, latest fiscal year.
 * deaths: reported deaths in the latest year (published for the top 10 countries only).
 * approvals: new approvals (renewals excluded). score: 0 when there is not enough data.
 */
function lastDeathRecord(rows: { fiscal_year: string; deaths: number }[]): { year: string; n: number } | null {
  const last = [...rows].sort((a, b) => a.fiscal_year.localeCompare(b.fiscal_year)).pop()
  return last ? { year: last.fiscal_year, n: last.deaths } : null
}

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
      lastDeaths: lastDeathRecord(s.deaths),
      hasPermitRecords: s.approvals.length > 0,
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
  findAgency: (name: string) => Agency | null,
  destination: string,
  wage: WageCheck
): RealityCheckResult {
  const reasons: string[] = []

  // ── Agency Score (0-100): licence status first, then dated history ──
  let agencyScoreValue = 50
  if (!agencyName) {
    reasons.push('Agency check was skipped, so it could not be verified')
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
  const match = findDestination(destination)
  if (match) {
    destScore = match.score
    if (match.conflictNote) reasons.push(match.conflictNote)
    if (match.deathsPer1000 !== null) {
      const rateText = `${match.deathsPer1000} reported deaths per 1,000 Nepali workers sent`
      const caution = match.lowConfidence ? ' (based on few cases, treat as rough)' : ''
      reasons.push(`Destination safety score: ${match.score}/100: ${rateText}${caution}`)
    }
  } else {
    destScore = 30
    reasons.push('Not enough official data on this destination. Verify through DoFE before going')
  }

  // ── Wage Score (0-100) ──
  const WAGE_SCORE = { below_minimum: 10, too_high: 15, ok: 90, no_data: 50 } as const
  const wageScore = WAGE_SCORE[wage.status]
  if (wage.status === 'below_minimum' && wage.minimum) {
    reasons.push(`Wage below the legal minimum (रु ${wage.minimum.npr.toLocaleString()}/mo). This is illegal underpayment`)
  } else if (wage.status === 'too_high' && wage.average) {
    reasons.push(`Wage far above what ${wage.average.group.toLowerCase()} earn there on average. This is a common lure, get it in a signed contract`)
  } else if (wage.status === 'ok') {
    reasons.push('Wage is in a realistic range for this job and destination')
  } else {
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
    verdictLabel = 'HIGH RISK: VERIFY EVERYTHING'
  } else {
    verdict = 'critical'
    verdictLabel = 'CRITICAL: DO NOT PROCEED'
  }

  return { overallScore, verdict, verdictLabel, reasons, agencyScore: agencyScoreValue, destScore, wageScore }
}
