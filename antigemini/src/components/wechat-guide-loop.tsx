import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'

import { CAT_BODY, CAT_FACE } from '../memphis/assets'

const GUIDE_STEPS = [
  {
    num: '1',
    title: '微信扫一扫',
    desc: '对准右侧二维码',
    at: 0,
    pose: 1.45,
  },
  {
    num: '2',
    title: '关注 / 进入',
    desc: '打开服务号聊天窗',
    at: 3.1,
    pose: 4.5,
  },
  {
    num: '3',
    title: '发 5 位数字',
    desc: '网页自动完成登录',
    at: 6.2,
    pose: 9.2,
  },
] as const

const LOOP_END = 10.6
const CONFETTI_COLORS = ['#FF7EB6', '#FFD23F', '#22C3B5', '#B79CFF', '#FF8A24'] as const

const MINI_QR_BLOCKS: ReadonlyArray<[number, number, number, number]> = [
  [18, 18, 22, 22],
  [54, 18, 22, 22],
  [18, 54, 22, 22],
  [44, 18, 6, 6],
  [44, 30, 6, 12],
  [18, 44, 10, 6],
  [34, 44, 16, 6],
  [54, 44, 10, 6],
  [68, 44, 8, 12],
  [44, 54, 8, 8],
  [56, 56, 8, 8],
  [44, 68, 16, 8],
  [66, 66, 10, 10],
]

type WeChatGuideLoopProps = {
  code: string
  still: boolean
  confirmed?: boolean
  purpose?: 'login' | 'bind'
}

/**
 * Memphis-style 3-step looping GSAP SVG guide modeled after /download's
 * InstallLoop & StepsTheater:
 *   Act 1: Phone sweeps scan beam across QR code
 *   Act 2: User taps "关注 / 进入" on the AntiGemini service account card
 *   Act 3: User sends the live 5-digit non-repeating code -> instant green check + auto login
 */
export function WeChatGuideLoop({
  code,
  still,
  confirmed = false,
  purpose = 'login',
}: WeChatGuideLoopProps) {
  const root = useRef<HTMLDivElement>(null)
  const tl = useRef<gsap.core.Timeline | null>(null)
  const stepRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [activeStep, setActiveStep] = useState(0)

  const displayCode = /^\d{5}$/.test(code) ? code : '58294'
  const spacedCode = displayCode.split('').join(' ')
  const actionWord = purpose === 'bind' ? '绑定' : '登录'

  useEffect(() => {
    const el = root.current
    if (!el) return

    const ctx = gsap.context(() => {
      const mid = { transformOrigin: '50% 50%' }

      gsap.set('.wx-act1', { autoAlpha: 1 })
      gsap.set('.wx-act2, .wx-act3', { autoAlpha: 0 })
      gsap.set('.wx-phone-scan', { x: 24, y: 12, rotation: 8, ...mid })
      gsap.set('.wx-beam', { y: 0, autoAlpha: 0 })
      gsap.set('.wx-scan-lock', { scale: 0, ...mid })
      gsap.set('.wx-hand', { x: 74, y: 66, autoAlpha: 0 })
      gsap.set('.wx-follow-btn', { scale: 1, ...mid })
      gsap.set('.wx-type-code', { autoAlpha: 0 })
      gsap.set('.wx-bubble-user', { scale: 0, x: 26, transformOrigin: '100% 50%' })
      gsap.set('.wx-bubble-bot', { scale: 0, x: -26, transformOrigin: '0% 50%' })
      gsap.set('.wx-ok-badge', { scale: 0, rotation: -18, ...mid })
      gsap.set('.wx-pop', { scale: 0, x: 0, y: 0, rotation: 0, ...mid })

      const t = gsap.timeline({
        repeat: -1,
        paused: still || confirmed,
        onUpdate() {
          const now = t.time()
          const n = now >= GUIDE_STEPS[2].at ? 2 : now >= GUIDE_STEPS[1].at ? 1 : 0
          const nextAt = GUIDE_STEPS[n + 1]?.at ?? LOOP_END
          const progress = Math.max(
            0,
            Math.min(1, (now - GUIDE_STEPS[n].at) / (nextAt - GUIDE_STEPS[n].at)),
          )
          stepRefs.current.forEach((btn, i) => {
            btn?.style.setProperty('--p', String(i === n ? progress : 0))
          })
          setActiveStep(n)
        },
      })

      // Act 1 (0.0s - 3.1s): Lift phone, sweep scan laser across QR card, lock on!
      t.to('.wx-phone-scan', { x: 0, y: 0, rotation: -4, duration: 0.55, ease: 'back.out(1.7)' }, 0.1)
        .to('.wx-beam', { autoAlpha: 0.95, duration: 0.15 }, 0.6)
        .to('.wx-beam', { y: 74, duration: 0.85, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0.68)
        .to('.wx-beam', { autoAlpha: 0, duration: 0.14 }, 2.35)
        .to('.wx-scan-lock', { scale: 1, duration: 0.42, ease: 'back.out(2.8)' }, 2.15)
        .to('.wx-act1', { autoAlpha: 0, duration: 0.22 }, 2.9)

      // Act 2 (3.1s - 6.2s): Service account card appears, pointer presses "关注 / 进入"
      t.to('.wx-act2', { autoAlpha: 1, duration: 0.25 }, 3.1)
        .to('.wx-hand', { x: 0, y: 0, autoAlpha: 1, duration: 0.58, ease: 'power2.out' }, 3.45)
        .to('.wx-follow-btn', { scale: 0.88, duration: 0.1, yoyo: true, repeat: 1 }, 4.2)
        .to('.wx-follow-btn', { fill: '#22C3B5', duration: 0.18 }, 4.32)
        .to('.wx-hand', { autoAlpha: 0, x: 24, y: 20, duration: 0.25 }, 4.75)
        .to('.wx-act2', { autoAlpha: 0, duration: 0.22 }, 5.95)

      // Act 3 (6.2s - 10.6s): Type the 5 digits, send bubble, instant confirmation + confetti
      t.to('.wx-act3', { autoAlpha: 1, duration: 0.25 }, 6.2)
        .to('.wx-type-code', { autoAlpha: 1, duration: 0.35 }, 6.55)
        .to('.wx-bubble-user', { scale: 1, x: 0, duration: 0.4, ease: 'back.out(2.1)' }, 7.15)
        .to('.wx-type-code', { autoAlpha: 0, duration: 0.12 }, 7.2)
        .to('.wx-bubble-bot', { scale: 1, x: 0, duration: 0.42, ease: 'back.out(2.1)' }, 7.85)
        .to('.wx-ok-badge', { scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2.8)' }, 8.35)

      gsap.utils.toArray<SVGElement>('.wx-pop', el).forEach((p, i) => {
        const dx = (i - 2) * 58
        const dy = -52 - (i % 2) * 26
        t.to(p, { scale: 1, duration: 0.18 }, 8.4)
          .to(p, { x: dx, y: dy, rotation: dx * 1.4, duration: 0.65, ease: 'power2.out' }, 8.4)
          .to(p, { y: dy + 38, scale: 0, duration: 0.45, ease: 'power2.in' }, 9.2)
      })

      t.to('.wx-act3', { autoAlpha: 0, duration: 0.25 }, 10.25)
        .to({}, { duration: 0.1 }, LOOP_END - 0.1)

      tl.current = t
      if (confirmed) {
        t.time(GUIDE_STEPS[2].pose).pause()
        setActiveStep(2)
      } else if (still) {
        t.time(GUIDE_STEPS[0].pose).pause()
      }
    }, el)

    return () => ctx.revert()
  }, [still, confirmed])

  const jumpToStep = (idx: number) => {
    setActiveStep(idx)
    if (!tl.current) return
    if (still || confirmed) {
      tl.current.time(GUIDE_STEPS[idx].pose).pause()
    } else {
      tl.current.time(GUIDE_STEPS[idx].at + 0.02).play()
    }
  }

  return (
    <div ref={root} className="ag-wx-theater">
      <svg
        viewBox="0 0 460 244"
        className="ag-wx-svg"
        role="img"
        aria-label={`微信扫码三步动画指引：扫描右侧二维码，关注或进入服务号，发送 5 位数字 ${displayCode} 自动${actionWord}`}
      >
        {/* Memphis Window Shell (matches /download InstallLoop) */}
        <rect x="16" y="16" width="436" height="220" rx="16" fill="#111" />
        <rect x="8" y="8" width="436" height="220" rx="16" fill="#FDF6EC" stroke="#111" strokeWidth="4.5" />
        <path d="M10 44h432V22q0-12-12-12H22Q10 10 10 22z" fill="#B79CFF" />
        <path d="M8 44h436" stroke="#111" strokeWidth="4.5" />
        <circle cx="30" cy="27" r="6" fill="#FF7EB6" stroke="#111" strokeWidth="3" />
        <circle cx="50" cy="27" r="6" fill="#FFD23F" stroke="#111" strokeWidth="3" />
        <circle cx="70" cy="27" r="6" fill="#22C3B5" stroke="#111" strokeWidth="3" />
        <text
          x="426"
          y="31"
          textAnchor="end"
          fontSize="12"
          fontWeight="800"
          fill="#111"
        >
          {confirmed ? `✓ 已收到 ${displayCode}` : '微信扫码指引'}
        </text>

        {/* ================= ACT 1: Scan QR with Phone ================= */}
        <g className="wx-act1">
          {/* Miniature QR card on left */}
          <g transform="translate(64 74)">
            <rect x="6" y="6" width="96" height="96" rx="12" fill="#111" />
            <rect x="0" y="0" width="96" height="96" rx="12" fill="#fff" stroke="#111" strokeWidth="4" />
            {MINI_QR_BLOCKS.map(([x, y, w, h], idx) => (
              <rect key={idx} x={x} y={y} width={w} height={h} rx="2" fill="#111" />
            ))}
            <rect x="23" y="23" width="12" height="12" rx="1" fill="#fff" />
            <rect x="26" y="26" width="6" height="6" fill="#111" />
            <rect x="59" y="23" width="12" height="12" rx="1" fill="#fff" />
            <rect x="62" y="26" width="6" height="6" fill="#111" />
            <rect x="23" y="59" width="12" height="12" rx="1" fill="#fff" />
            <rect x="26" y="62" width="6" height="6" fill="#111" />
            {/* Scanning corner brackets */}
            <path
              d="M8 22V8h14M74 8h14v14M88 74v14H74M22 88H8V74"
              fill="none"
              stroke="#22C3B5"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Animated scan beam */}
            <g className="wx-beam">
              <rect x="6" y="8" width="84" height="8" rx="4" fill="#22C3B5" />
            </g>
            {/* Lock check */}
            <g className="wx-scan-lock">
              <circle cx="88" cy="12" r="17" fill="#22C3B5" stroke="#111" strokeWidth="4" />
              <path
                d="M81 12l5 5 9-10"
                fill="none"
                stroke="#111"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* Dashed guide arrow */}
          <path
            d="M180 124h46m-12-11l13 11-13 11"
            fill="none"
            stroke="#111"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Cute Memphis Phone scanning */}
          <g className="wx-phone-scan" transform="translate(250 64)">
            <rect x="7" y="7" width="128" height="138" rx="20" fill="#111" />
            <rect x="0" y="0" width="128" height="138" rx="20" fill="#FFD23F" stroke="#111" strokeWidth="4.5" />
            <rect x="12" y="16" width="104" height="102" rx="10" fill="#1F1715" stroke="#111" strokeWidth="3.5" />
            {/* Viewfinder corners inside phone */}
            <path
              d="M36 46V34h12M80 34h12v12M92 78v12H80M48 90H36V78"
              fill="none"
              stroke="#22C3B5"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="36" y1="62" x2="92" y2="62" stroke="#FF7EB6" strokeWidth="4" strokeLinecap="round" />
            <text x="64" y="109" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FDF6EC">
              微信扫一扫
            </text>
          </g>
        </g>

        {/* ================= ACT 2: Follow / Enter Official Account ================= */}
        <g className="wx-act2">
          <g transform="translate(114 58)">
            <rect x="7" y="7" width="232" height="150" rx="18" fill="#111" />
            <rect x="0" y="0" width="232" height="150" rx="18" fill="#fff" stroke="#111" strokeWidth="4.5" />
            {/* Cat Avatar */}
            <rect x="20" y="20" width="54" height="54" rx="14" fill="#1F1715" stroke="#111" strokeWidth="4" />
            <g transform="translate(26 24) scale(.085)">
              <path d={CAT_BODY} fill="#FF8A24" />
              <path d={CAT_FACE} fill="#1F1715" />
            </g>
            <text x="88" y="42" fontSize="16" fontWeight="900" fill="#111">
              反基米服务号
            </text>
            <text x="88" y="64" fontSize="12" fontWeight="700" fill="#555">
              新用户点关注 · 老用户直接进
            </text>
            {/* Follow / Enter CTA button */}
            <g transform="translate(116 112)">
              <rect
                className="wx-follow-btn"
                x="-88"
                y="-20"
                width="176"
                height="40"
                rx="20"
                fill="#FF7EB6"
                stroke="#111"
                strokeWidth="4"
              />
              <text x="0" y="6" textAnchor="middle" fontSize="15" fontWeight="900" fill="#111">
                关注 / 进入服务号
              </text>
            </g>
            {/* Pointer arrow pressing button */}
            <path
              className="wx-hand"
              d="M158 112l0 34 9-8 7 15 8-4-7-15 12-1z"
              fill="#FFD23F"
              stroke="#111"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </g>
        </g>

        {/* ================= ACT 3: Send 5 Digits -> Auto Login! ================= */}
        <g className="wx-act3">
          {/* Confetti pops */}
          <g transform="translate(230 120)">
            {CONFETTI_COLORS.map((color, idx) => (
              <g key={color} className="wx-pop">
                {idx % 3 === 0 ? (
                  <circle r="10" fill={color} stroke="#111" strokeWidth="3.5" />
                ) : idx % 3 === 1 ? (
                  <rect x="-9" y="-9" width="18" height="18" rx="3" fill={color} stroke="#111" strokeWidth="3.5" />
                ) : (
                  <path d="M0-11L11 9H-11z" fill={color} stroke="#111" strokeWidth="3.5" strokeLinejoin="round" />
                )}
              </g>
            ))}
          </g>

          {/* Service Account Chat Screen */}
          <g transform="translate(88 56)">
            <rect x="7" y="7" width="284" height="154" rx="18" fill="#111" />
            <rect x="0" y="0" width="284" height="154" rx="18" fill="#fff" stroke="#111" strokeWidth="4.5" />

            {/* User bubble (right) with LIVE 5-digit code */}
            <g className="wx-bubble-user">
              <rect x="148" y="16" width="118" height="36" rx="12" fill="#22C3B5" stroke="#111" strokeWidth="3.5" />
              <text
                x="207"
                y="40"
                textAnchor="middle"
                fontSize="16"
                fontWeight="900"
                fill="#111"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {displayCode}
              </text>
            </g>

            {/* Bot reply bubble (left) */}
            <g className="wx-bubble-bot">
              <circle cx="30" cy="80" r="16" fill="#1F1715" stroke="#111" strokeWidth="3.5" />
              <g transform="translate(18 68) scale(.048)">
                <path d={CAT_BODY} fill="#FF8A24" />
                <path d={CAT_FACE} fill="#1F1715" />
              </g>
              <rect x="54" y="61" width="184" height="38" rx="12" fill="#FFD23F" stroke="#111" strokeWidth="3.5" />
              <text x="68" y="85" fontSize="13.5" fontWeight="900" fill="#111">
                ✓ 已确认！网页自动{actionWord}
              </text>
            </g>

            {/* Bottom input box showing live typing */}
            <rect x="14" y="112" width="186" height="30" rx="10" fill="#FDF6EC" stroke="#111" strokeWidth="3" />
            <text
              className="wx-type-code"
              x="28"
              y="132"
              fontSize="14"
              fontWeight="900"
              fill="#111"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {spacedCode}
            </text>
            <rect x="208" y="112" width="62" height="30" rx="10" fill="#FF7EB6" stroke="#111" strokeWidth="3" />
            <text x="239" y="132" textAnchor="middle" fontSize="13" fontWeight="900" fill="#111">
              发送
            </text>

            {/* Success checkmark badge */}
            <g className="wx-ok-badge" transform="translate(268 18)">
              <circle cx="0" cy="0" r="22" fill="#22C3B5" stroke="#111" strokeWidth="4" />
              <path
                d="M-9 0l6 7 13-14"
                fill="none"
                stroke="#111"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </g>
      </svg>

      {/* Interactive 3-step pills synced with GSAP progress */}
      <div className="ag-wx-steps" role="tablist" aria-label="微信扫码步骤">
        {GUIDE_STEPS.map((s, idx) => (
          <button
            key={s.num}
            ref={(el) => {
              stepRefs.current[idx] = el
            }}
            type="button"
            role="tab"
            aria-selected={activeStep === idx}
            data-on={activeStep === idx || undefined}
            className="ag-wx-step-btn"
            onClick={() => jumpToStep(idx)}
          >
            <span className="ag-wx-step-head">
              <span className="ag-wx-step-num">{s.num}</span>
              <strong>{s.title}</strong>
            </span>
            <small>{s.desc}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
