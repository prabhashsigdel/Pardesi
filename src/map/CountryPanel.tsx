import { Link } from 'react-router-dom'
import type { CountryMetric, DestinationSafety } from '../data/loadData'
import { TIER_LABEL, countryFacts, tierFor } from './mapModel'

const RANKING_SIZE = 12

interface Props {
  lang: 'en' | 'ne'
  countries: CountryMetric[]
  destinations: Map<string, DestinationSafety>
  selected: CountryMetric | null
  onSelect: (c: CountryMetric) => void
  onClose: () => void
}

function fmt(n: number | null | undefined): string {
  return n ? n.toLocaleString() : '—'
}

function Detail({ lang, c, dest, onClose }: { lang: 'en' | 'ne'; c: CountryMetric; dest?: DestinationSafety; onClose: () => void }) {
  const tier = tierFor(c.score)
  const ne = lang === 'ne'
  const facts = countryFacts(c, ne)
  const rows: [string, string][] = [
    [ne ? 'सुरक्षा स्कोर' : 'Safety score', c.score ? `${c.score}/100` : '—'],
    [ne ? 'प्रति १,००० मृत्यु' : 'Deaths per 1,000 sent', dest?.deathsPer1000 != null ? String(dest.deathsPer1000) : '—'],
    [ne ? 'पठाइएका कामदार' : 'Workers sent (latest year)', facts.sent],
    [ne ? 'रिपोर्ट गरिएका मृत्यु' : 'Reported deaths', facts.deaths],
    [ne ? 'फर्किएका' : 'Returnees', c.hasPermitRecords ? fmt(c.returnees) : '—'],
    [ne ? 'जीवनयापन खर्च सूचकाङ्क' : 'Cost of living index', fmt(c.costOfLivingIndex)],
  ]
  const note = [facts.note, ne ? dest?.conflictNoteNe : dest?.conflictNote].filter(Boolean).join(' ')
  return (
    <div className="cpanel-detail">
      <div className="cpanel-head">
        <div>
          <div className="cpanel-name">{c.name}</div>
          <span className={`cpanel-tier tier-${tier}`}>{TIER_LABEL[tier][lang]}</span>
        </div>
        <button className="cpanel-close" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <dl className="cpanel-rows">
        {rows.map(([k, v]) => (
          <div key={k} className="cpanel-row"><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {note && <p className="cpanel-note">{note}</p>}
      {dest?.lowConfidence && c.score > 0 && (
        <p className="cpanel-hint">{ne ? 'थोरै घटनामा आधारित, अनुमान मात्र।' : 'Based on few cases, treat as rough.'}</p>
      )}
      <Link className="cpanel-link" to={`/country/${c.code}`}>{ne ? 'वर्षौंको प्रवृत्ति हेर्नुहोस् →' : 'See trends over the years →'}</Link>
    </div>
  )
}

/** Side panel on the Map tab: details of the picked country, or a ranking to pick from. */
export default function CountryPanel({ lang, countries, destinations, selected, onSelect, onClose }: Props) {
  const ne = lang === 'ne'
  if (selected) {
    return <aside className="cpanel"><Detail lang={lang} c={selected} dest={destinations.get(selected.code)} onClose={onClose} /></aside>
  }
  const top = [...countries].filter(c => c.approvals > 0).sort((a, b) => b.approvals - a.approvals).slice(0, RANKING_SIZE)
  return (
    <aside className="cpanel">
      <div className="cpanel-title">{ne ? 'मुख्य गन्तव्य' : 'Top destinations'}</div>
      <div className="cpanel-sub">{ne ? 'पछिल्लो वर्ष पठाइएका कामदार अनुसार। देश छान्न क्लिक गर्नुहोस्।' : 'By workers sent last year. Click one, or any country on the map.'}</div>
      <ol className="cpanel-rank">
        {top.map((c, i) => {
          const tier = tierFor(c.score)
          return (
            <li key={c.code}>
              <button className="cpanel-rank-item" onClick={() => onSelect(c)}>
                <span className="cpanel-rank-n">{i + 1}</span>
                <span className="cpanel-rank-name">{c.name}</span>
                <span className={`cpanel-swatch tier-${tier}`} title={TIER_LABEL[tier][lang]} />
                <span className="cpanel-rank-v">{c.approvals.toLocaleString()}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </aside>
  )
}
