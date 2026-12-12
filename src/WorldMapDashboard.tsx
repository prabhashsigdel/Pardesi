import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import type { FeatureCollection } from 'geojson'
import { getAllDestinations, getCountryMetrics, type CountryMetric } from './data/loadData'
import { useLanguage } from './i18n/LanguageContext'
import {
  METRICS, NEPAL, TIER_LABEL, countryFacts, VB_H, VB_W, maxOf, metricValue, pathGen, projectPoint, tierFor,
  type CountryShape, type MetricKey,
} from './map/mapModel'
import { useMapZoom } from './map/useMapZoom'
import CountryPanel from './map/CountryPanel'
import CountryCard from './map/CountryCard'
import './WorldMapDashboard.css'

const TOPO_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json'
const SEARCH_LIMIT = 8
const MIN_FILL_OPACITY = 0.15
const FILL_OPACITY_RANGE = 0.75

interface Props {
  /** Map tab: zoom, pan and a side panel. Off on the landing page. */
  interactive?: boolean
}

interface Hover { name: string; x: number; y: number; pinned: boolean }

function useCountryShapes() {
  const [shapes, setShapes] = useState<CountryShape[]>([])
  const [error, setError] = useState(false)
  useEffect(() => {
    let cancelled = false
    fetch(TOPO_URL)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((topo: Topology) => {
        if (cancelled) return
        const feats = feature(topo, topo.objects.countries as GeometryCollection) as unknown as FeatureCollection
        setShapes(feats.features.flatMap(f => {
          const d = pathGen(f)
          if (!d) return []
          const name = (f.properties?.name as string) || String(f.id ?? '')
          return [{ id: String(f.id ?? name), d, name, centroid: pathGen.centroid(f) as [number, number] }]
        }))
      })
      .catch(err => { console.error('Map load failed:', err); if (!cancelled) setError(true) })
    return () => { cancelled = true }
  }, [])
  return { shapes, error }
}

export default function WorldMapDashboard({ interactive = false }: Props) {
  const { lang } = useLanguage()
  const ne = lang === 'ne'
  const containerRef = useRef<HTMLDivElement>(null)
  const { shapes, error } = useCountryShapes()
  const zoom = useMapZoom(containerRef, interactive)

  const [metric, setMetric] = useState<MetricKey>('safety')
  const [hover, setHover] = useState<Hover | null>(null)
  const [selected, setSelected] = useState<CountryMetric | null>(null)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)

  const countries = useMemo(() => getCountryMetrics(), [])
  const destinations = useMemo(() => new Map(getAllDestinations().map(d => [d.flag, d])), [])
  const byName = useMemo(() => new Map(countries.map(c => [c.name, c])), [countries])
  const centroids = useMemo(() => new Map(shapes.map(s => [s.name, s.centroid])), [shapes])
  const metricMeta = METRICS.find(m => m.key === metric)!
  const max = metric === 'safety' ? 1 : maxOf(countries, metric)

  const results = query.trim()
    ? countries.filter(c => c.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, SEARCH_LIMIT)
    : []

  function fillFor(c: CountryMetric | undefined): { fill: string; opacity: number } {
    if (!c) return { fill: 'var(--map-land)', opacity: 1 }
    if (metric === 'safety') {
      const tier = tierFor(c.score)
      return tier === 'none' ? { fill: 'var(--map-land)', opacity: 1 } : { fill: `var(--tier-${tier})`, opacity: 0.85 }
    }
    const v = metricValue(c, metric)
    if (!v) return { fill: 'var(--map-land)', opacity: 1 }
    return { fill: metricMeta.color, opacity: MIN_FILL_OPACITY + FILL_OPACITY_RANGE * Math.min(v / max, 1) }
  }

  function pointerPos(e: MouseEvent) {
    const r = containerRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function pick(c: CountryMetric, at?: { x: number; y: number }) {
    const ctr = centroids.get(c.name)
    if (interactive) {
      setSelected(c)
      setHover(null)
      if (ctr && !at) zoom.focusOn(ctr)
      return
    }
    setSelected(c)
    setHover(null)
  }

  function onCountryClick(e: MouseEvent, name: string) {
    if (zoom.consumeDrag()) return
    const c = byName.get(name)
    if (!c) return
    if (!interactive && selected?.name === name) { setSelected(null); return }
    pick(c, pointerPos(e))
  }

  const [nx, ny] = projectPoint(NEPAL[0], NEPAL[1])
  const hovered = hover ? byName.get(hover.name) : undefined
  const { k, x, y } = zoom.view

  return (
    <div className={`wmd-shell${interactive ? ' interactive' : ''}`}>
      <div ref={containerRef} className="wmd-container" {...zoom.handlers}>
        {!shapes.length && !error && <div className="wmd-loading">{ne ? 'नक्सा लोड हुँदैछ…' : 'Loading map…'}</div>}
        {error && <div className="wmd-loading">{ne ? 'नक्सा लोड भएन।' : 'Map could not load. Check your connection.'}</div>}

        <svg className="wmd-svg" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid meet">
          <rect x={0} y={0} width={VB_W} height={VB_H} className="wmd-ocean" />
          <g transform={`translate(${x},${y}) scale(${k})`}>
            {shapes.map(s => {
              const c = byName.get(s.name)
              const { fill, opacity } = fillFor(c)
              const active = selected?.name === s.name || (hover?.pinned && hover.name === s.name)
              return (
                <path
                  key={s.id}
                  d={s.d}
                  style={{ fill, fillOpacity: opacity }}
                  vectorEffect="non-scaling-stroke"
                  className={`wmd-country${c ? ' has-data' : ''}${active ? ' active' : ''}`}
                  onMouseMove={e => { if (!hover?.pinned) setHover({ name: s.name, ...pointerPos(e), pinned: false }) }}
                  onMouseLeave={() => { if (!hover?.pinned) setHover(null) }}
                  onClick={e => onCountryClick(e, s.name)}
                />
              )
            })}
            <g transform={`translate(${nx},${ny}) scale(${1 / k})`} className="wmd-nepal">
              <circle r={5} />
              <circle r={10} className="ring" />
              <text dy={-14} textAnchor="middle">{ne ? 'नेपाल' : 'Nepal'}</text>
            </g>
          </g>
        </svg>

        {/* Search */}
        <div className="wmd-search" onPointerDown={e => e.stopPropagation()}>
          <div className="wmd-search-box">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
            <input
              type="text"
              placeholder={ne ? 'देश खोज्नुहोस्…' : 'Search country…'}
              value={query}
              onChange={e => { setQuery(e.target.value); setSearchOpen(true) }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
            />
            {query && <button className="wmd-search-clear" onClick={() => { setQuery(''); setHover(null) }} aria-label="Clear">✕</button>}
          </div>
          {searchOpen && query.trim() && (
            <div className="wmd-search-results">
              {results.length === 0 && <div className="wmd-search-empty">{ne ? 'कुनै देश भेटिएन' : 'No countries match'}</div>}
              {results.map(c => (
                <button key={c.code} className="wmd-search-item" onMouseDown={() => { setQuery(c.name); setSearchOpen(false); pick(c) }}>
                  <span className={`wmd-swatch tier-${tierFor(c.score)}`} />
                  <span className="wmd-search-name">{c.name}</span>
                  <span className="wmd-search-code">{c.code}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Metric switch */}
        <div className="wmd-metrics" onPointerDown={e => e.stopPropagation()}>
          {METRICS.map(m => (
            <button key={m.key} className={`wmd-metric${metric === m.key ? ' active' : ''}`} onClick={() => setMetric(m.key)}>
              {ne ? m.ne : m.en}
            </button>
          ))}
        </div>

        {/* Zoom buttons */}
        {interactive && (
          <div className="wmd-zoom" onPointerDown={e => e.stopPropagation()}>
            <button onClick={zoom.zoomIn} aria-label="Zoom in">+</button>
            <button onClick={zoom.zoomOut} aria-label="Zoom out">−</button>
            <button onClick={zoom.reset} aria-label="Reset view" className="wmd-zoom-reset">⟲</button>
          </div>
        )}

        {/* Legend */}
        <div className="wmd-legend">
          {metric === 'safety' ? (
            (['danger', 'caution', 'safe', 'none'] as const).map(t => (
              <span key={t} className="wmd-legend-item"><span className={`wmd-swatch tier-${t}`} />{TIER_LABEL[t][lang]}</span>
            ))
          ) : (
            <span className="wmd-legend-item">
              <span>0</span>
              <span className="wmd-legend-bar" style={{ background: `linear-gradient(90deg, transparent, ${metricMeta.color})` }} />
              <span>{max.toLocaleString()}</span>
              <span className="wmd-legend-label">{ne ? metricMeta.ne : metricMeta.en}</span>
              {metric === 'costOfLivingIndex' && <a className="wmd-legend-credit" href="https://www.numbeo.com/cost-of-living/" target="_blank" rel="noreferrer">Data: Numbeo.com</a>}
            </span>
          )}
        </div>

        {/* Tooltip */}
        {hover && !hover.pinned && (
          <div className="wmd-tooltip" style={{ left: hover.x, top: hover.y }} onPointerDown={e => e.stopPropagation()}>
            <strong>{hover.name}</strong>
            {hovered ? (
              <>
                <TooltipFacts c={hovered} metric={metric} ne={ne} />
                <span className="wmd-tip-more">{ne ? 'थप जानकारीको लागि क्लिक गर्नुहोस्' : 'Click for details'}</span>
              </>
            ) : (
              <span>{ne ? 'डेटा छैन' : 'No data'}</span>
            )}
          </div>
        )}
      </div>

      {!interactive && selected && (
        <CountryCard
          className="ccard-floating"
          lang={lang}
          c={selected}
          dest={destinations.get(selected.code)}
          onClose={() => setSelected(null)}
        />
      )}

      {interactive && (
        <CountryPanel
          lang={lang}
          countries={countries}
          destinations={destinations}
          selected={selected}
          onSelect={c => pick(c)}
          onClose={() => { setSelected(null); zoom.reset() }}
        />
      )}
    </div>
  )
}

/** Hover facts for the metric the map is coloured by, so the box matches what you see. */
function TooltipFacts({ c, metric, ne }: { c: CountryMetric; metric: MetricKey; ne: boolean }) {
  const f = countryFacts(c, ne)
  const tier = tierFor(c.score)
  const lang = ne ? 'ne' : 'en'
  if (metric === 'costOfLivingIndex') {
    return <span>{ne ? 'जीवनयापन खर्च सूचकाङ्क' : 'Cost of living index'}: <b>{c.costOfLivingIndex ?? (ne ? 'डेटा छैन' : 'No data')}</b></span>
  }
  if (metric === 'approvals') return <span>{ne ? 'पठाइएका (पछिल्लो वर्ष)' : 'Sent (latest year)'}: <b>{f.sent}</b></span>
  if (metric === 'deaths') return <span>{ne ? 'रिपोर्ट गरिएका मृत्यु' : 'Reported deaths'}: <b>{f.deaths}</b></span>
  if (metric === 'returnees') {
    return <span>{ne ? 'फर्किएका' : 'Returnees'}: <b>{c.hasPermitRecords && c.returnees ? c.returnees.toLocaleString() : (ne ? 'डेटा छैन' : 'No data')}</b></span>
  }
  return (
    <>
      <span className={`wmd-tip-tier tier-${tier}`}>{TIER_LABEL[tier][lang]}{c.score ? ` · ${c.score}/100` : ''}</span>
      <span>{ne ? 'पठाइएका (पछिल्लो वर्ष)' : 'Sent (latest year)'}: <b>{f.sent}</b></span>
      <span>{ne ? 'रिपोर्ट गरिएका मृत्यु' : 'Reported deaths'}: <b>{f.deaths}</b></span>
      {f.note && <span className="wmd-tip-note">{f.note}</span>}
    </>
  )
}
