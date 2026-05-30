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
  { key: 'all',       labelEn: 'All Metrics' },
  { key: 'deaths',    labelEn: 'Worker Deaths' },
  { key: 'approvals', labelEn: 'Worker Approvals' },
  { key: 'returnees', labelEn: 'Returnees' },
  { key: 'score',     labelEn: 'Safety Score' },
]

const METRIC_COLORS: Record<string, string> = {
  deaths:    '#E24B4A',
  approvals: '#4A90D9',
  returnees: '#D4A04A',
  score:     '#5A9E3E',
  all:       '#4A90D9',
}

const DOT_OFFSETS: Record<string, [number, number]> = {
  'Qatar':          [  0, -24 ],
  'UAE':            [ 18,  18 ],
  'Bahrain':        [-32,  -8 ],
  'Kuwait':         [ 28, -18 ],
  'Saudi Arabia':   [  0, -34 ],
  'Oman':           [ 30,   6 ],
  'South Korea':    [  0, -22 ],
  'Japan':          [  0,  22 ],
  'Lebanon':        [-22,  -8 ],
  'Jordan':         [-22,  22 ],
  'Cyprus':         [  0, -20 ],
  'Turkey':         [  0,  20 ],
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

// ── Component ──────────────────────────────────────────────────────────────

export default function WorldMapDashboard({ width: explicitWidth, height: explicitHeight }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [, forceRender] = useState(0)
  const [activeMetric, setActiveMetric] = useState<keyof CountryMetric | 'all'>('all')
  const [showDropdown, setShowDropdown] = useState(false)
  const [tooltip, setTooltip] = useState<{
    name: string; lines: { label: string; value: string; color: string }[]; x: number; y: number
  } | null>(null)
  const [countryPaths, setCountryPaths] = useState<{ id: string; d: string; name: string }[]>([])
  const [mapLoaded, setMapLoaded] = useState(false)
  const [mapError, setMapError] = useState(false)

  const countries = getCountryMetrics()

  // ── Resize (re-render when container changes, e.g. tooltip position) ──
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

  const maxVals: Record<string, number> = {}
  for (const k of ALL_KEYS) {
    maxVals[k] = Math.max(...countries.map(c => c[k] as number), 1)
  }

  // ── Build dot data ──
  const dots = countries.map(c => {
    const [px, py] = projectPoint(c.lng, c.lat)
    const offset = DOT_OFFSETS[c.name]
    const [ox, oy] = offset ? [px + offset[0], py + offset[1]] : [px, py]

    let r = 6
    let color = '#4A90D9'

    if (isAll) {
      const hasData = ALL_KEYS.some(k => (c[k] as number) > 0)
      r = hasData ? 6 : 3
      color = hasData ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.08)'
    } else {
      const has = (c[activeMetric] as number) > 0 || activeMetric === 'score'
      r = has ? 6 : 3
      color = has ? METRIC_COLORS[activeMetric] : 'rgba(255,255,255,0.1)'
    }

    return { c, x: px, y: py, ox, oy, r, color, hasLine: !!offset }
  })

  // ── Country name-to-metric lookup ──
  const metricByCountry: Record<string, CountryMetric> = {}
  for (const c of countries) {
    metricByCountry[c.name] = c
  }

  return (
    <div ref={containerRef} className="wmd-container">
      {!mapLoaded && !mapError && (
        <div className="wmd-loading">Loading map…</div>
      )}
      {mapError && (
        <div className="wmd-loading">{/* silent fallback — map background still shows */}</div>
      )}

      <svg
        className="wmd-svg"
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <defs>
          <radialGradient id="wmd-bg-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.015)" />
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

        {/* ── Country outlines ── */}
        {countryPaths.map(({ id, d, name }) => {
          const metric = metricByCountry[name]
          let fill = 'rgba(255,255,255,0.06)'

          if (metric) {
            if (isAll) {
              const has = ALL_KEYS.some(k => (metric[k] as number) > 0)
              if (has) fill = 'rgba(74,144,217,0.15)'
            } else {
              const val = metric[activeMetric] as number
              if (val > 0 || activeMetric === 'score') {
                const ratio = Math.min(val / (maxVals[activeMetric] || 1), 1)
                const alphaByte = Math.round((ratio * 0.35 + 0.08) * 255)
                fill = METRIC_COLORS[activeMetric] + alphaByte.toString(16).padStart(2, '0')
              }
            }
          }

          return (
            <path
              key={id}
              d={d}
              fill={fill}
              stroke="rgba(255,255,255,0.12)"
              strokeWidth={0.5}
              className="wmd-country"
              onMouseEnter={e => {
                const rect = containerRef.current?.getBoundingClientRect()
                if (!rect || !metric) return
                const lines = isAll
                  ? ALL_KEYS.map(k => ({
                      label: metricLabel(k),
                      value: k === 'score' ? `${metric.score}/100` : (metric[k] as number).toLocaleString(),
                      color: METRIC_COLORS[k],
                    }))
                  : [{
                      label: metricLabel(activeMetric),
                      value: activeMetric === 'score'
                        ? `${metric.score}/100`
                        : (metric[activeMetric] as number).toLocaleString(),
                      color: METRIC_COLORS[activeMetric],
                    }]
                setTooltip({ name, lines, x: e.clientX - rect.left, y: e.clientY - rect.top - 10 })
              }}
              onMouseMove={e => {
                const rect = containerRef.current?.getBoundingClientRect()
                if (!rect) return
                setTooltip(t => t ? { ...t, x: e.clientX - rect.left, y: e.clientY - rect.top - 10 } : null)
              }}
              onMouseLeave={() => setTooltip(null)}
            />
          )
        })}

        {/* Leader lines */}
        {dots.filter(d => d.hasLine).map(d => (
          <g key={`line-${d.c.name}`}>
            {/* Glow shadow */}
            <line
              x1={d.x} y1={d.y} x2={d.ox} y2={d.oy}
              stroke="#000"
              strokeOpacity={0.6}
              strokeWidth={3}
            />
            {/* Main line */}
            <line
              x1={d.x} y1={d.y} x2={d.ox} y2={d.oy}
              stroke={isAll ? 'rgba(255,255,255,0.6)' : d.color}
              strokeOpacity={0.85}
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
          </g>
        ))}

        {/* Dots */}
        {dots.map(d => (
          <g key={d.c.name} style={{ cursor: 'pointer' }}>
            <circle
              cx={d.ox} cy={d.oy} r={d.r}
              fill={d.color}
              fillOpacity={isAll ? 0.85 : 0.8}
              stroke="rgba(255,255,255,0.2)"
              strokeWidth={0.75}
              className="wmd-dot-circle"
              onMouseEnter={e => {
                const rect = containerRef.current?.getBoundingClientRect()
                if (!rect) return
                const lines = isAll
                  ? ALL_KEYS.map(k => ({
                      label: metricLabel(k),
                      value: k === 'score' ? `${d.c.score}/100` : (d.c[k] as number).toLocaleString(),
                      color: METRIC_COLORS[k],
                    }))
                  : [{
                      label: metricLabel(activeMetric),
                      value: activeMetric === 'score'
                        ? `${d.c.score}/100`
                        : (d.c[activeMetric] as number).toLocaleString(),
                      color: d.color,
                    }]
                setTooltip({ name: d.c.name, lines, x: e.clientX - rect.left, y: e.clientY - rect.top - 10 })
              }}
              onMouseMove={e => {
                const rect = containerRef.current?.getBoundingClientRect()
                if (!rect) return
                setTooltip(t => t ? { ...t, x: e.clientX - rect.left, y: e.clientY - rect.top - 10 } : null)
              }}
              onMouseLeave={() => setTooltip(null)}
            />
          </g>
        ))}

        {/* Nepal marker */}
        <g transform={`translate(${nx},${ny})`}>
          <circle r={5} fill="#D4A04A" />
          <circle r={10} fill="none" stroke="#D4A04A" strokeWidth={1.5} opacity={0.35} />
          <circle r={16} fill="none" stroke="#D4A04A" strokeWidth={0.75} opacity={0.15} />
          <text dy={-14} textAnchor="middle" fill="#D4A04A" fontSize={9} fontWeight={600}>Nepal</text>
        </g>

        {/* Legend */}
        {activeMetric !== 'all' && (
          <g transform="translate(16, 454)">
            <rect x={0} y={0} width={164} height={26} rx={8}
              fill="rgba(14,15,17,0.88)" stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
            <circle cx={16} cy={13} r={6} fill={METRIC_COLORS[activeMetric]} fillOpacity={0.8}
              stroke="rgba(255,255,255,0.2)" strokeWidth={0.75} />
            <text x={32} y={17} fill="rgba(255,255,255,0.55)" fontSize={9} fontWeight={700}>{metricLabel(activeMetric)}</text>
          </g>
        )}
      </svg>

      {/* Controls */}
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
                  onClick={e => { e.stopPropagation(); setActiveMetric(m.key); setShowDropdown(false) }}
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

      {/* Tooltip */}
      {tooltip && (
        <div className="wmd-tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
          <strong>{tooltip.name}</strong>
          {tooltip.lines.map((l, i) => (
            <span key={i} style={{ color: l.color }}>
              {l.label}: <strong>{l.value}</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
