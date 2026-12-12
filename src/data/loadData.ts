import { parseCsv as parseCsvText } from './csv'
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
import blacklistedCsv from './blacklisted_agencies.csv?raw'
import remittanceCsv from './remittance/remittance_costs_nepal_corridors.csv?raw'
import wagesCsv from './wages_by_country_clean.csv?raw'

import activeJson from './active.json'
import suspendedJson from './suspended.json'
import blockedDadtaJson from './blocked_dadta.json'
import brokerNames from './listofbroker.json'

import inactiveRaw from './inactive.json?raw'
import costOfLivingData from './cost_of_living_index_2026.json'

export interface AgencyEntry {
  name: string
  status: 'Active' | 'Blocked' | 'Suspended' | 'Deactivated' | 'Unknown'
  isBlacklisted: boolean
  blacklistSource?: string
  permissionNo?: string
  district?: string
  address?: string
  telephone?: string
  email?: string
  website?: string
}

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

interface InactiveRow {
  id: number
  name: string
  permissionNo?: string
  district?: string
  address?: string
  telephone?: string
  statusName: string
  mobileNo?: string
  website?: string
  email?: string
  googlePlusCode?: string
}

interface ActiveRow {
  id: number
  name: string
  permissionNo?: string
  district?: string
  address?: string
  telephone?: string
  statusName: string
  mobileNo?: string
  website?: string
  email?: string
  googlePlusCode?: string
}

interface SuspendedRow {
  id: number
  name: string
  permissionNo?: string
  district?: string
  address?: string
  statusName: string
}

interface BlockedRow {
  id: number
  name: string
  permissionNo?: string
  district?: string
  address?: string
  telephone?: string
  email?: string | null
  website?: string | null
  mobile?: string | null
}

function parseNum(v: unknown): number {
  const n = typeof v === 'string' ? parseInt(v.replace(/,/g, ''), 10) : Number(v)
  return isNaN(n) ? 0 : n
}

function parseCsv<T extends Row>(text: string): T[] {
  return parseCsvText(text) as unknown as T[]
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '').trim()
}

// Levenshtein distance for fuzzy matching
function levenshtein(a: string, b: string): number {
  const alen = a.length
  const blen = b.length
  const matrix: number[][] = []
  for (let i = 0; i <= alen; i++) {
    matrix[i] = [i]
  }
  for (let j = 0; j <= blen; j++) {
    matrix[0][j] = j
  }
  for (let i = 1; i <= alen; i++) {
    for (let j = 1; j <= blen; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      )
    }
  }
  return matrix[alen][blen]
}

// Normalized similarity 0-1, handles typos and partial matches
function nameSimilarity(query: string, name: string): number {
  const q = normalize(query)
  const n = normalize(name)
  if (!q || !n) return 0
  if (q === n) return 1
  if (n.includes(q)) return 0.9
  // Token overlap
  const qTokens = q.split(/\s+/).filter(Boolean)
  const nTokens = n.split(/\s+/).filter(Boolean)
  const common = qTokens.filter(t => nTokens.some(nt => nt.includes(t) || levenshtein(t, nt) <= 2))
  const tokenScore = qTokens.length > 0 ? common.length / qTokens.length : 0
  // Full string Levenshtein
  const maxLen = Math.max(q.length, n.length)
  const levScore = maxLen > 0 ? 1 - levenshtein(q, n) / maxLen : 0
  return Math.max(tokenScore * 0.5 + levScore * 0.5, n.includes(q) ? 0.85 : 0)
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

let agenciesList: AgencyEntry[] = []

function buildAgencyDatabase() {
  const map = new Map<string, AgencyEntry>()

  function addAgency(name: string, data: Partial<AgencyEntry>) {
    if (!name) return
    const key = normalize(name)
    if (!key) return
    const existing = map.get(key)
    if (existing) {
      if (data.permissionNo && !existing.permissionNo) existing.permissionNo = data.permissionNo
      if (data.district && !existing.district) existing.district = data.district
      if (data.address && !existing.address) existing.address = data.address
      if (data.telephone && !existing.telephone) existing.telephone = data.telephone
      if (data.email && !existing.email) existing.email = data.email
      if (data.website && !existing.website) existing.website = data.website
      if (data.blacklistSource && !existing.blacklistSource) existing.blacklistSource = data.blacklistSource
      if (data.isBlacklisted) existing.isBlacklisted = true
      const statusRank: Record<string, number> = { 'Active': 0, 'Suspended': 1, 'Blocked': 2, 'Deactivated': 3, 'Unknown': 4 }
      if ((statusRank[data.status || 'Unknown'] || 0) < (statusRank[existing.status] || 4)) {
        existing.status = data.status || 'Unknown'
      }
    } else {
      map.set(key, {
        name,
        status: 'Unknown',
        isBlacklisted: false,
        ...data,
      })
    }
  }

  const active: ActiveRow[] = activeJson as ActiveRow[]
  for (const a of active) {
    const sn = a.statusName?.toLowerCase() || ''
    let status: AgencyEntry['status'] = 'Active'
    if (sn.includes('block')) status = 'Blocked'
    else if (sn.includes('suspend')) status = 'Suspended'
    else if (sn.includes('deact') || sn.includes('expired')) status = 'Deactivated'
    addAgency(a.name, {
      status,
      permissionNo: a.permissionNo,
      district: a.district,
      address: a.address,
      telephone: a.telephone,
      email: a.email,
      website: a.website,
    })
  }

  let inactive: InactiveRow[] = []
  try {
    const fixed = '[' + inactiveRaw + ']'
    const cleaned = fixed.replace(/\}\s*\{/g, '},{')
    inactive = JSON.parse(cleaned) as InactiveRow[]
  } catch {
    try {
      inactive = JSON.parse(inactiveRaw) as InactiveRow[]
    } catch {
      inactive = []
    }
  }
  for (const a of inactive) {
    const sn = a.statusName?.toLowerCase() || ''
    let status: AgencyEntry['status'] = 'Inactive' as AgencyEntry['status']
    if (sn.includes('block')) status = 'Blocked'
    else if (sn.includes('suspend')) status = 'Suspended'
    else if (sn.includes('deact') || sn.includes('expired')) status = 'Deactivated'
    addAgency(a.name.trim(), {
      status,
      permissionNo: a.permissionNo,
      district: a.district,
      address: a.address,
      telephone: a.telephone,
    })
  }

  const suspended: SuspendedRow[] = suspendedJson as SuspendedRow[]
  for (const a of suspended) {
    const sn = a.statusName?.toLowerCase() || ''
    let status: AgencyEntry['status'] = 'Suspended'
    if (sn.includes('block')) status = 'Blocked'
    addAgency(a.name, { status, permissionNo: a.permissionNo, district: a.district, address: a.address })
  }

  const blocked: BlockedRow[] = blockedDadtaJson as BlockedRow[]
  for (const a of blocked) {
    addAgency(a.name, {
      status: 'Blocked',
      permissionNo: a.permissionNo,
      district: a.district,
      address: a.address,
      telephone: a.telephone,
    })
  }

  const blacklisted = parseCsv<Row>(blacklistedCsv)
  for (const r of blacklisted) {
    const name = (r.agency_name as string || '').trim()
    const source = r.source as string || ''
    addAgency(name, { isBlacklisted: true, blacklistSource: source })
  }

  for (const name of brokerNames) {
    addAgency(name, {})
  }

  agenciesList = Array.from(map.values())
}

buildAgencyDatabase()

export function getAgencies(): AgencyEntry[] {
  return agenciesList
}

export function findAgency(query: string): AgencyEntry | null {
  const q = normalize(query)
  if (!q || q.length < 2) return null
  let best: AgencyEntry | null = null
  let bestScore = 0
  for (const a of agenciesList) {
    const score = nameSimilarity(q, a.name)
    if (score > bestScore) {
      bestScore = score
      best = a
    }
  }
  return bestScore >= 0.7 ? best : null
}

export function suggestAgencies(query: string, limit = 20): AgencyEntry[] {
  const q = normalize(query)
  if (!q || q.length < 2) return []
  const scored = agenciesList
    .map(a => ({ agency: a, score: nameSimilarity(q, a.name) }))
    .filter(x => x.score >= 0.4)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
  return scored.map(x => x.agency)
}

export function getAgencyStats(): { total: number } {
  return { total: agenciesList.length }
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

export function getBlacklistSource(): string[] {
  const sources = new Set<string>()
  for (const a of agenciesList) {
    if (a.blacklistSource) sources.add(a.blacklistSource)
  }
  return Array.from(sources)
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

  // ── Agency Score (0-100) ──
  let agencyScore = 50
  if (!agencyName) {
    agencyScore = 50
    reasons.push('Agency check was skipped — cannot verify')
  } else {
    const entry = findAgency(agencyName)
    if (!entry) {
      agencyScore = 20
      reasons.push('Agency not found in DoFE registry — may be unlicensed')
    } else if (entry.isBlacklisted) {
      agencyScore = 0
      reasons.push(`BLACKLISTED — ${entry.name} is on the Nepal FED blacklist`)
    } else if (entry.status === 'Blocked') {
      agencyScore = 5
      reasons.push(`BLOCKED — ${entry.name} is blocked by Nepal FED`)
    } else if (entry.status === 'Suspended') {
      agencyScore = 10
      reasons.push(`SUSPENDED — ${entry.name} is suspended by Nepal FED`)
    } else if (entry.status === 'Deactivated') {
      agencyScore = 25
      reasons.push(`DEACTIVATED — ${entry.name} renewal has expired`)
    } else if (entry.status === 'Active') {
      agencyScore = 90
      reasons.push(`DoFE registered and active`)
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
    agencyScore * 0.30 +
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

  return { overallScore, verdict, verdictLabel, reasons, agencyScore, destScore, wageScore }
}
