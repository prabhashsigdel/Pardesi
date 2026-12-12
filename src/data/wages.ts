import wagesJson from './pipeline/wages.json'
import { isoFromName } from './pipelineData'

/** Promised wage above this multiple of the ILO occupation average is treated as a lure. */
const TOO_HIGH_RATIO = 1.5

interface WagesData {
  npr_per_usd: number
  job_occupation: Record<string, string>
  occupation_label: Record<string, string>
  countries: Record<string, {
    occupations: Record<string, { avg_npr: number; year: number }>
    minimum?: { npr: number; year: number; applies_to_migrants: 'yes' | 'no' | 'check'; note: string }
  }>
}

const data = wagesJson as WagesData

/** How many destinations have wage benchmarks. */
export const WAGE_COUNTRY_COUNT = Object.keys(data.countries).length

export type WageStatus = 'below_minimum' | 'too_high' | 'ok' | 'no_data'
export type WageTone = 'risk' | 'warn' | 'safe'

export interface WageCheck {
  status: WageStatus
  tone: WageTone
  /** Legal minimum, only when it covers migrant workers. */
  minimum: { npr: number; year: number; confirmed: boolean } | null
  /** ILO average for the job's occupation group (includes citizens' pay in the Gulf). */
  average: { npr: number; year: number; group: string } | null
  /** Why there is no minimum: it covers nationals only, or none is published. */
  minimumNote: string | null
}

export const WAGE_TONE: Record<WageStatus, WageTone> = {
  below_minimum: 'risk', too_high: 'risk', ok: 'safe', no_data: 'warn',
}

export function wageBenchmarks(destination: string, job: string) {
  const iso3 = isoFromName(destination)
  const country = iso3 ? data.countries[iso3] : undefined
  const group = data.job_occupation[job]
  const occ = country && group ? country.occupations[group] : undefined
  const min = country?.minimum
  return {
    minimum: min && min.applies_to_migrants !== 'no' ? { npr: min.npr, year: min.year, confirmed: min.applies_to_migrants === 'yes' } : null,
    minimumNote: min && min.applies_to_migrants === 'no' ? min.note : null,
    average: occ && group ? { npr: occ.avg_npr, year: occ.year, group: data.occupation_label[group] } : null,
  }
}

export function checkWage(destination: string, job: string, promised: number): WageCheck {
  const b = wageBenchmarks(destination, job)
  let status: WageStatus = 'no_data'
  if (b.minimum && promised < b.minimum.npr) status = 'below_minimum'
  else if (b.average && promised > b.average.npr * TOO_HIGH_RATIO) status = 'too_high'
  else if (b.minimum || b.average) status = 'ok'
  return { status, tone: WAGE_TONE[status], ...b }
}
