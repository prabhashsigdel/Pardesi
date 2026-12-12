import { useNavigate, useParams } from 'react-router-dom'
import AppHeader from './AppHeader'
import ColumnChart from './charts/ColumnChart'
import { useLanguage } from './i18n/LanguageContext'
import { findDestination } from './data/loadData'
import {
  LATEST_YEAR, UCDP_URL, conflictText, deathRate, mapName, metadata, national, restrictionText, series,
} from './data/pipelineData'
import './CountryPage.css'

const FIRST_COUNTRY_YEAR = '2008/09'
const FISCAL_YEARS = national.approvals.map(a => a.fiscal_year).filter(y => y >= FIRST_COUNTRY_YEAR)

const fmt = (n: number) => n.toLocaleString('en-US')

/** Countries worth listing: any approvals, deaths, returnees, conflict or restriction. */
const choices = Object.entries(series)
  .filter(([, s]) => s.approvals.length || s.deaths.length || s.returnees.length || s.conflict || s.restriction)
  .map(([iso3]) => ({ iso3, name: mapName(iso3) }))
  .sort((a, b) => a.name.localeCompare(b.name))

const biggest = Object.entries(series)
  .map(([iso3, s]) => ({ iso3, n: s.approvals.find(a => a.fiscal_year === LATEST_YEAR)?.new_total ?? 0 }))
  .sort((a, b) => b.n - a.n)[0]?.iso3

function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="ctp-stat">
      <div className="ctp-stat-label">{label}</div>
      <div className="ctp-stat-value">{value}</div>
      {sub && <div className="ctp-stat-sub">{sub}</div>}
    </div>
  )
}

export default function CountryPage() {
  const { iso3: param } = useParams()
  const navigate = useNavigate()
  const { lang } = useLanguage()
  const ne = lang === 'ne'
  const iso3 = (param || biggest || '').toUpperCase()
  const s = series[iso3]
  const L = (en: string, np: string) => (ne ? np : en)
  const tableLabels = { show: L('Show table', 'तालिका देखाउनुहोस्'), hide: L('Hide table', 'तालिका लुकाउनुहोस्'),
    category: L('Year', 'वर्ष'), total: L('Total', 'जम्मा') }
  const noData = L('No data published', 'तथ्यांक प्रकाशित छैन')

  const picker = (
    <select className="ctp-picker" value={s ? iso3 : ''} aria-label={L('Choose a country', 'देश छान्नुहोस्')}
      onChange={e => navigate(`/country/${e.target.value}`)}>
      {!s && <option value="">{L('Choose a country', 'देश छान्नुहोस्')}</option>}
      {choices.map(c => <option key={c.iso3} value={c.iso3}>{c.name}</option>)}
    </select>
  )

  if (!s) {
    return (
      <div className="ctp-page">
        <AppHeader current="country" />
        <main className="ctp-main">
          <h1 className="ctp-title">{L('Country trends', 'देशगत प्रवृत्ति')}</h1>
          {picker}
        </main>
      </div>
    )
  }

  const name = mapName(iso3)
  const approvals = new Map(s.approvals.map(a => [a.fiscal_year, a]))
  const deaths = new Map(s.deaths.map(d => [d.fiscal_year, d.deaths]))
  const returnees = new Map(s.returnees.map(r => [r.fiscal_year, r.total]))
  const agencyOnly = Object.fromEntries(s.approvals.filter(a => a.coverage === 'agency_only')
    .map(a => [a.fiscal_year, L('agency approvals only', 'एजेन्सी मार्फत मात्र')]))
  const deathYears = FISCAL_YEARS.filter(y => y >= '2008/09')
  const returneeYears = FISCAL_YEARS.filter(y => y >= '2020/21')

  const latest = approvals.get(LATEST_YEAR)
  const prevYear = FISCAL_YEARS[FISCAL_YEARS.length - 2]
  const prev = approvals.get(prevYear)
  const change = latest && prev && prev.new_total ? Math.round(((latest.new_total - prev.new_total) / prev.new_total) * 100) : null
  const rate = deathRate(iso3)
  const lastDeath = s.deaths[s.deaths.length - 1]
  const lastReturn = s.returnees[s.returnees.length - 1]
  const dest = findDestination(name)
  const warnings = [restrictionText(iso3, lang), conflictText(iso3, lang)].filter(Boolean) as string[]

  return (
    <div className="ctp-page">
      <AppHeader current="country" />
      <main className="ctp-main">
        <div className="ctp-top">
          <div>
            <div className="ctp-kicker">{L('Country trends', 'देशगत प्रवृत्ति')}</div>
            <h1 className="ctp-title">{name}</h1>
          </div>
          {picker}
        </div>

        {warnings.length > 0 && (
          <div className="ctp-warnings" role="note">
            {warnings.map(w => <p key={w}>{w}</p>)}
            {s.conflict && s.conflict.level !== 'none' && (
              <a href={UCDP_URL} target="_blank" rel="noopener noreferrer">{L('Source: UCDP', 'स्रोत: UCDP')}</a>
            )}
          </div>
        )}

        <div className="ctp-stats">
          <StatTile label={L(`New approvals ${LATEST_YEAR}`, `नयाँ श्रम स्वीकृति ${LATEST_YEAR}`)}
            value={latest ? fmt(latest.new_total) : '–'}
            sub={change === null ? undefined : `${change > 0 ? '+' : ''}${change}% ${L('vs', 'तुलना')} ${prevYear}`} />
          <StatTile label={L('Reported deaths', 'रिपोर्ट गरिएका मृत्यु')}
            value={lastDeath ? fmt(lastDeath.deaths) : '–'} sub={lastDeath?.fiscal_year} />
          <StatTile label={L('Deaths per 1,000 workers sent', 'प्रति १,००० कामदारमा मृत्यु')}
            value={rate ? String(rate.per1000) : '–'}
            sub={rate ? `${rate.years[0]} – ${rate.years[rate.years.length - 1]}${rate.lowConfidence ? L(', few cases', ', थोरै घटना') : ''}` : L('not enough data', 'पर्याप्त तथ्यांक छैन')} />
          <StatTile label={L('Safety score', 'सुरक्षा स्कोर')} value={dest ? `${dest.score}/100` : '–'}
            sub={lastReturn ? `${L('Returnees', 'फर्केका')} ${lastReturn.fiscal_year}: ${fmt(lastReturn.total)}` : undefined} />
        </div>

        {s.approvals.length === 0 && s.deaths.length === 0 && (
          <p className="ctp-card ctp-empty">
            {L(`The labour migration reports publish no approvals or deaths for ${name}.`,
              `श्रम आप्रवासन प्रतिवेदनमा ${name} का लागि श्रम स्वीकृति वा मृत्युको तथ्यांक छैन।`)}
          </p>
        )}

        {s.approvals.length > 0 && <section className="ctp-card">
          <ColumnChart
            title={L('New labour approvals per year (renewals not included)', 'वार्षिक नयाँ श्रम स्वीकृति (नवीकरण बाहेक)')}
            categories={FISCAL_YEARS}
            series={[
              { key: 'male', label: L('Men', 'पुरुष'), color: 'var(--series-1)', values: FISCAL_YEARS.map(y => approvals.get(y)?.new_male ?? null) },
              { key: 'female', label: L('Women', 'महिला'), color: 'var(--series-2)', values: FISCAL_YEARS.map(y => approvals.get(y)?.new_female ?? null) },
            ]}
            notes={agencyOnly} noDataLabel={noData} tableLabels={tableLabels} />
          {Object.keys(agencyOnly).length > 0 && (
            <p className="ctp-note">{L('Dotted years: ', 'थोप्लो भएका वर्ष: ')}{ne ? '२०६५/६६–२०६८/६९ मा देशगत तथ्यांक एजेन्सी मार्फत गएकाको मात्र प्रकाशित छ।' : metadata.caveats.agency_only_years}</p>
          )}
        </section>}

        {s.deaths.length > 0 && <section className="ctp-card">
          <ColumnChart
            title={L('Deaths reported to the Foreign Employment Board', 'वैदेशिक रोजगार बोर्डमा रिपोर्ट भएका मृत्यु')}
            categories={deathYears}
            series={[{ key: 'deaths', label: L('Deaths', 'मृत्यु'), color: 'var(--series-1)', values: deathYears.map(y => deaths.get(y) ?? null) }]}
            noDataLabel={noData} tableLabels={tableLabels} />
          <p className="ctp-note">{ne ? 'रिपोर्ट गरिएका मृत्यु मात्र; वास्तविक संख्या बढी हुन सक्छ। २०७४/७५ र २०७५/७६ को देशगत तथ्यांक छैन; २०७६/७७ देखि शीर्ष १० देश मात्र।' : `${metadata.caveats.reported_deaths} ${metadata.caveats.deaths_coverage}`}</p>
        </section>}

        {s.returnees.length > 0 && (
          <section className="ctp-card">
            <ColumnChart
              title={L('Workers returning from this country', 'यो देशबाट फर्केका कामदार')}
              categories={returneeYears}
              series={[{ key: 'returnees', label: L('Returnees', 'फर्केका'), color: 'var(--series-1)', values: returneeYears.map(y => returnees.get(y) ?? null) }]}
              noDataLabel={noData} tableLabels={tableLabels} />
          </section>
        )}

        {s.conflict && s.conflict.trend.some(t => t.state_based > 0) && (
          <section className="ctp-card">
            <ColumnChart
              title={L('Deaths in armed conflict (UCDP, calendar years)', 'सशस्त्र द्वन्द्वमा मृत्यु (UCDP, ईस्वी वर्ष)')}
              categories={s.conflict.trend.map(t => String(t.year))}
              series={[{ key: 'sb', label: L('Deaths', 'मृत्यु'), color: 'var(--series-1)', values: s.conflict.trend.map(t => t.state_based) }]}
              noDataLabel={noData} tableLabels={tableLabels} />
            <p className="ctp-note">{metadata.caveats.conflict}{s.conflict.note ? ` ${s.conflict.note}.` : ''}</p>
          </section>
        )}

        <p className="ctp-sources">
          {L('Sources: Ministry of Labour labour migration reports (2014/15 to 2024), Foreign Employment Board, UCDP. Fiscal years are Nepali (mid-July to mid-July).',
            'स्रोत: श्रम मन्त्रालयका श्रम आप्रवासन प्रतिवेदन (२०७१/७२–२०२४), वैदेशिक रोजगार बोर्ड, UCDP। आर्थिक वर्ष नेपाली (साउन–असार)।')}
        </p>
      </main>
    </div>
  )
}
