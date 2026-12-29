import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'

import { saveAffiliateCode } from '@/features/auth/lib/storage'
import { useStatus } from '@/hooks/use-status'

import { WeChatGuideLoop } from '../components/wechat-guide-loop'
import { getAlternateNodeInfo } from '../memphis/assets'
import { BrandLogo } from '../memphis/BrandLogo'
import { Cat } from '../memphis/Cat'
import { BurstLayer, ConfettiField } from '../memphis/Confetti'
import type { CatMood } from '../memphis/faces'
import '../memphis/memphis.css'
import { burst } from '../memphis/rig'
import '../styles/auth.css'
import { readSignInWays } from './auth/account'

export type CatPaws = 'rest' | 'cover' | 'peek' | 'up' | 'clap'

type AuthLayoutProps = {
  children: ReactNode
  /** The two lines of the poster. */
  say?: readonly [string, string]
  /** Which step the card shows; a change of it is animated. */
  view?: string
  /** Puts the WeChat guide on the stage in place of the poster. */
  wechat?: { code: string; confirmed: boolean }
  mood?: CatMood
  paws?: CatPaws
}

const ZIGZAG = 'M6 26L22 8 38 26 54 8 70 26 86 8'
const STAR = `M${Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2
  const r = i % 2 ? 48 : 57
  return `${(60 + Math.cos(a) * r).toFixed(1)} ${(60 + Math.sin(a) * r).toFixed(1)}`
}).join('L')}z`

const shape = (depth: number) => ({ '--d': `${depth}px` }) as CSSProperties

/** The shapes behind the poster; each drifts with the pointer by its own depth. */
function StageShapes() {
  return (
    <div className='ag-stage-shapes' aria-hidden='true'>
      <svg className='ag-shape ag-shape-disc' style={shape(14)} viewBox='0 0 210 210'>
        <circle cx='105' cy='105' r='100' fill='#22C3B5' stroke='#111' strokeWidth='3' />
        <path d='M20 90h170M12 115h186M22 140h166M42 165h126' stroke='#111' strokeWidth='3' />
      </svg>
      <svg className='ag-shape ag-shape-tri' style={shape(-22)} viewBox='0 0 120 120'>
        <path d='M60 8L112 104H8z' fill='#2D4BFF' stroke='#111' strokeWidth='3' strokeLinejoin='round' />
      </svg>
      <svg className='ag-shape ag-shape-zigzag' style={shape(26)} viewBox='0 0 92 34' fill='none' strokeLinecap='round' strokeLinejoin='round'>
        <path d={ZIGZAG} stroke='#111' strokeWidth='13' />
        <path d={ZIGZAG} stroke='#FFD23F' strokeWidth='7' />
      </svg>
      <svg className='ag-shape ag-shape-dots' style={shape(-10)} viewBox='0 0 84 66' fill='#111'>
        {Array.from({ length: 20 }, (_, i) => (
          <circle key={i} cx={6 + (i % 5) * 18} cy={6 + Math.floor(i / 5) * 18} r='3.5' />
        ))}
      </svg>
    </div>
  )
}

/** The cat behind the ledge: arms end at its edge, paws hang over it. */
function StageCat({ still, mood, paws }: { still: boolean; mood?: CatMood; paws: CatPaws }) {
  const edge = useId()
  return (
    <svg viewBox='0 40 520 440' className='ag-stage-cat' data-paws={paws} aria-hidden='true'>
      <defs>
        <clipPath id={edge}>
          <path d='M-300-600H900V432H-300z' />
        </clipPath>
      </defs>
      <g clipPath={`url(#${edge})`}>
        <g className='ag-cat-rise'>
          <Cat still={still} cycle mood={mood} paws={false} ahead={paws === 'cover' || paws === 'peek'} />
        </g>
        {[142, 370].map((x, i) => (
          <path key={x} className={`ag-paw ag-paw-${i}`} d={`M${x - 34} 440V760H${x + 34}V440`} fill='#FF8A24' stroke='#111' strokeWidth='8' />
        ))}
      </g>
      {[142, 370].map((x, i) => (
        <g key={x} className={`ag-paw ag-paw-${i}`}>
          <rect x={x - 50} y='400' width='100' height='70' rx='35' fill='#FFB067' stroke='#111' strokeWidth='8' />
          <path d={`M${x - 15} 446v18M${x + 15} 446v18`} stroke='#111' strokeWidth='7' strokeLinecap='round' />
        </g>
      ))}
    </svg>
  )
}

/** Grows or shrinks the card to its new step, and swings it round for WeChat. */
function useCardMotion(view: string, still: boolean) {
  const card = useRef<HTMLDivElement>(null)
  const last = useRef({ view, height: 0 })
  useLayoutEffect(() => {
    const el = card.current
    if (!el) return
    const from = last.current
    if (from.view !== view && !still && el.animate) {
      if (from.view === 'wechat' || view === 'wechat') {
        el.animate(
          [{ transform: 'perspective(1100px) rotateY(-80deg)' }, { transform: 'none' }],
          { duration: 480, easing: 'cubic-bezier(.3,1.5,.5,1)' },
        )
      }
      const to = el.offsetHeight
      if (from.height && Math.abs(from.height - to) > 2) {
        el.animate(
          [
            { height: `${from.height}px`, overflow: 'hidden' },
            { height: `${to}px`, overflow: 'hidden' },
          ],
          { duration: 320, easing: 'cubic-bezier(.3,1.2,.5,1)' },
        )
      }
    }
    last.current.view = view
  }, [view, still])
  // Kept up to date between steps, when an error line or a QR code changes it.
  useEffect(() => {
    const el = card.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => {
      last.current.height = el.offsetHeight
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return card
}

/** The two-part page of everything to do with signing in: a poster with the cat, and the card. */
export function AuthLayout({
  children,
  say = ['回来啦', '接着写'],
  view = '',
  wechat,
  mood,
  paws = 'rest',
}: AuthLayoutProps) {
  const [still] = useState(
    () =>
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  )
  const { status } = useStatus()
  const card = useCardMotion(view, still)
  const altNode = getAlternateNodeInfo()
  const ways = readSignInWays(status)

  useEffect(() => {
    const aff = new URLSearchParams(window.location.search).get('aff')?.trim()
    if (aff) saveAffiliateCode(aff)
  }, [])

  const onBackdropClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('input, button, a, label, form')) return
    if (e.clientX || e.clientY) burst(e.clientX, e.clientY, {})
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (still) return
    e.currentTarget.style.setProperty('--px', String(e.clientX / innerWidth - 0.5))
    e.currentTarget.style.setProperty('--py', String(e.clientY / innerHeight - 0.5))
  }

  return (
    <div
      className={`ag-auth-shell ${still ? 'mp-still' : ''}`}
      onClick={onBackdropClick}
      onPointerMove={onPointerMove}
    >
      <ConfettiField still={still} />
      <BurstLayer still={still} />

      <section className='ag-stage' data-guide={wechat ? '' : undefined}>
        <StageShapes />
        <Link to='/' aria-label='反基米首页' className='ag-stage-logo'>
          <BrandLogo tone='light' className='h-auto w-full' />
        </Link>
        <p className='ag-stage-say'>
          <span>{say[0]}</span>
          <span>{say[1]}</span>
        </p>
        {wechat ? (
          <div className='ag-stage-guide'>
            <WeChatGuideLoop code={wechat.code} confirmed={wechat.confirmed} still={still} />
          </div>
        ) : (
          ways.wechat &&
          ways.open && (
            <svg className='ag-stage-gift' viewBox='0 0 120 120' role='img' aria-label='微信新用户送 300 积分'>
              <path d={STAR} fill='#111' transform='translate(4 4)' />
              <path d={STAR} fill='#fff' stroke='#111' strokeWidth='3' strokeLinejoin='round' />
              <g textAnchor='middle' fill='#111'>
                <text x='60' y='44' fontSize='12'>微信新用户</text>
                <text x='60' y='71' fontSize='28'>300</text>
                <text x='60' y='88' fontSize='13'>积分送你</text>
              </g>
            </svg>
          )
        )}
        <div className='ag-stage-ledge'>官方 API 1:1 透明扣费</div>
        <StageCat still={still} mood={mood} paws={paws} />
      </section>

      <main className='ag-auth-main'>
        <Link to='/' className='ag-auth-home'>
          <ArrowLeft size={15} strokeWidth={2.8} />
          回首页
        </Link>
        <div className='ag-auth-card' ref={card}>
          {children}
        </div>
        {altNode && (
          <a href={altNode.href} rel='noopener noreferrer' className='ag-auth-alt'>
            打不开/慢？{altNode.shortLabel}
          </a>
        )}
      </main>
    </div>
  )
}
