import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import { getCountryMetrics } from './data/loadData'
import type { CountryMetric } from './data/loadData'
import './WorldMapDashboard.css'

interface Props {
  width?: number
  height?: number
}

const NEPAL: [number, number] = [84.124, 28.3949]
const NEPAL_LABEL = { lng: 84.124, lat: 28.3949, name: 'Nepal', deaths: 0, approvals: 0, returnees: 0, score: 0, code: 'NP' }

const METRICS: { key: keyof CountryMetric | 'all'; labelEn: string; labelNp: string; unit: string }[] = [
  { key: 'all',       labelEn: 'All Metrics',             labelNp: 'सबै मेट्रिक्स',     unit: '' },
  { key: 'deaths',     labelEn: 'Worker Deaths',          labelNp: 'कामदार मृत्यु',     unit: 'deaths' },
  { key: 'approvals',  labelEn: 'Worker Approvals',        labelNp: 'कामदार स्वीकृति',   unit: 'approved' },
  { key: 'returnees',  labelEn: 'Returnees',               labelNp: 'फर्किएका कामदार',   unit: 'returned' },
  { key: 'score',      labelEn: 'Safety Score',            labelNp: 'सुरक्षा स्कोर',     unit: '/100' },
]

function metricColor(key: keyof CountryMetric | 'all'): string {
  switch (key) {
    case 'deaths':    return '#E24B4A'
    case 'approvals': return '#185FA5'
    case 'returnees': return '#D4A04A'
    case 'score':     return '#5A9E3E'
    default:          return '#888'
  }
}

const ALL_KEYS: (keyof CountryMetric)[] = ['deaths', 'approvals', 'returnees', 'score']

const ALL_OFFSETS = [
  { dx: 0, dy: -12 },
  { dx: 12, dy: 0 },
  { dx: 0, dy: 12 },
  { dx: -12, dy: 0 },
]

export default function WorldMapDashboard({ width: explicitWidth, height: explicitHeight }: Props) {
  const mapLayerRef = useRef<SVGGElement>(null)
  const markerGroupRef = useRef<SVGGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const [size, setSize] = useState({ width: explicitWidth ?? 800, height: explicitHeight ?? 500 })
  const [topoData, setTopoData] = useState<Topology | null>(null)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [activeMetric, setActiveMetric] = useState<keyof CountryMetric | 'all'>('all')
  const [showDropdown, setShowDropdown] = useState(false)
  const [tooltip, setTooltip] = useState<{ name: string; lines: { label: string; value: string; color: string }[]; x: number; y: number } | null>(null)

  const countries = getCountryMetrics()

  useEffect(() => {
    if (explicitWidth && explicitHeight) return
    const container = containerRef.current
    if (!container) return
    const ro = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        if (width > 0 && height > 0) setSize({ width, height })
      }
    })
    ro.observe(container)
    return () => ro.disconnect()
  }, [explicitWidth, explicitHeight])

  useEffect(() => {
    let cancelled = false
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((data: Topology) => { if (!cancelled) { setTopoData(data); setLoadState('ready') } })
      .catch(() => { if (!cancelled) setLoadState('error') })
    return () => { cancelled = true }
  }, [])

  const { width, height } = size

  useEffect(() => {
    const g = mapLayerRef.current
    if (!g || !topoData) return
    const projection = d3.geoNaturalEarth1().scale(width / 5.6).translate([width / 2, height / 1.55])
    const path = d3.geoPath().projection(projection)
    g.innerHTML = ''
    const countriesGeo = feature(topoData, topoData.objects.countries)
    const features = (countriesGeo as GeoJSON.FeatureCollection).features
    for (const country of features) {
      const d = path(country)
      if (!d) continue
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      p.setAttribute('d', d)
      p.setAttribute('fill', '#242220')
      p.setAttribute('stroke', '#3a3732')
      p.setAttribute('stroke-width', '0.5')
      g.appendChild(p)
    }
  }, [topoData, size])

  const projection = d3.geoNaturalEarth1().scale(width / 5.6).translate([width / 2, height / 1.55])
  const [nx, ny] = projection([NEPAL[0], NEPAL[1]]) ?? [0, 0]

  const allMarkers = [...countries, NEPAL_LABEL]

  const allMaxVals: Record<string, number> = {}
  for (const k of ALL_KEYS) {
    allMaxVals[k] = Math.max(...allMarkers.map(c => c[k] as number), 1)
  }

  const isAll = activeMetric === 'all'
  const activeMeta = METRICS.find(m => m.key === activeMetric)!

  const metricLabel = (key: keyof CountryMetric | 'all'): string => {
    switch (key) {
      case 'deaths': return 'Deaths'
      case 'approvals': return 'Approvals'
      case 'returnees': return 'Returnees'
      case 'score': return 'Safety Score'
      case 'all': return 'All Metrics'
      default: return ''
    }
  }

  return (
    <div ref={containerRef} className="wmd-container">
      <svg
        className="wmd-svg"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        width={width}
        height={height}
      >
        <g ref={mapLayerRef} data-map-layer="" />

        <g ref={markerGroupRef}>
          {allMarkers.map(c => {
            if (c.name === 'Nepal') return null

            const pt = projection([c.lng, c.lat])
            if (!pt) return null
            const [cx, cy] = pt

            if (isAll) {
              const vals = ALL_KEYS.map(k => ({ key: k, val: c[k] as number }))
              const hasData = vals.some(v => v.val > 0)
              if (!hasData) return null

              return (
                <g
                  key={c.name}
                  transform={`translate(${cx},${cy})`}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={e => {
                    const rect = containerRef.current?.getBoundingClientRect()
                    if (!rect) return
                    const v = vals.map(v => ({
                      label: METRICS.find(m => m.key === v.key)!.labelEn,
                      value: v.key === 'score' ? `${v.val}/100` : v.val.toLocaleString(),
                      color: metricColor(v.key),
                    }))
                    setTooltip({
                      name: c.name,
                      lines: v,
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top - 10,
                    })
                  }}
                  onMouseLeave={() => setTooltip(null)}
                >
                  {vals.map((v, i) => {
                    const radius = v.key === 'score' ? Math.max(2, v.val / 14) : Math.max(2, (v.val / allMaxVals[v.key]) * 10)
                    if (radius < 2.5 && v.val === 0) return null
                    return (
                      <circle
                        key={v.key}
                        cx={ALL_OFFSETS[i].dx}
                        cy={ALL_OFFSETS[i].dy}
                        r={Math.min(radius, 10)}
                        fill={metricColor(v.key)}
                        fillOpacity="0.7"
                        stroke={metricColor(v.key)}
                        strokeWidth="1"
                      />
                    )
                  })}
                </g>
              )
            }

            const val = c[activeMetric] as number
            if (val === 0 && activeMetric !== 'score') return null

            const radius = activeMetric === 'score'
              ? Math.max(3, val / 10)
              : Math.max(3, (val / allMaxVals[activeMetric]) * 22)

            return (
              <g
                key={c.name}
                transform={`translate(${cx},${cy})`}
                style={{ cursor: 'pointer' }}
                onMouseEnter={e => {
                  const rect = containerRef.current?.getBoundingClientRect()
                  if (!rect) return
                  setTooltip({
                    name: c.name,
                    lines: [{ label: activeMeta.labelEn, value: activeMetric === 'score' ? `${val}/100` : val.toLocaleString(), color: metricColor(activeMetric) }],
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top - 10,
                  })
                }}
                onMouseLeave={() => setTooltip(null)}
              >
                <circle
                  cx={0} cy={0} r={radius}
                  fill={metricColor(activeMetric)}
                  fillOpacity="0.55"
                  stroke={metricColor(activeMetric)}
                  strokeWidth="1.5"
                />
                <circle
                  cx={0} cy={0} r={radius}
                  fill="none"
                  stroke={metricColor(activeMetric)}
                  strokeWidth="1.5"
                  opacity="0.25"
                  style={{ animation: 'wmd-pulse 2s infinite' }}
                />
              </g>
            )
          })}

          <g transform={`translate(${nx},${ny})`}>
            <circle cx={0} cy={0} r={5} fill="#D4A04A" />
            <circle cx={0} cy={0} r={10} fill="none" stroke="#D4A04A" strokeWidth="1.5" opacity="0.35" />
          </g>
        </g>
      </svg>

      {loadState === 'loading' && <div className="wmd-loading">Loading map data…</div>}
      {loadState === 'error' && <div className="wmd-loading">Could not load map data.</div>}

      <div className={`wmd-controls${showDropdown ? ' open' : ''}`}>
        <div className="wmd-dropdown" onClick={() => setShowDropdown(!showDropdown)}>
          <div className="wmd-dropdown-label">
            {metricLabel(activeMetric)}
            <svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M1 1l4 4 4-4" />
            </svg>
          </div>
          {showDropdown && (
            <div className="wmd-dropdown-menu">
              {METRICS.map(m => (
                <div
                  key={m.key}
                  className={`wmd-dropdown-item${activeMetric === m.key ? ' active' : ''}`}
                  onClick={e => { e.stopPropagation(); setActiveMetric(m.key); setShowDropdown(false) }}
                >
                  {m.key !== 'all' && <span className="wmd-dot" style={{ background: metricColor(m.key) }} />}
                  {m.key === 'all' && (
                    <span className="wmd-dots-group">
                      <span className="wmd-dot" style={{ background: metricColor('deaths') }} />
                      <span className="wmd-dot" style={{ background: metricColor('approvals') }} />
                      <span className="wmd-dot" style={{ background: metricColor('returnees') }} />
                      <span className="wmd-dot" style={{ background: metricColor('score') }} />
                    </span>
                  )}
                  {m.labelEn}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {tooltip && (
        <div className="wmd-tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
          <strong>{tooltip.name}</strong>
          {tooltip.lines.map((l, i) => (
            <span key={i} style={{ color: l.color }}>{l.label}: <strong>{l.value}</strong></span>
          ))}
        </div>
      )}
    </div>
  )
}
