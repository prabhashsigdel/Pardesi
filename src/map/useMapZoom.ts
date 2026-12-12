import { useRef, useState, type PointerEvent, type RefObject, type WheelEvent } from 'react'
import { VB_H, VB_W } from './mapModel'

export interface View { k: number; x: number; y: number }

const MIN_K = 1
const MAX_K = 8
const WHEEL_STEP = 1.2
const DRAG_THRESHOLD_PX = 4
const IDENTITY: View = { k: 1, x: 0, y: 0 }

/** Keep the zoomed map covering the viewBox so it can't be dragged off screen. */
function clamp(v: View): View {
  const k = Math.min(MAX_K, Math.max(MIN_K, v.k))
  const minX = VB_W - VB_W * k
  const minY = VB_H - VB_H * k
  return { k, x: Math.min(0, Math.max(minX, v.x)), y: Math.min(0, Math.max(minY, v.y)) }
}

/** Screen pixels -> viewBox units, for an SVG drawn with preserveAspectRatio "meet". */
function toViewBox(el: HTMLElement, clientX: number, clientY: number) {
  const r = el.getBoundingClientRect()
  const s = Math.min(r.width / VB_W, r.height / VB_H)
  const ox = (r.width - VB_W * s) / 2
  const oy = (r.height - VB_H * s) / 2
  return { x: (clientX - r.left - ox) / s, y: (clientY - r.top - oy) / s, s }
}

/** Wheel zoom, drag to pan and zoom buttons. Off when `enabled` is false. */
export function useMapZoom(containerRef: RefObject<HTMLDivElement | null>, enabled: boolean) {
  const [view, setView] = useState<View>(IDENTITY)
  const drag = useRef<{ cx: number; cy: number; x: number; y: number; moved: boolean } | null>(null)
  const justDragged = useRef(false)

  function zoomAt(factor: number, px: number, py: number) {
    setView(v => {
      const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor))
      const f = k / v.k
      return clamp({ k, x: px - (px - v.x) * f, y: py - (py - v.y) * f })
    })
  }

  function onWheel(e: WheelEvent) {
    if (!enabled || !containerRef.current) return
    const p = toViewBox(containerRef.current, e.clientX, e.clientY)
    zoomAt(e.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, p.x, p.y)
  }

  function onPointerDown(e: PointerEvent) {
    if (!enabled) return
    drag.current = { cx: e.clientX, cy: e.clientY, x: view.x, y: view.y, moved: false }
  }

  function onPointerMove(e: PointerEvent) {
    const d = drag.current
    if (!enabled || !d || !containerRef.current) return
    const dx = e.clientX - d.cx
    const dy = e.clientY - d.cy
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
    d.moved = true
    const { s } = toViewBox(containerRef.current, e.clientX, e.clientY)
    setView(v => clamp({ ...v, x: d.x + dx / s, y: d.y + dy / s }))
  }

  function onPointerUp() {
    justDragged.current = !!drag.current?.moved
    drag.current = null
  }

  /** True right after a drag, so the click that ends a drag doesn't select a country. */
  function consumeDrag(): boolean {
    const was = justDragged.current
    justDragged.current = false
    return was
  }

  function focusOn([px, py]: [number, number], k = 3) {
    setView(clamp({ k, x: VB_W / 2 - px * k, y: VB_H / 2 - py * k }))
  }

  return {
    view,
    zoomIn: () => zoomAt(1.5, VB_W / 2, VB_H / 2),
    zoomOut: () => zoomAt(1 / 1.5, VB_W / 2, VB_H / 2),
    reset: () => setView(IDENTITY),
    focusOn,
    consumeDrag,
    handlers: { onWheel, onPointerDown, onPointerMove, onPointerUp, onPointerLeave: onPointerUp },
  }
}
