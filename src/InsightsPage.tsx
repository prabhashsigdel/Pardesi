import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import AppHeader from './AppHeader'
import { useLanguage } from './i18n/LanguageContext'
import {
  getCountryMetrics,
  getRemittanceCosts,
  getDeathRatePer1000,
  getAggregatedDeathsByCause,
  getApprovalComparison,
  getDeathsByCountry,
} from './data/loadData'
import './InsightsPage.css'

type Tab = 'destinations' | 'deaths' | 'remittance' | 'causes' | 'trends'

const TAB_INFO: { key: Tab; labelEn: string; labelNp: string; descEn: string; descNp: string }[] = [
  { key: 'destinations', labelEn: 'Top Destinations', labelNp: 'शीर्ष गन्तव्यहरू', descEn: 'Worker approval volumes by country (2023-24)', descNp: 'देश अनुसार कामदार स्वीकृति (२०२३-२४)' },
  { key: 'deaths', labelEn: 'Death Risk', labelNp: 'मृत्यु जोखिम', descEn: 'Deaths per 1,000 workers by destination', descNp: 'प्रति १,००० कामदार मृत्यु दर' },
  { key: 'causes', labelEn: 'Death Causes', labelNp: 'मृत्यु कारण', descEn: 'Worker death cause breakdown (all years)', descNp: 'कामदार मृत्यु कारण विश्लेषण' },
  { key: 'remittance', labelEn: 'Remittance Cost', labelNp: 'रेमिट्यान्स लागत', descEn: 'Cheapest corridors to send money to Nepal', descNp: 'नेपाल पैसा पठाउने सस्तो मार्ग' },
  { key: 'trends', labelEn: 'Yearly Trends', labelNp: 'वार्षिक प्रवृत्ति', descEn: 'Deaths & approvals over time', descNp: 'समयसँगै मृत्यु र स्वीकृति' },
]

const COUNTRY_COLORS: Record<string, string> = {
  'Qatar': '#B83D3D', 'UAE': '#2E7D32', 'Saudi Arabia': '#1565C0',
  'Malaysia': '#F9A825', 'Kuwait': '#6A1B9A', 'Bahrain': '#00838F',
  'Oman': '#E65100', 'South Korea': '#37474F', 'Japan': '#C62828',
  'Jordan': '#558B2F', 'Maldives': '#00695C', 'Romania': '#4E342E',
  'Lebanon': '#827717', 'Turkey': '#D84315', 'Cyprus': '#4527A0',
}

const CAUSE_COLORS: Record<string, string> = {
  'Natural Causes': '#78909C',
  'Other Causes': '#90A4AE',
  'Traffic Accident': '#FF7043',
  'Suicide': '#EF5350',
  'Cardiac Arrest': '#42A5F5',
  'Workplace Accident': '#FFA726',
  'Heart Attack': '#AB47BC',
  'COVID-19': '#66BB6A',
}

function useDimensions(ref: React.RefObject<HTMLDivElement | null>) {
  const [dims, setDims] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(entries => {
      for (const e of entries) {
        const { width, height } = e.contentRect
        if (width > 0 && height > 0) setDims({ width, height })
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return dims
}

function BarChart({ data, xLabel, barColor }: {
  data: { label: string; value: number; color?: string }[]
  xLabel: (v: number) => string
  barColor: string | ((d: { label: string; value: number; color?: string }) => string)
}) {
  const ref = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const dims = useDimensions(ref)
  const sorted = [...data].sort((a, b) => b.value - a.value)

  useEffect(() => {
    if (!svgRef.current || dims.width === 0) return
    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const margin = { top: 10, right: 20, bottom: 40, left: 120 }
    const w = dims.width
    const h = Math.max(200, sorted.length * 34 + margin.top + margin.bottom)
    svg.attr('viewBox', `0 0 ${w} ${h}`)

    const innerW = w - margin.left - margin.right
    const innerH = h - margin.top - margin.bottom

    const xMax = d3.max(sorted, d => d.value) || 1
    const xScale = d3.scaleLinear().domain([0, xMax * 1.1]).range([0, innerW])
    const yScale = d3.scaleBand().domain(sorted.map(d => d.label)).range([0, innerH]).padding(0.25)

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

    g.selectAll<SVGRectElement, { label: string; value: number; color?: string }>('rect')
      .data(sorted)
      .join('rect')
      .attr('y', d => yScale(d.label)!)
      .attr('height', yScale.bandwidth())
      .attr('x', 0)
      .attr('width', 0)
      .attr('fill', d => typeof barColor === 'function' ? (barColor as (d: { label: string; value: number; color?: string }) => string)(d) : barColor)
      .attr('rx', 3)
      .attr('ry', 3)
      .transition()
      .duration(600)
      .delay((_, i) => i * 50)
      .attr('width', d => xScale(d.value))

    g.selectAll('.bar-label')
      .data(sorted)
      .join('text')
      .attr('class', 'bar-label')
      .attr('y', d => yScale(d.label)! + yScale.bandwidth() / 2)
      .attr('x', -6)
      .attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle')
      .attr('fill', 'var(--text)')
      .attr('font-size', '12px')
      .attr('font-weight', '500')
      .text(d => d.label.length > 18 ? d.label.slice(0, 16) + '…' : d.label)

    g.selectAll('.bar-value')
      .data(sorted)
      .join('text')
      .attr('class', 'bar-value')
      .attr('y', d => yScale(d.label)! + yScale.bandwidth() / 2)
      .attr('x', d => xScale(d.value) + 6)
      .attr('dominant-baseline', 'middle')
      .attr('fill', 'var(--text-dim)')
      .attr('font-size', '11px')
      .text(d => xLabel(d.value))

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(5).tickFormat(d => xLabel(d as number)))
      .selectAll('text')
      .attr('fill', 'var(--text-dim)')
      .attr('font-size', '10px')

    svg.attr('height', h)
  }, [dims, sorted, xLabel, barColor])

  return (
    <div ref={ref} className="ip-chart-wrap">
      <svg ref={svgRef} className="ip-chart-svg" />
    </div>
  )
}

function DonutChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const dims = useDimensions(ref)
  const total = data.reduce((s, d) => s + d.value, 0)

  useEffect(() => {
    if (!svgRef.current || dims.width === 0) return
    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const size = Math.min(dims.width, 350)
    const radius = size / 2 - 40
    const cx = dims.width / 2
    const cy = size / 2

    svg.attr('viewBox', `0 0 ${dims.width} ${size}`)

    const pie = d3.pie<{ label: string; value: number; color: string }>()
      .value(d => d.value)
      .sort(null)

    const arc = d3.arc<d3.PieArcDatum<{ label: string; value: number; color: string }>>()
      .innerRadius(radius * 0.55)
      .outerRadius(radius)

    const g = svg.append('g').attr('transform', `translate(${cx},${cy})`)

    g.selectAll('path')
      .data(pie(data))
      .join('path')
      .attr('d', arc)
      .attr('fill', d => d.data.color)
      .attr('stroke', 'var(--bg-card)')
      .attr('stroke-width', '2')
      .attr('opacity', 0)
      .transition()
      .duration(600)
      .delay((_, i) => i * 80)
      .attr('opacity', 1)

    // Center text
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.3em')
      .attr('fill', 'var(--text)')
      .attr('font-size', '24px')
      .attr('font-weight', '700')
      .text(total.toLocaleString())

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.2em')
      .attr('fill', 'var(--text-dim)')
      .attr('font-size', '11px')
      .text('total deaths')

    // Legend
    const legendG = svg.append('g')
      .attr('transform', `translate(0, ${size + 8})`)

    const legendItems = data.filter(d => d.value > 0)
    const cols = 2
    const itemH = 22
    const legW = dims.width / cols

    legendItems.forEach((d, i) => {
      const col = i % cols
      const row = Math.floor(i / cols)
      const lg = legendG.append('g').attr('transform', `translate(${col * legW + 12}, ${row * itemH})`)
      lg.append('rect').attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', d.color)
      lg.append('text')
        .attr('x', 16).attr('y', 9)
        .attr('fill', 'var(--text-mid)')
        .attr('font-size', '11px')
        .text(`${d.label}: ${d.value.toLocaleString()}`)
    })
  }, [dims, data, total])

  return (
    <div ref={ref} className="ip-chart-wrap">
      <svg ref={svgRef} className="ip-chart-svg donut" />
    </div>
  )
}

function GroupedBarChart({ data, keys, colors, xLabel }: {
  data: Array<Record<string, string | number>>
  keys: string[]
  colors: string[]
  xLabel: (v: number) => string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const dims = useDimensions(ref)

  useEffect(() => {
    if (!svgRef.current || dims.width === 0) return
    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const margin = { top: 20, right: 20, bottom: 40, left: 100 }
    const w = dims.width
    const h = Math.max(250, data.length * 50 + margin.top + margin.bottom)
    svg.attr('viewBox', `0 0 ${w} ${h}`)

    const innerW = w - margin.left - margin.right
    const innerH = h - margin.top - margin.bottom

    const typedData = data as Array<Record<string, string | number>>
    const maxVal = d3.max(typedData, d => d3.max(keys.map(k => Number(d[k]) || 0))) || 1
    const xScale = d3.scaleLinear().domain([0, maxVal * 1.1]).range([0, innerW])
    const yScale = d3.scaleBand().domain(typedData.map(d => String(d.label))).range([0, innerH]).padding(0.2)

    const groupScale = d3.scaleBand().domain(keys).range([0, yScale.bandwidth()]).padding(0.1)

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

    typedData.forEach((d, i) => {
      keys.forEach((key, ki) => {
        const val = Number(d[key]) || 0
        g.append('rect')
          .attr('y', (yScale(String(d.label)) || 0) + (groupScale(key) || 0))
          .attr('height', groupScale.bandwidth())
          .attr('x', 0)
          .attr('width', 0)
          .attr('fill', colors[ki])
          .attr('rx', 2)
          .attr('ry', 2)
          .transition()
          .duration(500)
          .delay(i * 40 + ki * 20)
          .attr('width', xScale(val))
      })
    })

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(5).tickFormat(d => xLabel(d as number)))
      .selectAll('text').attr('fill', 'var(--text-dim)').attr('font-size', '10px')

    g.selectAll<SVGTextElement, Record<string, string | number>>('.group-label')
      .data(typedData)
      .join('text')
      .attr('class', 'group-label')
      .attr('y', d => (yScale(String(d.label)) || 0) + yScale.bandwidth() / 2)
      .attr('x', -6)
      .attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle')
      .attr('fill', 'var(--text)')
      .attr('font-size', '11px')
      .attr('font-weight', '500')
      .text(d => String(d.label))

    // Legend
    const legendG = svg.append('g').attr('transform', `translate(${margin.left}, 6)`)
    keys.forEach((key, i) => {
      const lg = legendG.append('g').attr('transform', `translate(${i * 120}, 0)`)
      lg.append('rect').attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', colors[i])
      lg.append('text').attr('x', 16).attr('y', 9).attr('fill', 'var(--text-dim)').attr('font-size', '10px').text(key)
    })

    svg.attr('height', h)
  }, [dims, data, keys, colors, xLabel])

  return (
    <div ref={ref} className="ip-chart-wrap">
      <svg ref={svgRef} className="ip-chart-svg" />
    </div>
  )
}

export default function InsightsPage() {
  const { lang } = useLanguage()
  const [tab, setTab] = useState<Tab>('destinations')

  const countryMetrics = getCountryMetrics()
  const remittanceData = getRemittanceCosts()
  const deathRates = getDeathRatePer1000()
  const causes = getAggregatedDeathsByCause()
  const approvalCompare = getApprovalComparison()

  const destinationsChart = countryMetrics
    .filter(d => d.approvals > 0)
    .sort((a, b) => b.approvals - a.approvals)
    .slice(0, 15)
    .map(d => ({ label: d.name, value: d.approvals, color: COUNTRY_COLORS[d.name] || '#555' }))

  const deathRateChart = deathRates
    .filter(d => d.deaths >= 5)
    .slice(0, 15)
    .map(d => ({ label: d.country, value: d.ratePer1000, color: d.ratePer1000 > 100 ? '#E24B4A' : d.ratePer1000 > 50 ? '#F9A825' : '#5A9E3E' }))

  const causeChart = causes
    .slice(0, 8)
    .map(d => ({ label: d.cause, value: d.deaths, color: CAUSE_COLORS[d.cause] || '#90A4AE' }))

  const remittanceChart = remittanceData
    .map(d => ({ label: d.sendingCountry, value: d.avgCostPct, color: d.avgCostPct < 3 ? '#2E7D32' : d.avgCostPct < 5 ? '#F9A825' : '#E24B4A' }))

  const approvalTrendData = approvalCompare
    .slice(0, 10)
    .map(d => ({ label: d.country, '2022-23': d.year2023, '2023-24': d.year2024 }))

  const [selectedCountry, setSelectedCountry] = useState(countryMetrics[0]?.name || '')
  const deathsByCountryData = selectedCountry ? getDeathsByCountry(selectedCountry) : []
  const causeByCountry = deathsByCountryData.map(d => ({
    label: d.cause,
    value: d.count,
    color: CAUSE_COLORS[d.cause] || '#90A4AE',
  }))

  return (
    <div className="insights-page">
      <AppHeader current="insights" />
      <main className="insights-main">
        <div className="insights-inner">
          <div className="ip-header">
            <div>
              <h2 className="ip-title">{lang === 'ne' ? 'डेटा अन्तर्दृष्टि' : 'Data Insights'}</h2>
              <p className="ip-subtitle">
                {lang === 'ne'
                  ? 'हाम्रो डेटासेटबाट वास्तविक समय विश्लेषण, कामदार स्वीकृति, मृत्यु दर, रेमिट्यान्स लागत, र प्रवृत्तिहरू'
                  : 'Real-time analysis from our datasets: worker approvals, death rates, remittance costs, and trends'}
              </p>
            </div>
          </div>

          {/* Tab navigation */}
          <div className="ip-tabs">
            {TAB_INFO.map(ti => (
              <button
                key={ti.key}
                className={`ip-tab${tab === ti.key ? ' active' : ''}`}
                onClick={() => setTab(ti.key)}
              >
                {lang === 'ne' ? ti.labelNp : ti.labelEn}
              </button>
            ))}
          </div>

          <div className="ip-content">
            {/* ── Tab 1: Top Destinations ── */}
            {tab === 'destinations' && (
              <div className="ip-section">
                <div className="ip-section-header">
                  <h3>{lang === 'ne' ? 'शीर्ष १५ गन्तव्य देशहरू (स्वीकृति अनुसार)' : 'Top 15 Destination Countries (by Approvals)'}</h3>
                  <p className="ip-section-desc">
                    {lang === 'ne'
                      ? '२०२३-२४ मा DoFE मार्फत स्वीकृत कामदारहरूको संख्या। ठूलो संख्याले स्थापित कोरिडोर र राम्रो पूर्वाधार जनाउँछ।'
                      : 'Number of workers approved through DoFE in 2023-24. Higher volumes indicate established corridors and better infrastructure.'}
                  </p>
                </div>
                <BarChart
                  data={destinationsChart}
                  xLabel={v => v.toLocaleString()}
                  barColor={d => d.color!}
                />
                <div className="ip-insight">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign:'middle',marginRight:4}}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><strong>{lang === 'ne' ? 'मुख्य निष्कर्ष' : 'Key Insight'}:</strong>{' '}
                  {lang === 'ne'
                    ? `${destinationsChart[0]?.label || ''} सबैभन्दा धेरै कामदार स्वीकृति भएको गन्तव्य हो। यसले ठूलो मात्रामा रोजगारीको माग र स्थापित श्रम कोरिडोर जनाउँछ।`
                    : `${destinationsChart[0]?.label || ''} is the top destination by worker approvals, indicating high labor demand and an established migration corridor.`}
                </div>
              </div>
            )}

            {/* ── Tab 2: Death Risk ── */}
            {tab === 'deaths' && (
              <div className="ip-section">
                <div className="ip-section-header">
                  <h3>{lang === 'ne' ? 'प्रति १,००० कामदार मृत्यु दर' : 'Death Rate per 1,000 Workers'}</h3>
                  <p className="ip-section-desc">
                    {lang === 'ne'
                      ? 'प्रति हजार स्वीकृत कामदारमा मृत्युको संख्या, यो सबैभन्दा महत्त्वपूर्ण जोखिम मेट्रिक हो। उच्च दर = खतरनाक गन्तव्य।'
                      : 'The number of deaths per thousand approved workers, the most important risk metric. Higher rates = more dangerous destinations.'}
                  </p>
                </div>
                <BarChart
                  data={deathRateChart}
                  xLabel={v => `${v}/1k`}
                  barColor={d => d.color!}
                />
                <div className="ip-insight">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign:'middle',marginRight:4}}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><strong>{lang === 'ne' ? 'मुख्य निष्कर्ष' : 'Key Insight'}:</strong>{' '}
                  {lang === 'ne'
                    ? `${deathRateChart[0]?.label || ''} मा प्रति १,००० कामदारमा ${deathRateChart[0]?.value || 0} मृत्यु, जुन सबैभन्दा उच्च हो। वैकल्पिक सुरक्षित गन्तव्यहरू विचार गर्नुहोस्।`
                    : `${deathRateChart[0]?.label || ''} has ${deathRateChart[0]?.value || 0} deaths per 1,000 workers, the highest rate. Consider safer alternatives.`}
                </div>
              </div>
            )}

            {/* ── Tab 3: Death Causes ── */}
            {tab === 'causes' && (
              <div className="ip-section">
                <div className="ip-section-header">
                  <h3>{lang === 'ne' ? 'कामदार मृत्यु कारण विश्लेषण (२०२१-२२)' : 'Worker Death Cause Analysis (2021-22)'}</h3>
                  <p className="ip-section-desc">
                    {lang === 'ne'
                      ? 'गन्तव्य देश अनुसार मृत्युको कारण विभाजन। माथिको पाई चार्टले कुल मृत्यु देखाउँछ, तल प्रति देश विवरण।'
                      : 'Death cause breakdown by destination. The donut shows aggregated totals, below is per-country detail.'}
                  </p>
                </div>
                <div className="ip-donut-row">
                  <div className="ip-donut-col">
                    <h4 className="ip-chart-title">{lang === 'ne' ? 'सबै गन्तव्य (एकीकृत)' : 'All Destinations (Aggregated)'}</h4>
                    <DonutChart data={causeChart} />
                  </div>
                  <div className="ip-donut-col">
                    <h4 className="ip-chart-title">
                      {lang === 'ne' ? 'देश चयन गर्नुहोस्' : 'Select a Country'}
                    </h4>
                    <select
                      className="ip-country-select"
                      value={selectedCountry}
                      onChange={e => setSelectedCountry(e.target.value)}
                    >
                      {countryMetrics.filter(c => c.deaths > 0).map(c => (
                        <option key={c.name} value={c.name}>{c.name} ({c.deaths} deaths)</option>
                      ))}
                    </select>
                    {causeByCountry.length > 0 && (
                      <DonutChart data={causeByCountry} />
                    )}
                  </div>
                </div>
                <div className="ip-insight">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign:'middle',marginRight:4}}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><strong>{lang === 'ne' ? 'मुख्य निष्कर्ष' : 'Key Insight'}:</strong>{' '}
                  {lang === 'ne'
                    ? `"${causeChart[0]?.label}" सबैभन्दा सामान्य मृत्युको कारण हो (${causeChart[0]?.value} मृत्यु)। प्राकृतिक कारण र ट्राफिक दुर्घटनाहरू पनि प्रमुख छन्, जसले कामको सुरक्षा र स्वास्थ्य सेवामा ध्यान दिन आवश्यक छ।`
                    : `"${causeChart[0]?.label}" is the most common cause of death (${causeChart[0]?.value} deaths). Natural causes and traffic accidents are also significant, highlighting the need for workplace safety and healthcare access.`}
                </div>
              </div>
            )}

            {/* ── Tab 4: Remittance Cost ── */}
            {tab === 'remittance' && (
              <div className="ip-section">
                <div className="ip-section-header">
                  <h3>{lang === 'ne' ? 'नेपाल रेमिट्यान्स कोरिडोर लागत तुलना' : 'Nepal Remittance Corridor Cost Comparison'}</h3>
                  <p className="ip-section-desc">
                    {lang === 'ne'
                      ? `$200 नेपाल पठाउँदा लाग्ने औसत शुल्क (विश्व बैंक, ${remittanceData[0]?.period ?? ''} सम्मको डेटा)। हरियो = सस्तो, रातो = महँगो।`
                      : `Average fee to send $200 to Nepal (World Bank Remittance Prices Worldwide, ${remittanceData[0]?.period ?? ''}). Green = cheapest, red = most expensive.`}
                  </p>
                </div>
                <BarChart
                  data={remittanceChart}
                  xLabel={v => `${v}%`}
                  barColor={d => d.color!}
                />
                <div className="ip-insight">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign:'middle',marginRight:4}}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><strong>{lang === 'ne' ? 'मुख्य निष्कर्ष' : 'Key Insight'}:</strong>{' '}
                  {lang === 'ne'
                    ? `${remittanceChart[0]?.label || ''} बाट नेपाल पैसा पठाउन सबैभन्दा सस्तो छ (${remittanceChart[0]?.value}%)। ${remittanceChart[remittanceChart.length - 1]?.label || ''} बाट पठाउनु सबैभन्दा महँगो छ (${remittanceChart[remittanceChart.length - 1]?.value}%)।`
                    : `Sending money from ${remittanceChart[0]?.label || ''} is cheapest on average (${remittanceChart[0]?.value}%). ${remittanceChart[remittanceChart.length - 1]?.label || ''} is the most expensive (${remittanceChart[remittanceChart.length - 1]?.value}%). Cheapest single providers: ${[...remittanceData].sort((x, y) => x.cheapest.costPct - y.cheapest.costPct).slice(0, 3).map(r => `${r.cheapest.firm} from ${r.sendingCountry} (${r.cheapest.costPct}%)`).join(', ')}.`}
                </div>
              </div>
            )}

            {/* ── Tab 5: Yearly Trends ── */}
            {tab === 'trends' && (
              <div className="ip-section">
                <div className="ip-section-header">
                  <h3>{lang === 'ne' ? 'स्वीकृति तुलना: २०२२-२३ बनाम २०२३-२४' : 'Approval Comparison: 2022-23 vs 2023-24'}</h3>
                  <p className="ip-section-desc">
                    {lang === 'ne'
                      ? 'शीर्ष गन्तव्यहरूमा कामदार स्वीकृतिको वर्ष-दर-वर्ष तुलना। नीलो = २०२२-२३, सुन्तला = २०२३-२४।'
                      : 'Year-over-year comparison of worker approvals across top destinations. Blue = 2022-23, Orange = 2023-24.'}
                  </p>
                </div>
                <GroupedBarChart
                  data={approvalTrendData}
                  keys={['2022-23', '2023-24']}
                  colors={['#42A5F5', '#FFA726']}
                  xLabel={v => v.toLocaleString()}
                />
                <div className="ip-insight">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign:'middle',marginRight:4}}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><strong>{lang === 'ne' ? 'मुख्य निष्कर्ष' : 'Key Insight'}:</strong>{' '}
                  {lang === 'ne'
                    ? `धेरै गन्तव्यहरूमा स्वीकृतिमा परिवर्तन देखिन्छ। केही बढेको र केही घटेको। यसले बदलिंदै श्रम बजार र नीति प्रभावलाई संकेत गर्छ।`
                    : `Most destinations show changes in approval volumes, some growing, some declining. This indicates shifting labor market conditions and policy impacts.`}
                </div>
              </div>
            )}
          </div>

          <div className="ip-footer">
            <p>
              {lang === 'ne'
                ? 'डेटा स्रोतहरू: DoFE, ILO, विश्व बैंक, UCDP · अन्तिम अद्यावधिक: २०२६'
                : 'Data Sources: DoFE, ILO, World Bank, UCDP · Last updated: 2026'}
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
