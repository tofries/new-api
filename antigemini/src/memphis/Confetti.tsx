import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { pointer, setBurstListener, useTick } from './rig'

const COLORS = ['#2D4BFF', '#22C3B5', '#FF8A24', '#FF7EB6', '#B79CFF', '#FFD23F']
type Kind = 'dash' | 'dot' | 'tri' | 'wave' | 'square' | 'heart'

function draw(c: CanvasRenderingContext2D, kind: Kind, s: number) {
  c.beginPath()
  if (kind === 'dash') { c.moveTo(-s, 0); c.lineTo(s, 0) }
  else if (kind === 'dot') c.arc(0, 0, s * 0.45, 0, 7)
  else if (kind === 'tri') { c.moveTo(0, -s); c.lineTo(s, s * 0.75); c.lineTo(-s, s * 0.75); c.closePath() }
  else if (kind === 'wave') { c.moveTo(-s * 1.5, 0); c.bezierCurveTo(-s, -s, -s * 0.5, -s, 0, 0); c.bezierCurveTo(s * 0.5, s, s, s, s * 1.5, 0) }
  else if (kind === 'square') c.rect(-s * 0.75, -s * 0.75, s * 1.5, s * 1.5)
  else { c.moveTo(0, s); c.bezierCurveTo(-s * 1.8, -s * 0.2, -s * 0.8, -s * 1.4, 0, -s * 0.4); c.bezierCurveTo(s * 0.8, -s * 1.4, s * 1.8, -s * 0.2, 0, s) }
}

function fit(canvas: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = innerWidth * dpr
  canvas.height = innerHeight * dpr
  const c = canvas.getContext('2d')
  c?.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (c) { c.lineCap = 'round'; c.lineJoin = 'round' }
  return c
}

interface Piece { hx: number; hy: number; x: number; y: number; vx: number; vy: number; r: number; vr: number; kind: Kind; color: string; s: number; depth: number }

/** 背景纸屑：鼠标经过时被推开，再慢慢漂回去；滚动时有轻微视差 */
export function ConfettiField({ still }: { still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const ctx = useRef<CanvasRenderingContext2D | null>(null)
  const pieces = useRef<Piece[]>([])

  const render = (t: number, k: number) => {
    const c = ctx.current
    if (!c) return
    const H = innerHeight + 80
    c.clearRect(0, 0, innerWidth, innerHeight)
    for (const p of pieces.current) {
      const baseY = ((((p.hy - scrollY * p.depth) % H) + H) % H) - 40
      const px = p.hx + p.x + Math.sin(t * 0.6 + p.hy) * 5
      const py = baseY + p.y + Math.cos(t * 0.5 + p.hx) * 6
      if (pointer.active) {
        const dx = px - pointer.x
        const dy = py - pointer.y
        const d = Math.hypot(dx, dy) || 1
        if (d < 150) {
          const f = (1 - d / 150) * 1.9 * k
          p.vx += (dx / d) * f + pointer.vx * 0.012 * k
          p.vy += (dy / d) * f + pointer.vy * 0.012 * k
          p.vr += f * 0.03
        }
      }
      p.vx += (-p.x * 0.012 - p.vx * 0.07) * k
      p.vy += (-p.y * 0.012 - p.vy * 0.07) * k
      p.vr *= 0.96
      p.x += p.vx * k
      p.y += p.vy * k
      p.r += (p.vr + 0.0015) * k
      c.save()
      c.translate(px, py)
      c.rotate(p.r)
      draw(c, p.kind, p.s)
      c.globalAlpha = 0.62
      if (p.kind === 'dot') { c.fillStyle = p.color; c.fill() }
      else { c.strokeStyle = p.color; c.lineWidth = 4.5; c.stroke() }
      c.restore()
    }
  }

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const kinds: Kind[] = ['dash', 'dash', 'dot', 'tri', 'wave', 'square']
    const setup = () => {
      ctx.current = fit(canvas)
      // 按网格撒点再抖动，避免扎堆
      const cell = innerWidth < 700 ? 118 : 138
      const out: Piece[] = []
      for (let y = 0; y < innerHeight + 80; y += cell)
        for (let x = 0; x < innerWidth; x += cell) {
          const n = out.length
          out.push({
            hx: x + Math.random() * cell, hy: y + Math.random() * cell, x: 0, y: 0, vx: 0, vy: 0, r: Math.random() * 6, vr: 0,
            kind: kinds[n % kinds.length], color: COLORS[(n * 5) % COLORS.length], s: 8 + Math.random() * 4, depth: 0.25 + (n % 3) * 0.16,
          })
        }
      pieces.current = out
      render(0, 0)
    }
    setup()
    let width = innerWidth
    // 手机上地址栏收放只改高度，不重撒
    const onResize = () => {
      if (innerWidth === width && Math.abs(innerHeight - canvas.clientHeight) < 1) return
      width = innerWidth
      setup()
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useTick(ref, render, !still)
  return <canvas ref={ref} className="mp-field" aria-hidden="true" />
}

interface Spark { x: number; y: number; vx: number; vy: number; r: number; vr: number; life: number; kind: Kind; color: string; s: number }

/** 点击喷出的小积木。没有粒子时不占用 ticker */
export function BurstLayer({ still }: { still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (still || !canvas) return
    let c: CanvasRenderingContext2D | null = null
    let sparks: Spark[] = []
    const tick = (_: number, delta: number) => {
      if (!c) return
      const k = Math.min(delta / 16.7, 2.5)
      c.clearRect(0, 0, innerWidth, innerHeight)
      sparks = sparks.filter((s) => (s.life -= 0.017 * k) > 0)
      for (const s of sparks) {
        s.vy += 0.42 * k
        s.vx *= 0.985
        s.x += s.vx * k
        s.y += s.vy * k
        s.r += s.vr * k
        c.save()
        c.translate(s.x, s.y)
        c.rotate(s.r)
        const z = Math.min(1, s.life * 3)
        c.scale(z, z)
        draw(c, s.kind, s.s)
        c.lineWidth = 6.5
        c.strokeStyle = '#111'
        c.stroke()
        if (s.kind === 'dash' || s.kind === 'wave') { c.lineWidth = 3; c.strokeStyle = s.color; c.stroke() }
        else { c.fillStyle = s.color; c.fill() }
        c.restore()
      }
      if (!sparks.length) gsap.ticker.remove(tick)
    }
    setBurstListener((x, y, { count = 9, heart = false, power = 1 }) => {
      if (!sparks.length) {
        c = fit(canvas)
        gsap.ticker.add(tick)
      }
      const kinds: Kind[] = heart ? ['heart', 'heart', 'dot', 'tri'] : ['dash', 'dot', 'tri', 'square', 'wave']
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.5
        const v = (3.5 + Math.random() * 5) * power
        const kind = kinds[i % kinds.length]
        sparks.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4 * power, r: heart ? 0 : a, vr: (Math.random() - 0.5) * 0.25,
          life: 0.8 + Math.random() * 0.4, kind, color: kind === 'heart' ? '#FF7EB6' : COLORS[(i + 1) % COLORS.length], s: 7 + Math.random() * 5,
        })
      }
    })
    return () => {
      setBurstListener(null)
      gsap.ticker.remove(tick)
    }
  }, [still])
  return <canvas ref={ref} className="mp-burst" aria-hidden="true" />
}
