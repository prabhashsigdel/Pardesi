import type { CountryMetric, DestinationSafety } from '../data/loadData'
import { TIER_LABEL, tierFor } from './mapModel'
import CountryCard from './CountryCard'

const RANKING_SIZE = 12

interface Props {
  lang: 'en' | 'ne'
  countries: CountryMetric[]
  destinations: Map<string, DestinationSafety>
  selected: CountryMetric | null
  onSelect: (c: CountryMetric) => void
  onClose: () => void
}

/** Side panel on the Map tab: details of the picked country, or a ranking to pick from. */
export default function CountryPanel({ lang, countries, destinations, selected, onSelect, onClose }: Props) {
  const ne = lang === 'ne'
  if (selected) {
    return <aside className="cpanel"><CountryCard lang={lang} c={selected} dest={destinations.get(selected.code)} onClose={onClose} /></aside>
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
