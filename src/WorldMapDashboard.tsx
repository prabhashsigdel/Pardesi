import { useEffect, useRef, useState } from 'react'
import { geoEquirectangular, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import { getCountryMetrics } from './data/loadData'
import type { CountryMetric } from './data/loadData'
import type { Topology, GeometryCollection } from 'topojson-specification'
import type { FeatureCollection } from 'geojson'
import './WorldMapDashboard.css'

// ── Types ──────────────────────────────────────────────────────────────────

interface Props {
  width?: number
  height?: number
}

// ── Constants ──────────────────────────────────────────────────────────────

const NEPAL: [number, number] = [84.124, 28.3949]
const VB_W = 1000
const VB_H = 500

const METRICS: { key: keyof CountryMetric | 'all'; labelEn: string }[] = [
  { key: 'all',           labelEn: 'All Metrics' },
  { key: 'deaths',        labelEn: 'Worker Deaths' },
  { key: 'approvals',     labelEn: 'Worker Approvals' },
  { key: 'returnees',     labelEn: 'Returnees' },
  { key: 'score',         labelEn: 'Safety Score' },
  { key: 'costOfLivingIndex', labelEn: 'Cost of Living' },
]

const METRIC_COLORS: Record<string, string> = {
  deaths:    '#E24B4A',
  approvals: '#4A90D9',
  returnees: '#D4A04A',
  score:     '#5A9E3E',
  costOfLivingIndex: '#9B59B6',
  all:       '#4A90D9',
}

// ── Metric keys ──
const ALL_KEYS: (keyof CountryMetric)[] = ['deaths', 'approvals', 'returnees', 'score']

// ── Projection (fixed to viewBox) ──────────────────────────────────────────

const projection = geoEquirectangular()
  .fitSize([VB_W, VB_H], { type: 'Sphere' })

const pathGen = geoPath(projection)

function projectPoint(lon: number, lat: number): [number, number] {
  const p = projection([lon, lat])
  return p ? [p[0], p[1]] : [0, 0]
}

// ── Helpers ────────────────────────────────────────────────────────────────

function metricLabel(key: keyof CountryMetric | 'all'): string {
  return METRICS.find(m => m.key === key)?.labelEn ?? ''
}

/** Fill color from ratio 0-1, dark background friendly */
function darkFill(hex: string, ratio: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const intensity = 0.08 + ratio * 0.55
  return `rgba(${r},${g},${b},${intensity})`
}

// ── Component ──────────────────────────────────────────────────────────────

export default function WorldMapDashboard({ width: explicitWidth, height: explicitHeight }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [, forceRender] = useState(0)
  const [activeMetric, setActiveMetric] = useState<keyof CountryMetric | 'all'>('all')
  const [showDropdown, setShowDropdown] = useState(false)
  const [tooltip, setTooltip] = useState<{
    name: string; lines: { label: string; value: string; color: string }[]; x: number; y: number
  } | null>(null)
  const [pinnedTooltip, setPinnedTooltip] = useState<boolean>(false)
  const [countryPaths, setCountryPaths] = useState<{ id: string; d: string; name: string }[]>([])
  const [mapLoaded, setMapLoaded] = useState(false)
  const [mapError, setMapError] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  const countries = getCountryMetrics()

  // ── Resize ──
  useEffect(() => {
    if (explicitWidth && explicitHeight) return
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => forceRender(n => n + 1))
    ro.observe(el)
    return () => ro.disconnect()
  }, [explicitWidth, explicitHeight])

  // ── Load world topology ──
  useEffect(() => {
    let cancelled = false
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((topo: Topology) => {
        if (cancelled) return
        try {
          const feats = feature(topo, topo.objects.countries as GeometryCollection) as unknown as FeatureCollection
          const paths = feats.features
            .map(f => {
              const d = pathGen(f as any)
              return d ? {
                id: String(f.id ?? ''),
                d,
                name: ((f.properties?.name as string) || String(f.id ?? '')),
              } : null
            })
            .filter((p): p is NonNullable<typeof p> => p !== null)
          setCountryPaths(paths)
          setMapLoaded(true)
        } catch (err) {
          console.error('Map decode error:', err)
          setMapError(true)
        }
      })
      .catch(err => {
        if (!cancelled) {
          console.error('Map fetch error:', err)
          setMapError(true)
        }
      })
    return () => { cancelled = true }
  }, [])

  const [nx, ny] = projectPoint(NEPAL[0], NEPAL[1])
  const isAll = activeMetric === 'all'

  const metricKeys: (keyof CountryMetric)[] = ['deaths', 'approvals', 'returnees', 'score', 'costOfLivingIndex']
  const maxVals: Record<string, number> = {}
  for (const k of metricKeys) {
    maxVals[k] = Math.max(...countries.map(c => {
      const v = c[k]
      return typeof v === 'number' ? v : 0
    }), 1)
  }

  // ── Country name-to-metric lookup ──
  const metricByCountry: Record<string, CountryMetric> = {}
  for (const c of countries) {
    metricByCountry[c.name] = c
  }

  // ── Search ──
  const searchResults = searchQuery.trim().length >= 1
    ? countries
        .filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
        .slice(0, 8)
    : []

  // Close search on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearch(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function selectCountry(c: CountryMetric) {
    setSearchQuery(c.name)
    setShowSearch(false)
    // Pin the tooltip on this country
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const [px, py] = projectPoint(c.lng, c.lat)
    setTooltip({
      name: c.name,
      lines: buildTooltipLines(c),
      x: px,
      y: py - 20,
    })
    setPinnedTooltip(true)
  }

  // ── Tooltip helpers ──
  function buildTooltipLines(c: CountryMetric | null) {
    if (!c) {
      return [{ label: 'Status', value: 'No data available', color: 'rgba(255,255,255,0.35)' }]
    }
    if (isAll) {
      return ALL_KEYS.map(k => ({
        label: metricLabel(k),
        value: k === 'score' ? `${c.score}/100` : (c[k] as number).toLocaleString(),
        color: METRIC_COLORS[k],
      }))
    }
    return [{
      label: metricLabel(activeMetric),
      value: activeMetric === 'score'
        ? `${c.score}/100`
        : (c[activeMetric] as number).toLocaleString(),
      color: METRIC_COLORS[activeMetric],
    }]
  }

  function showTooltip(e: React.MouseEvent | React.TouchEvent, c: CountryMetric | null, countryName: string) {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    setTooltip({
      name: c?.name || countryName,
      lines: buildTooltipLines(c),
      x: clientX - rect.left,
      y: clientY - rect.top - 10,
    })
  }

  function handleCountryClick(c: CountryMetric | null, countryName: string) {
    // Toggle pin on repeated clicks
    if (pinnedTooltip && tooltip?.name === (c?.name || countryName)) {
      setPinnedTooltip(false)
      setTooltip(null)
      return
    }
    // On click, pin the tooltip so it stays visible (for mobile)
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    if (c) {
      const [px, py] = projectPoint(c.lng, c.lat)
      setTooltip({
        name: c.name,
        lines: buildTooltipLines(c),
        x: px,
        y: py - 20,
      })
    } else {
      setTooltip({
        name: countryName,
        lines: buildTooltipLines(null),
        x: rect.width / 2,
        y: rect.height / 2 - 20,
      })
    }
    setPinnedTooltip(true)
  }

  // ── Render ──
  return (
    <div ref={containerRef} className="wmd-container">
      {!mapLoaded && !mapError && (
        <div className="wmd-loading">Loading map…</div>
      )}

      <svg
        className="wmd-svg"
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <defs>
          <radialGradient id="wmd-bg-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.025)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </radialGradient>
        </defs>

        {/* Ocean */}
        <rect x={0} y={0} width={VB_W} height={VB_H} fill="rgba(18,24,34,0.7)" />
        <rect x={0} y={0} width={VB_W} height={VB_H} fill="url(#wmd-bg-glow)" />

        {/* Graticule */}
        {[-120, -60, 0, 60, 120].map(lon => {
          const [x] = projectPoint(lon, 0)
          return <line key={`v${lon}`} x1={x} y1={0} x2={x} y2={VB_H} stroke="rgba(255,255,255,0.04)" strokeWidth={1} />
        })}
        {[-60, -30, 0, 30, 60].map(lat => {
          const [, y] = projectPoint(0, lat)
          return <line key={`h${lat}`} x1={0} y1={y} x2={VB_W} y2={y} stroke="rgba(255,255,255,0.04)" strokeWidth={1} />
        })}

        {/* ── Country paths (choropleth) ── */}
        {countryPaths.map(({ id, d, name }) => {
          const metric = metricByCountry[name]
          let fill = 'rgba(255,255,255,0.045)'
          let strokeColor = 'rgba(255,255,255,0.12)'
          let strokeW = 0.5
          let cls = 'wmd-country'

          if (metric) {
            if (isAll) {
              const has = ALL_KEYS.some(k => (metric[k] as number) > 0)
              if (has) {
                fill = 'rgba(74,144,217,0.18)'
                cls = 'wmd-country has-data'
              }
            } else {
              const val = metric[activeMetric] as number
              // Only color if there's actual data — require > 0 for numbers, 
              // and for 'score' only color countries with real DoFE data
              const hasRealData = metric.deaths > 0 || metric.approvals > 0 || metric.returnees > 0
              // For 'score', only color if the country has actual DoFE data (not default 60)
              // For other metrics (deaths/approvals/returnees/costOfLiving), color if value > 0
              const shouldColor = activeMetric === 'score' ? hasRealData : val > 0
              if (shouldColor) {
                const ratio = Math.min(val / (maxVals[activeMetric] || 1), 1)
                fill = darkFill(METRIC_COLORS[activeMetric], ratio)
                strokeColor = METRIC_COLORS[activeMetric]
                strokeW = 0.75
                cls = 'wmd-country has-data'
              }
            }
          }

          return (
            <path
              key={id || name}
              d={d}
              fill={fill}
              stroke={strokeColor}
              strokeWidth={strokeW}
              className={cls + (!metric ? ' wmd-no-data' : '') + (tooltip?.name === name && pinnedTooltip ? ' wmd-highlight' : '')}
              onMouseEnter={e => {
                setPinnedTooltip(false)
                showTooltip(e, metric || null, name)
              }}
              onMouseMove={e => {
                if (!pinnedTooltip) {
                  showTooltip(e, metric || null, name)
                }
              }}
              onMouseLeave={() => {
                if (!pinnedTooltip) setTooltip(null)
              }}
              onClick={() => {
                handleCountryClick(metric || null, name)
              }}
            />
          )
        })}

        {/* Nepal marker */}
        <g transform={`translate(${nx},${ny})`}>
          <circle r={5} fill="#D4A04A" />
          <circle r={10} fill="none" stroke="#D4A04A" strokeWidth={1.5} opacity={0.35} />
          <circle r={16} fill="none" stroke="#D4A04A" strokeWidth={0.75} opacity={0.15} />
          <text dy={-14} textAnchor="middle" fill="#D4A04A" fontSize={9} fontWeight={600}>Nepal</text>
        </g>

        {/* ── Color Legend ── */}
        {activeMetric !== 'all' && (
          <g transform="translate(16, 454)">
            <rect x={0} y={0} width={200} height={30} rx={8}
              fill="rgba(14,15,17,0.88)" stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
            {/* Gradient bar */}
            <defs>
              <linearGradient id="legend-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={darkFill(METRIC_COLORS[activeMetric], 0)} />
                <stop offset="100%" stopColor={METRIC_COLORS[activeMetric]} />
              </linearGradient>
            </defs>
            <rect x={12} y={7} width={120} height={6} rx={3} fill="url(#legend-grad)" />
            {/* Labels */}
            <text x={12} y={22} fill="rgba(255,255,255,0.4)" fontSize={8} fontWeight={500}>0</text>
            <text x={126} y={22} textAnchor="end" fill="rgba(255,255,255,0.4)" fontSize={8} fontWeight={500}>{maxVals[activeMetric].toLocaleString()}</text>
            <text x={146} y={16} fill="rgba(255,255,255,0.55)" fontSize={9} fontWeight={700}>{metricLabel(activeMetric)}</text>
          </g>
        )}

        {/* All-metric legend */}
        {activeMetric === 'all' && (
          <g transform="translate(16, 454)">
            <rect x={0} y={0} width={280} height={30} rx={8}
              fill="rgba(14,15,17,0.88)" stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
            {(() => {
              const badgeMeta: Record<string, { label: string; w: number }> = {
                deaths:    { label: 'DEATHS',    w: 55 },
                approvals: { label: 'APPROVALS', w: 68 },
                returnees: { label: 'RETURNEES', w: 72 },
                score:     { label: 'SCORE',     w: 50 },
              }
              let xOff = 10
              return ALL_KEYS.map(k => {
                const meta = badgeMeta[k]
                const el = (
                  <g key={k} transform={`translate(${xOff}, 8)`}>
                    <rect width={meta.w} height={14} rx={4} fill={`${METRIC_COLORS[k]}22`} stroke={METRIC_COLORS[k]} strokeWidth={0.75} />
                    <text x={meta.w / 2} y={11} textAnchor="middle" fill={METRIC_COLORS[k]} fontSize={7} fontWeight={700}>{meta.label}</text>
                  </g>
                )
                xOff += meta.w + 6
                return el
              })
            })()}
          </g>
        )}
      </svg>

      {/* ── Country Search ── */}
      <div ref={searchRef} className="wmd-search">
        <div className="wmd-search-input-wrap">
          <svg className="wmd-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            className="wmd-search-input"
            type="text"
            placeholder="Search country…"
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setShowSearch(true) }}
            onFocus={() => { if (searchQuery.trim()) setShowSearch(true) }}
          />
          {searchQuery && (
            <button className="wmd-search-clear" onClick={() => { setSearchQuery(''); setShowSearch(false); setPinnedTooltip(false); setTooltip(null) }}>
              ✕
            </button>
          )}
        </div>
        {showSearch && searchResults.length > 0 && (
          <div className="wmd-search-results">
            {searchResults.map(c => (
              <div
                key={c.name}
                className="wmd-search-item"
                onClick={() => selectCountry(c)}
              >
                <span className={`wmd-search-dot ${ALL_KEYS.some(k => (c[k] as number) > 0) ? 'has-data' : ''}`}
                  style={{ background: ALL_KEYS.some(k => (c[k] as number) > 0) ? METRIC_COLORS.all : 'rgba(255,255,255,0.15)' }} />
                <span className="wmd-search-name">{c.name}</span>
                <span className="wmd-search-code">{c.code}</span>
              </div>
            ))}
          </div>
        )}
        {showSearch && searchQuery.trim().length >= 1 && searchResults.length === 0 && (
          <div className="wmd-search-empty">No countries match</div>
        )}
      </div>

      {/* ── Controls ── */}
      <div className={`wmd-controls${showDropdown ? ' open' : ''}`}>
        <div className="wmd-dropdown" onClick={() => setShowDropdown(s => !s)}>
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
                  onClick={e => { e.stopPropagation(); setActiveMetric(m.key); setShowDropdown(false); setPinnedTooltip(false); setTooltip(null) }}
                >
                  {m.key === 'all' ? (
                    <span className="wmd-dots-group">
                      {(['deaths','approvals','returnees','score'] as const).map(k => (
                        <span key={k} className="wmd-dot" style={{ background: METRIC_COLORS[k] }} />
                      ))}
                    </span>
                  ) : (
                    <span className="wmd-dot" style={{ background: METRIC_COLORS[m.key] }} />
                  )}
                  {m.labelEn}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Tooltip ── */}
      {tooltip && (
        <div
          className={`wmd-tooltip${pinnedTooltip ? ' pinned' : ''}`}
          style={{ left: tooltip.x, top: tooltip.y }}
          onClick={() => { if (pinnedTooltip) { setPinnedTooltip(false); setTooltip(null) } }}
        >
          <strong>{tooltip.name}</strong>
          <div className="wmd-tooltip-lines">
            {tooltip.lines.map((l, i) => (
              <span key={i} className="wmd-tooltip-line" style={{ color: l.color }}>
                {l.label}: <strong>{l.value}</strong>
              </span>
            ))}
          </div>
          {pinnedTooltip && metricByCountry[tooltip.name] && (
            <a className="wmd-tooltip-link" href={`/country/${metricByCountry[tooltip.name].code}`} onClick={e => e.stopPropagation()}>
              View trends →
            </a>
          )}
          {pinnedTooltip && (
            <button className="wmd-tooltip-close" onClick={() => { setPinnedTooltip(false); setTooltip(null) }}>
              ✕
            </button>
          )}
        </div>
      )}
    </div>
  )
}
