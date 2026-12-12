import { REGISTER_DATE, REGISTER_URL, TIER_TEXT, eventText, sourceLabel, sourceOf, statusText, timeAgo, type Agency, type Lang } from './data/agencies'

interface Props {
  agency: Agency
  lang: Lang
}

const TIER_CLASS = { high: 'bad', caution: 'warn', note: 'note', none: 'good' } as const

/** Licence status from the DoFE register, then every dated record with its source. */
export default function AgencyHistory({ agency, lang }: Props) {
  const ne = lang === 'ne'
  return (
    <div className="cp-agency-history">
      <div className={`cp-agency-status ${agency.can_recruit ? 'good' : 'bad'}`}>
        {statusText(agency, lang)}
      </div>
      {agency.tier !== 'none' && (
        <div className={`cp-agency-tier ${TIER_CLASS[agency.tier]}`}>{TIER_TEXT[agency.tier][lang]}</div>
      )}
      {agency.events.length > 0 ? (
        <ul className="cp-agency-events">
          {agency.events.map((event, i) => {
            const source = sourceOf(event)
            return (
              <li key={i} className={`cp-agency-event ${TIER_CLASS[event.tier]}`}>
                <span className="cp-event-date">{event.date} · {timeAgo(event.date, lang)}</span>
                <span className="cp-event-text">{eventText(event, lang)}</span>
                <a className="cp-event-source" href={source.url} target="_blank" rel="noopener noreferrer">
                  {ne ? 'स्रोत' : 'Source'}: {sourceLabel(event)}
                  {source.kind === 'news' && (ne ? ' (समाचार, आधिकारिक निर्णय होइन)' : ' (news report, not an official finding)')}
                </a>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="cp-agency-noevents">
          {ne ? 'हामीले संकलन गरेका स्रोतमा कारबाहीको रेकर्ड छैन।' : 'No record of action in the sources we have collected.'}
        </div>
      )}
      <div className="cp-agency-register">
        {ne ? 'DoFE दर्ता जाँच मिति' : 'DoFE register checked'}: {REGISTER_DATE} ·{' '}
        <a href={REGISTER_URL} target="_blank" rel="noopener noreferrer">{ne ? 'आफैं जाँच गर्नुहोस्' : 'Check it yourself'}</a>
      </div>
    </div>
  )
}
