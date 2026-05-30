import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import './WorldMapDashboard.css'

/* ── Types ── */

interface Props {
  width?: number
  height?: number
}

const NEPAL: [number, number] = [84.124, 28.3949]

/* ── Component ── */

export default function WorldMapDashboard({
  width: explicitWidth,
  height: explicitHeight,
}: Props) {
  const mapLayerRef = useRef<SVGGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: explicitWidth ?? 800, height: explicitHeight ?? 500 })
  const [topoData, setTopoData] = useState<Topology | null>(null)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')

  // ── ResizeObserver ──
  useEffect(() => {
    if (explicitWidth && explicitHeight) return
    const container = containerRef.current
    if (!container) return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        if (width > 0 && height > 0) setSize({ width, height })
      }
    })
    ro.observe(container)
    return () => ro.disconnect()
  }, [explicitWidth, explicitHeight])

  // ── Fetch world topology ──
  useEffect(() => {
    let cancelled = false
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((data: Topology) => { if (!cancelled) { setTopoData(data); setLoadState('ready') } })
      .catch(() => { if (!cancelled) setLoadState('error') })
    return () => { cancelled = true }
  }, [])

  const { width, height } = size

  // ── D3 render countries ──
  useEffect(() => {
    const g = mapLayerRef.current
    if (!g || !topoData) return
    const projection = d3.geoNaturalEarth1().scale(width / 5.6).translate([width / 2, height / 1.55])
    const path = d3.geoPath().projection(projection)
    g.innerHTML = ''
    const countries = feature(topoData, topoData.objects.countries)
    const features = (countries as GeoJSON.FeatureCollection).features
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

  // ── Projection for Nepal marker ──
  const markerProjection = d3.geoNaturalEarth1().scale(width / 5.6).translate([width / 2, height / 1.55])
  const [nx, ny] = markerProjection([NEPAL[0], NEPAL[1]]) ?? [0, 0]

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

        {/* Nepal origin marker */}
        <g transform={`translate(${nx},${ny})`}>
          <circle cx={0} cy={0} r={5} fill="#D4A04A" />
          <circle cx={0} cy={0} r={10} fill="none" stroke="#D4A04A" strokeWidth="1.5" opacity="0.35" />
        </g>
      </svg>

      {loadState === 'loading' && <div className="wmd-loading">Loading map data…</div>}
      {loadState === 'error' && <div className="wmd-loading">Could not load map data.</div>}
    </div>
  )
}
