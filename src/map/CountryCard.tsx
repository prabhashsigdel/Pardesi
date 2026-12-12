import { Link } from 'react-router-dom'
import type { CountryMetric, DestinationSafety } from '../data/loadData'
import { conflictText, restrictionText, series } from '../data/pipelineData'
import { TIER_LABEL, countryFacts, tierFor } from './mapModel'

type Lang = 'en' | 'ne'

/** One-line headline for the worst thing we know: an official ban beats conflict. */
function alertFor(c: CountryMetric, ne: boolean): string | null {
  if (restrictionText(c.code, 'en')) return ne ? 'नेपालले यहाँ नयाँ कामदार पठाउन रोकेको छ' : 'Nepal has stopped sending new workers here'
  const level = series[c.code]?.conflict?.level
  if (level === 'war') return ne ? 'सक्रिय युद्ध क्षेत्र, जान सुरक्षित छैन' : 'Active war zone. Not safe to go'
  if (level === 'armed_conflict') return ne ? 'सशस्त्र द्वन्द्व भइरहेको, केही क्षेत्र असुरक्षित' : 'Armed conflict. Some areas unsafe'
  if (level === 'organised_violence') return ne ? 'संगठित हिंसा रिपोर्ट भएको' : 'Organised violence reported'
  return null
}

interface Props {
  lang: Lang
  c: CountryMetric
  dest?: DestinationSafety
  onClose: () => void
  className?: string
}

/** Full details for one country: shown on click (landing map) and in the Map tab side panel. */
export default function CountryCard({ lang, c, dest, onClose, className = '' }: Props) {
  const ne = lang === 'ne'
  const tier = tierFor(c.score)
  const facts = countryFacts(c, ne)
  const alert = alertFor(c, ne)
  const notes = [restrictionText(c.code, lang), conflictText(c.code, lang), facts.note].filter(Boolean) as string[]
  const dash = ne ? 'डेटा छैन' : 'No data'
  const rows: [string, string][] = [
    [ne ? 'सुरक्षा स्कोर' : 'Safety score', c.score ? `${c.score}/100` : dash],
    [ne ? 'प्रति १,००० मृत्यु' : 'Deaths per 1,000 sent', dest?.deathsPer1000 != null ? String(dest.deathsPer1000) : dash],
    [ne ? 'पठाइएका कामदार (पछिल्लो वर्ष)' : 'Workers sent (latest year)', facts.sent],
    [ne ? 'रिपोर्ट गरिएका मृत्यु' : 'Reported deaths', facts.deaths],
    [ne ? 'फर्किएका' : 'Returnees', c.hasPermitRecords && c.returnees ? c.returnees.toLocaleString() : dash],
  ]
  const gaps: string[] = []
  if (dest?.deathsPer1000 == null) gaps.push(ne ? 'मृत्युदर निकाल्न पर्याप्त डेटा छैन।' : 'Not enough data to work out a death rate.')
  else if (dest.lowConfidence) gaps.push(ne ? 'मृत्युदर थोरै घटनामा आधारित, अनुमान मात्र।' : 'Death rate is based on few cases, treat as rough.')

  return (
    <div className={`ccard ${className}`}>
      <div className="ccard-head">
        <div>
          <div className="ccard-name">{c.name}</div>
          <span className={`ccard-tier tier-${tier}`}>{TIER_LABEL[tier][lang]}</span>
        </div>
        <button className="ccard-close" onClick={onClose} aria-label="Close">✕</button>
      </div>
      {alert && <div className={`ccard-alert tier-${tier === 'none' ? 'caution' : tier}`}>{alert}</div>}
      <dl className="ccard-rows">
        {rows.map(([k, v]) => (
          <div key={k} className="ccard-row"><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {gaps.map(g => <p key={g} className="ccard-hint">{g}</p>)}
      {notes.map(n => <p key={n} className="ccard-note">{n}</p>)}
      {c.hasPermitRecords && (
        <Link className="ccard-link" to={`/country/${c.code}`}>{ne ? 'वर्षौंको प्रवृत्ति हेर्नुहोस् →' : 'See trends over the years →'}</Link>
      )}
    </div>
  )
}
