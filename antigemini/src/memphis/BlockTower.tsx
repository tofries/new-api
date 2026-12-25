import { useRef, type PointerEvent, type ReactNode } from 'react'
import { Cat } from './Cat'
import { clamp, pointer, useTick } from './rig'

interface Toy { el: SVGGElement | null; cx: number; cy: number; x: number; y: number; r: number; vx: number; vy: number; vr: number }
const toy = (cx: number, cy: number): Toy => ({ el: null, cx, cy, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 })

/** 同一形状画两遍，下面那遍是硬投影，投影方向跟着鼠标（--lx / --ly） */
const Solid = ({ children }: { children: ReactNode }) => (
  <>
    <g className="mp-block-shadow">{children}</g>
    <g className="mp-block-face">{children}</g>
  </>
)

/** 积木架：鼠标划过会被带得晃，能抓起来甩，松手弹回去，点一下会跳 */
export function BlockTower({ still }: { still: boolean }) {
  const svg = useRef<SVGSVGElement>(null)
  const toys = useRef<Toy[]>([
    toy(285, 457), toy(119, 380), toy(278, 390), toy(454, 380), toy(287, 315), toy(98, 261), toy(468, 262), toy(287, 180), toy(476, 82), toy(70, 150),
  ])
  const drag = useRef<{ i: number; px: number; py: number; ox: number; oy: number; moved: boolean } | null>(null)

  const toLocal = (x: number, y: number) => {
    const m = svg.current?.getScreenCTM()
    if (!m) return { x: -999, y: -999, s: 1 }
    return { x: (x - m.e) / m.a, y: (y - m.f) / m.d, s: m.a }
  }

  useTick(svg, (_, k) => {
    const p = toLocal(pointer.x, pointer.y)
    toys.current.forEach((b, i) => {
      const held = drag.current?.i === i ? drag.current : null
      if (held) {
        b.vx = held.ox + p.x - held.px - b.x
        b.vy = held.oy + p.y - held.py - b.y
        b.x += b.vx * 0.35 * k
        b.y += b.vy * 0.35 * k
      } else {
        const near = pointer.active ? 1 - Math.hypot(p.x - b.cx - b.x, p.y - b.cy - b.y) / 95 : 0
        if (near > 0 && !drag.current) {
          b.vx += clamp(pointer.vx / p.s, -30, 30) * near * 0.045 * k
          b.vy += clamp(pointer.vy / p.s, -30, 30) * near * 0.03 * k
        }
        b.vx += (-b.x * 0.09 - b.vx * 0.13) * k
        b.vy += (-b.y * 0.09 - b.vy * 0.13) * k
        b.x += b.vx * k
        b.y += b.vy * k
      }
      b.vr += ((clamp(b.vx * 1.4, -16, 16) - b.r) * 0.12 - b.vr * 0.18) * k
      b.r += b.vr * k
      b.el?.setAttribute('transform', `translate(${b.x.toFixed(2)} ${b.y.toFixed(2)}) rotate(${b.r.toFixed(2)} ${b.cx} ${b.cy})`)
    })
  }, !still)

  const down = (i: number) => (e: PointerEvent<SVGGElement>) => {
    if (still) return
    const b = toys.current[i]
    if (e.pointerType === 'touch') {
      b.vy -= 17
      return
    }
    e.preventDefault()
    const p = toLocal(e.clientX, e.clientY)
    drag.current = { i, px: p.x, py: p.y, ox: b.x, oy: b.y, moved: false }
    const sx = e.clientX
    const sy = e.clientY
    const move = (ev: globalThis.PointerEvent) => {
      if (drag.current && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 5) drag.current.moved = true
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (drag.current && !drag.current.moved) b.vy -= 17
      // 甩出去的力道别太大，免得飞出屏幕
      b.vx = clamp(b.vx, -40, 40)
      b.vy = clamp(b.vy, -40, 40)
      const moved = drag.current?.moved
      drag.current = null
      // 甩完松手不算点击；没有产生 click 时立刻撤掉，免得吞掉下一次真点击
      if (moved) {
        const swallow = (ev: Event) => ev.stopPropagation()
        window.addEventListener('click', swallow, { capture: true, once: true })
        window.setTimeout(() => window.removeEventListener('click', swallow, true), 0)
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const block = (i: number, delay: number, children: ReactNode) => (
    <g className="mp-block" style={{ animationDelay: `${delay}ms` }}>
      <g ref={(el) => { toys.current[i].el = el }} onPointerDown={down(i)}>{children}</g>
    </g>
  )

  return (
    <svg ref={svg} viewBox="20 10 560 490" className="mp-tower" role="img" aria-label="彩色积木架上趴着一只会看着鼠标的橙色猫">
      <defs>
        <pattern id="mp-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill="#22C3B5" /><circle cx="6" cy="6" r="3.4" fill="#111" /><circle cx="17" cy="17" r="3.4" fill="#111" />
        </pattern>
        <pattern id="mp-zebra" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <rect width="20" height="20" fill="#fff" /><rect width="9" height="20" fill="#111" />
        </pattern>
        <pattern id="mp-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill="#FF7EB6" /><path d="M20 0H0V20" fill="none" stroke="#111" strokeWidth="2" />
        </pattern>
      </defs>
      {block(0, 0, <Solid><rect x="40" y="430" width="490" height="54" rx="6" fill="url(#mp-dots)" /></Solid>)}
      {block(1, 90, <Solid><rect x="84" y="330" width="70" height="100" fill="url(#mp-zebra)" /></Solid>)}
      {block(2, 160, <Solid><path d="M192 430a86 86 0 0 1 172 0z" fill="#B79CFF" /></Solid>)}
      {block(3, 230, <Solid><rect x="404" y="330" width="100" height="100" fill="url(#mp-grid)" /></Solid>)}
      {block(4, 330, <Solid><rect x="52" y="300" width="470" height="30" rx="4" fill="#FFD23F" /></Solid>)}
      {block(8, 700, <Solid><path className="mp-ring" d="M446 82a30 30 0 1 0 60 0a30 30 0 1 0-60 0M463 82a13 13 0 1 0 26 0a13 13 0 1 0-26 0" fill="#B79CFF" fillRule="evenodd" /></Solid>)}
      {block(5, 430, <Solid><circle cx="98" cy="261" r="38" fill="#2D4BFF" /></Solid>)}
      {block(7, 620, <g transform="translate(128 24) scale(.62)"><Cat still={still} cycle tail /></g>)}
      {block(6, 500, <Solid><path d="M432 300h92l-46-84z" fill="#22C3B5" /></Solid>)}
      {block(9, 780, (
        <g fill="none" strokeLinecap="round">
          <path d="M26 152q15-30 30 0t30 0t30 0" stroke="#111" strokeWidth="23" />
          <path d="M26 152q15-30 30 0t30 0t30 0" stroke="#22C3B5" strokeWidth="14" />
        </g>
      ))}
    </svg>
  )
}
