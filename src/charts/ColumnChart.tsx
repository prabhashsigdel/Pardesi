import { useEffect, useRef, useState } from 'react'
import { scaleLinear } from 'd3'
import './ColumnChart.css'

export interface ColumnSeries {
  key: string
  label: string
  color: string // CSS colour, usually var(--series-n)
  values: (number | null)[] // null = no data for that category
}

interface Props {
  title: string
  categories: string[]
  series: ColumnSeries[]
  notes?: Record<string, string> // shown in the tooltip and table for that category
  noDataLabel: string
  tableLabels: { show: string; hide: string; category: string; total: string }
  height?: number
}

const MAX_BAR = 24
const GAP = 2
const RADIUS = 4
const MARGIN = { top: 12, right: 8, bottom: 28, left: 48 }
const LABEL_WIDTH = 52
const TICKS = 4

const fmt = (n: number) => n.toLocaleString('en-US')
const compact = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}K` : fmt(n))

/** Rectangle with only the top corners rounded: square at the baseline, rounded data end. */
function topRounded(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, h, w / 2)
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`
}

function useWidth(ref: React.RefObject<HTMLDivElement | null>): number {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  return width
}

/** Stacked (or single-series) column chart: one axis, hover/focus tooltip, legend and table view. */
export default function ColumnChart({ title, categories, series, notes = {}, noDataLabel, tableLabels, height = 220 }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const width = useWidth(box)
  const [active, setActive] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)

  const totals = categories.map((_, i) => {
    const vals = series.map(s => s.values[i])
    return vals.every(v => v === null) ? null : vals.reduce<number>((sum, v) => sum + (v ?? 0), 0)
  })
  const max = Math.max(1, ...totals.map(t => t ?? 0))
  const innerW = Math.max(0, width - MARGIN.left - MARGIN.right)
  const innerH = height - MARGIN.top - MARGIN.bottom
  const y = scaleLinear().domain([0, max]).nice(TICKS).range([innerH, 0])
  const band = categories.length ? innerW / categories.length : 0
  const barW = Math.min(MAX_BAR, band * 0.7)
  const labelEvery = Math.max(1, Math.ceil(LABEL_WIDTH / Math.max(band, 1)))
  const multi = series.length > 1

  const tooltip = active === null ? null : (
    <div className="cc-tooltip" style={{ left: Math.min(MARGIN.left + band * (active + 0.5), width - 150), top: 0 }}>
      <div className="cc-tip-cat">{categories[active]}</div>
      {totals[active] === null ? <div className="cc-tip-row">{noDataLabel}</div> : series.map(s => (
        <div key={s.key} className="cc-tip-row">
          <span className="cc-tip-key" style={{ background: s.color }} />
          <strong>{s.values[active] === null ? '–' : fmt(s.values[active] as number)}</strong>
          {multi && <span className="cc-tip-label">{s.label}</span>}
        </div>
      ))}
      {notes[categories[active]] && <div className="cc-tip-note">{notes[categories[active]]}</div>}
    </div>
  )

  return (
    <figure className="cc">
      <figcaption className="cc-head">
        <span className="cc-title">{title}</span>
        <button type="button" className="cc-table-btn" onClick={() => setShowTable(v => !v)}>
          {showTable ? tableLabels.hide : tableLabels.show}
        </button>
      </figcaption>
      {multi && (
        <div className="cc-legend">
          {series.map(s => (
            <span key={s.key} className="cc-legend-item"><span className="cc-swatch" style={{ background: s.color }} />{s.label}</span>
          ))}
        </div>
      )}
      <div className="cc-plot" ref={box} onMouseLeave={() => setActive(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={title}>
            <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
              {y.ticks(TICKS).filter(Number.isInteger).map(t => (
                <g key={t} transform={`translate(0,${y(t)})`}>
                  <line className="cc-grid" x1={0} x2={innerW} />
                  <text className="cc-axis" x={-8} dy="0.32em" textAnchor="end">{compact(t)}</text>
                </g>
              ))}
              {categories.map((cat, i) => {
                const cx = band * i + band / 2
                let top = innerH
                return (
                  <g key={cat}>
                    {totals[i] === null
                      ? <text className="cc-nodata" x={cx} y={innerH - 3} textAnchor="middle">–</text>
                      : series.map((s, si) => {
                          const v = s.values[i] ?? 0
                          if (v <= 0) return null
                          const h = innerH - y(v)
                          const isTop = series.slice(si + 1).every(n => (n.values[i] ?? 0) <= 0)
                          const segH = Math.max(0, h - (isTop ? 0 : GAP))
                          top -= h
                          const path = isTop
                            ? topRounded(cx - barW / 2, top, barW, segH, RADIUS)
                            : `M${cx - barW / 2},${top + GAP} h${barW} v${segH} h${-barW} Z`
                          return <path key={s.key} d={path} fill={s.color} className={active === i ? 'cc-bar active' : 'cc-bar'} />
                        })}
                    {i % labelEvery === 0 && (
                      <text className="cc-axis" x={cx} y={innerH + 18} textAnchor="middle">{cat}</text>
                    )}
                    {notes[cat] && <circle className="cc-note-dot" cx={cx} cy={innerH + 6} r={2} />}
                    <rect
                      className="cc-hit" x={band * i} y={0} width={band} height={innerH + 10}
                      tabIndex={0} aria-label={`${cat}: ${totals[i] === null ? noDataLabel : fmt(totals[i] as number)}`}
                      onMouseMove={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                    />
                  </g>
                )
              })}
              <line className="cc-baseline" x1={0} x2={innerW} y1={innerH} y2={innerH} />
            </g>
          </svg>
        )}
        {tooltip}
      </div>
      {showTable && (
        <table className="cc-table">
          <thead>
            <tr>
              <th>{tableLabels.category}</th>
              {series.map(s => <th key={s.key}>{s.label}</th>)}
              {multi && <th>{tableLabels.total}</th>}
            </tr>
          </thead>
          <tbody>
            {categories.map((cat, i) => (
              <tr key={cat}>
                <td>{cat}{notes[cat] ? ` (${notes[cat]})` : ''}</td>
                {series.map(s => <td key={s.key}>{s.values[i] === null ? noDataLabel : fmt(s.values[i] as number)}</td>)}
                {multi && <td>{totals[i] === null ? noDataLabel : fmt(totals[i] as number)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  )
}
