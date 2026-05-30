import * as XLSX from 'xlsx'

import countryApprovalsCsv from './worker_approvals/country_approvals.csv?raw'
import deathsCsv from './worker_deaths/deaths_by_cause_destination_2021_22.csv?raw'
import returneesCsv from './returnees/returnees_by_country_history.csv?raw'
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

export interface CountryApproval {
  destination_country: string
  female_2022_23: number
  male_2022_23: number
  total_2022_23: number
  female_2023_24: number
  male_2023_24: number
  total_2023_24: number
}

export interface DestinationSafety {
  name: string
  score: number
  safe: boolean
  flag: string
}

export interface DeathRecord {
  fiscal_year: string
  destination_country: string
  cause_of_death: string
  deaths: number
}

export interface ReturneeRecord {
  destination_country: string
  total_2022_23: number
  total_2023_24: number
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
  const wb = XLSX.read(text, { type: 'string', raw: true })
  const ws = wb.Sheets[wb.SheetNames[0]]
  return XLSX.utils.sheet_to_json<T>(ws, { defval: 0 })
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

const nonCountries = new Set([
  'koshi', 'madhesh', 'bagmati', 'gandaki', 'lumbini', 'karnali', 'sudurpaschim', 'total',
])

function isCountry(name: string): boolean {
  return !nonCountries.has(name.toLowerCase().trim())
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

export function getDeathRatePer1000(): DeathRate[] {
  const deathTotals: Record<string, number> = {}
  for (const d of deaths) {
    deathTotals[d.destination_country] = (deathTotals[d.destination_country] || 0) + d.deaths
  }
  const approvalTotals: Record<string, number> = {}
  for (const c of countryApprovals) {
    if (!isCountry(c.destination_country)) continue
    approvalTotals[c.destination_country] = (approvalTotals[c.destination_country] || 0) + (c.total_2023_24 || c.total_2022_23 || 0)
  }
  const results: DeathRate[] = []
  for (const country of Object.keys(deathTotals)) {
    if (!isCountry(country)) continue
    const d = deathTotals[country] || 0
    const a = approvalTotals[country] || 0
    if (a === 0) continue
    results.push({ country, deaths: d, approvals: a, ratePer1000: Math.round((d / a) * 1000 * 10) / 10 })
  }
  results.sort((a, b) => b.ratePer1000 - a.ratePer1000)
  return results
}

export interface CauseTotal {
  cause: string
  deaths: number
}

export function getAggregatedDeathsByCause(): CauseTotal[] {
  const map: Record<string, number> = {}
  for (const d of deaths) {
    map[d.cause_of_death] = (map[d.cause_of_death] || 0) + d.deaths
  }
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .map(([cause, deaths]) => ({ cause, deaths }))
}

export interface AnnualDeath {
  year: string
  total: number
}

export function getAnnualDeathTrends(): AnnualDeath[] {
  const map: Record<string, number> = {}
  for (const d of deaths) {
    map[d.fiscal_year] = (map[d.fiscal_year] || 0) + d.deaths
  }
  return Object.entries(map)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([year, total]) => ({ year, total }))
}

export function getApprovalComparison(): { country: string; year2023: number; year2024: number }[] {
  return countryApprovals
    .filter(c => isCountry(c.destination_country))
    .map(c => ({
      country: c.destination_country,
      year2023: c.total_2022_23 || 0,
      year2024: c.total_2023_24 || 0,
    }))
    .sort((a, b) => (b.year2024 + b.year2023) - (a.year2024 + a.year2023))
    .slice(0, 15)
}

let countryApprovals: CountryApproval[] = []
let deaths: DeathRecord[] = []
let returnees: ReturneeRecord[] = []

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


function initRemaining() {
  countryApprovals = parseCsv<Row>(countryApprovalsCsv).map(r => ({
    destination_country: r.destination_country as string || '',
    female_2022_23: parseNum(r.female_2022_23),
    male_2022_23: parseNum(r.male_2022_23),
    total_2022_23: parseNum(r.total_2022_23),
    female_2023_24: parseNum(r.female_2023_24),
    male_2023_24: parseNum(r.male_2023_24),
    total_2023_24: parseNum(r.total_2023_24),
  }))

  deaths = parseCsv<Row>(deathsCsv).map(r => ({
    fiscal_year: r.fiscal_year as string || '',
    destination_country: r.destination_country as string || '',
    cause_of_death: r.cause_of_death as string || '',
    deaths: parseNum(r.deaths),
  }))

  returnees = parseCsv<Row>(returneesCsv).map(r => ({
    destination_country: r.destination_country as string || '',
    total_2022_23: parseNum(r.total_2022_23),
    total_2023_24: parseNum(r.total_2023_24),
  }))
}

initRemaining()

export function getFlightRisk(country: string): { rate: number; returnees: number; approvals: number } {
  const nameLower = country.toLowerCase().trim()
  let totalReturnees = 0
  let totalApprovals = 0
  for (const r of returnees) {
    if (r.destination_country.toLowerCase() === nameLower) {
      totalReturnees = r.total_2023_24 || r.total_2022_23 || 0
      break
    }
  }
  for (const c of countryApprovals) {
    if (c.destination_country.toLowerCase() === nameLower) {
      totalApprovals = c.total_2023_24 || c.total_2022_23 || 0
      break
    }
  }
  const rate = totalApprovals > 0 ? Math.round((totalReturnees / totalApprovals) * 100) : 0
  return { rate, returnees: totalReturnees, approvals: totalApprovals }
}

export function getAllDestinations(): DestinationSafety[] {
  const deathTotals: Record<string, number> = {}
  for (const d of deaths) {
    deathTotals[d.destination_country] = (deathTotals[d.destination_country] || 0) + d.deaths
  }

  const returneeTotals: Record<string, { latest: number }> = {}
  for (const r of returnees) {
    returneeTotals[r.destination_country] = { latest: r.total_2023_24 || r.total_2022_23 }
  }

  const countryCodes: Record<string, string> = {
    'Qatar': 'QA', 'UAE': 'AE', 'United Arab Emirates': 'AE',
    'Malaysia': 'MY', 'Saudi Arabia': 'SA', 'Kuwait': 'KW',
    'Iran': 'IR', 'Bahrain': 'BH', 'Oman': 'OM', 'South Korea': 'KR',
    'Japan': 'JP', 'Jordan': 'JO', 'Maldives': 'MV',
    'Lebanon': 'LB', 'Iraq': 'IQ', 'Afghanistan': 'AF',
    'Romania': 'RO', 'Turkey': 'TR', 'Cyprus': 'CY',
    'Albania': 'AL', 'Algeria': 'DZ',
  }

  const results: DestinationSafety[] = []

  for (const c of countryApprovals) {
    const name = c.destination_country
    if (!isCountry(name)) continue
    const totalApprovals = c.total_2023_24 || c.total_2022_23 || 1
    const deathCount = deathTotals[name] || 0
    const returneeCount = returneeTotals[name]?.latest || 0
    const nameLower = name.toLowerCase()

    // Check conflict zone override first
    const conflictOverride = CONFLICT_ZONE_OVERRIDES[nameLower]
    if (conflictOverride) {
      results.push({
        name,
        score: conflictOverride.score,
        safe: false,
        flag: countryCodes[name] || name.slice(0, 2).toUpperCase(),
      })
      continue
    }

    // Weighted scoring from what.py
    const maxDeaths = Math.max(...Object.values(deathTotals).filter(Boolean), 1)
    const deathScore = maxDeaths > 0 ? Math.min(100, (deathCount / maxDeaths) * 100) : 0

    let score = 100
    score -= deathScore * 0.4                                          // 40% weight on deaths
    score -= 25                                                         // Default 25pt penalty (not approved is -25)
    score -= Math.min(30, (returneeCount / Math.max(totalApprovals, 1)) * 100 * 0.3) // Flight risk
    score = Math.max(5, Math.round(score))

    results.push({
      name,
      score,
      safe: score >= 55,
      flag: countryCodes[name] || name.slice(0, 2).toUpperCase(),
    })
  }

  results.sort((a, b) => b.score - a.score)
  return results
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

const countryCoords: Record<string, [number, number]> = {
  'Qatar': [51.1839, 25.3548], 'UAE': [54.0, 23.5], 'United Arab Emirates': [54.0, 23.5],
  'Saudi Arabia': [45.0, 24.0], 'Malaysia': [101.9758, 4.2105], 'Kuwait': [47.5, 29.5],
  'Bahrain': [50.5, 26.0], 'Oman': [57.0, 22.0], 'South Korea': [127.5, 36.5],
  'Japan': [138.0, 37.0], 'Jordan': [36.5, 31.0], 'Maldives': [73.5, 3.5],
  'Lebanon': [35.5, 33.5], 'Iraq': [44.0, 33.0], 'Afghanistan': [66.0, 33.0],
  'Romania': [25.0, 46.0], 'Turkey': [35.0, 39.0], 'Cyprus': [33.0, 35.0],
  'Albania': [20.0, 41.0], 'Algeria': [3.0, 28.0], 'Iran': [54.0, 32.0],
  'India': [78.0, 20.0],
}

export function getCountryMetrics(): CountryMetric[] {
  const deathTotals: Record<string, number> = {}
  for (const d of deaths) {
    deathTotals[d.destination_country] = (deathTotals[d.destination_country] || 0) + d.deaths
  }

  const approvalTotals: Record<string, number> = {}
  for (const c of countryApprovals) {
    if (!isCountry(c.destination_country)) continue
    approvalTotals[c.destination_country] = c.total_2023_24 || c.total_2022_23 || 0
  }

  const returneeTotals: Record<string, number> = {}
  for (const r of returnees) {
    returneeTotals[r.destination_country] = r.total_2023_24 || r.total_2022_23 || 0
  }

  const countryCodes: Record<string, string> = {
    'Qatar': 'QA', 'UAE': 'AE', 'United Arab Emirates': 'AE',
    'Malaysia': 'MY', 'Saudi Arabia': 'SA', 'Kuwait': 'KW',
    'Iran': 'IR', 'Bahrain': 'BH', 'Oman': 'OM', 'South Korea': 'KR',
    'Japan': 'JP', 'Jordan': 'JO', 'Maldives': 'MV',
    'Lebanon': 'LB', 'Iraq': 'IQ', 'Afghanistan': 'AF',
    'Romania': 'RO', 'Turkey': 'TR', 'Cyprus': 'CY',
    'Albania': 'AL', 'Algeria': 'DZ', 'India': 'IN',
  }

  const allNames = new Set([...Object.keys(deathTotals), ...Object.keys(approvalTotals), ...Object.keys(returneeTotals)])

  const results: CountryMetric[] = []

  // Known countries with coords that should appear even without DoFE data
  const extraCountries: Record<string, string> = {
    'India': 'IN',
  }
  for (const name of Object.keys(extraCountries)) {
    allNames.add(name)
    if (!countryCodes[name]) {
      countryCodes[name] = extraCountries[name]
    }
  }

  // Build cost of living lookup
  const colMap: Record<string, { cost_of_living_index: number; cost_of_living_plus_rent_index: number }> = {}
  for (const entry of costOfLivingData) {
    const key = entry.country.toLowerCase().trim()
    colMap[key] = {
      cost_of_living_index: entry.cost_of_living_index,
      cost_of_living_plus_rent_index: entry.cost_of_living_plus_rent_index,
    }
  }

  for (const name of allNames) {
    if (!isCountry(name)) continue
    const deaths_count = deathTotals[name] || 0
    const approvals = approvalTotals[name] || 0
    const ret = returneeTotals[name] || 0

    let score = 60
    if (approvals > 200) score += 20
    else if (approvals > 50) score += 10
    else if (approvals > 10) score += 5
    if (deaths_count > 100) score -= 25
    else if (deaths_count > 50) score -= 15
    else if (deaths_count > 10) score -= 5
    if (ret > approvals * 0.5) score -= 10
    const safeCodes = ['QA', 'AE', 'MY', 'KR', 'JP', 'BH', 'OM', 'RO']
    const code = countryCodes[name] || name.slice(0, 2).toUpperCase()
    if (safeCodes.includes(code)) score += 5
    score = Math.max(10, Math.min(100, score))

    const coords = countryCoords[name] || [60, 30]
    const col = colMap[name.toLowerCase().trim()] || null

    results.push({
      name, code, deaths: deaths_count, approvals, returnees: ret, score, lat: coords[1], lng: coords[0],
      costOfLivingIndex: col?.cost_of_living_index ?? null,
      costOfLivingPlusRent: col?.cost_of_living_plus_rent_index ?? null,
    })
  }

  return results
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
    const allDest = getAllDestinations()
    const match = allDest.find(d => d.name.toLowerCase() === destLower)
    if (match) {
      destScore = match.score
      if (!match.safe) {
        reasons.push(`Destination risk score: ${match.score}/100 — weak labor protections or high death rate`)
      } else {
        reasons.push(`Destination safety score: ${match.score}/100 — bilateral agreement and stable banking`)
      }
    } else {
      destScore = 30
      reasons.push('Destination not in our database — verify through official sources')
    }

    const flight = getFlightRisk(destination)
    if (flight.rate > 60) {
      reasons.push(`${flight.rate}% of workers returned from ${destination} — high flight risk`)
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
