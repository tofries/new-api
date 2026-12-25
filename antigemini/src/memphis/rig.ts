import { useEffect, useRef, type RefObject } from 'react'
import gsap from 'gsap'

/** 全页共用一份鼠标状态和一个 ticker，避免每个组件各自监听、各自开 rAF */
export const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false, lastMove: 0 }

let users = 0
const onMove = (e: PointerEvent) => {
  if (e.pointerType === 'touch') return
  if (pointer.active) {
    pointer.vx += (e.clientX - pointer.x) * 0.5
    pointer.vy += (e.clientY - pointer.y) * 0.5
  }
  pointer.x = e.clientX
  pointer.y = e.clientY
  pointer.active = true
  pointer.lastMove = performance.now()
}
const onLeave = () => {
  pointer.active = false
}
const decay = () => {
  pointer.vx *= 0.8
  pointer.vy *= 0.8
}
function retain() {
  if (users++ === 0) {
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    gsap.ticker.add(decay)
  }
  return () => {
    if (--users === 0) {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      gsap.ticker.remove(decay)
    }
  }
}

/** 每帧回调，元素离开屏幕时自动停。k 是相对 60fps 的步长 */
export function useTick(ref: RefObject<Element | null>, fn: (time: number, k: number) => void, enabled: boolean) {
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => {
    const el = ref.current
    if (!enabled || !el) return
    const release = retain()
    let running = false
    const tick = (time: number, delta: number) => {
      // 卸载时 ref 先置空、清理后执行，中间可能还会跑一帧
      if (ref.current) latest.current(time, Math.min(delta / 16.7, 2.5))
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === running) return
      running = entry.isIntersecting
      if (running) gsap.ticker.add(tick)
      else gsap.ticker.remove(tick)
    })
    io.observe((el as SVGElement).ownerSVGElement ?? el)
    return () => {
      io.disconnect()
      gsap.ticker.remove(tick)
      release()
    }
  }, [ref, enabled])
}

export const clamp = (v: number, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, v))

// 点击时喷出的小积木，由 <BurstLayer> 画
export interface BurstOptions { count?: number; heart?: boolean; power?: number }
type BurstListener = (x: number, y: number, o: BurstOptions) => void
let burstListener: BurstListener | null = null
export const setBurstListener = (l: BurstListener | null) => {
  burstListener = l
}
export const burst: BurstListener = (x, y, o) => burstListener?.(x, y, o)
