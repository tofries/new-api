import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { CAT_BODY, CAT_FACE } from './assets'
import { Cat } from './Cat'

const STEPS = [
  { title: '下载启动器', desc: '装好直接打开，不用配代理。', at: 0, pose: 3.1 },
  { title: '登录账号', desc: '地址和密钥自动写好，不用复制粘贴。', at: 3.4, pose: 6.9 },
  { title: '打开开写', desc: '写课设、改 Bug 都行，积分不够就来签到。', at: 7.2, pose: 10.4 },
]
const END = 11.8
const CODE = [
  ['#2D4BFF', 178, 118, 78], ['#FF7EB6', 200, 142, 128], ['#22C3B5', 200, 166, 92], ['#FF8A24', 222, 190, 150], ['#B79CFF', 200, 214, 108], ['#2D4BFF', 178, 238, 60],
] as const
const POPS = ['#FF7EB6', '#FFD23F', '#22C3B5', '#B79CFF', '#FF8A24', '#fff']

const Check = ({ x, y }: { x: number; y: number }) => (
  <g className="th-check"><circle cx={x} cy={y} r="13" fill="#fff" stroke="#111" strokeWidth="4" /><path d={`M${x - 6} ${y}l4 5 8-10`} fill="none" stroke="#111" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g>
)

/** 三步循环小动画：同一台电脑里连着演完 下载 -> 登录 -> 开写。点左侧步骤可跳到对应一幕 */
export function StepsTheater({ still }: { still: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const tl = useRef<gsap.core.Timeline | null>(null)
  const items = useRef<(HTMLLIElement | null)[]>([])
  const [step, setStep] = useState(0)
  const [cheer, setCheer] = useState(false)

  useEffect(() => {
    const el = root.current
    if (!el) return
    const ctx = gsap.context(() => {
      const mid = { transformOrigin: '50% 50%' }
      gsap.set('.th-pkg', { y: -190, rotation: -14, ...mid })
      gsap.set('.th-seg', { scale: 0, ...mid })
      gsap.set('.th-icon', { scale: 0, ...mid })
      gsap.set('.th-login, .th-rows, .th-write', { autoAlpha: 0 })
      gsap.set('.th-fill, .th-line', { scaleX: 0, transformOrigin: '0% 50%' })
      gsap.set('.th-cursor', { x: 190, y: 130 })
      gsap.set('.th-row', { x: -260 })
      gsap.set('.th-check, .th-pop, .th-done', { scale: 0, ...mid })
      gsap.set('.th-tv, .th-press', { transformOrigin: '50% 100%' })

      const t = gsap.timeline({
        repeat: -1,
        paused: true,
        onUpdate() {
          const now = t.time()
          const n = now >= STEPS[2].at ? 2 : now >= STEPS[1].at ? 1 : 0
          const next = STEPS[n + 1]?.at ?? END
          items.current.forEach((li, i) => li?.style.setProperty('--p', String(i === n ? (now - STEPS[n].at) / (next - STEPS[n].at) : 0)))
          setStep(n)
          setCheer(now > 9.5)
        },
      })
      // 下载：包裹掉进屏幕，电脑被砸得一沉，进度格填满，变成图标
      t.to('.th-pkg', { y: 0, rotation: 0, duration: 0.85, ease: 'bounce.out' }, 0.1)
        .to('.th-tv', { scaleY: 0.955, scaleX: 1.015, duration: 0.09, yoyo: true, repeat: 1 }, 0.4)
        .to('.th-seg', { scale: 1, duration: 0.3, stagger: 0.13, ease: 'back.out(3)' }, 0.9)
        .to('.th-pkg', { rotation: 5, duration: 0.08, yoyo: true, repeat: 9 }, 1.5)
        .to('.th-pkg', { scale: 0, duration: 0.22, ease: 'back.in(2)' }, 2.4)
        .to('.th-icon', { scale: 1, duration: 0.55, ease: 'back.out(2.4)' }, 2.55)
        // 登录：输入两行，点一下按钮，地址和密钥自己就位
        .to('.th-seg', { scale: 0, duration: 0.2, stagger: 0.02 }, 3.4)
        .to('.th-icon', { y: -49, scale: 0.42, duration: 0.4, ease: 'power3.inOut' }, 3.4)
        .to('.th-login', { autoAlpha: 1, duration: 0.2 }, 3.65)
        .to('.th-fill', { scaleX: 1, duration: 0.45, stagger: 0.4, ease: 'steps(7)' }, 3.8)
        .to('.th-cursor', { x: 0, y: 0, duration: 0.6, ease: 'power2.inOut' }, 4.4)
        .to('.th-press', { scale: 0.88, duration: 0.09, yoyo: true, repeat: 1 }, 5.05)
        .to('.th-login', { autoAlpha: 0, duration: 0.15 }, 5.35)
        .to('.th-rows', { autoAlpha: 1, duration: 0.01 }, 5.4)
        .to('.th-row', { x: 0, duration: 0.5, stagger: 0.18, ease: 'back.out(1.5)' }, 5.45)
        .to('.th-check', { scale: 1, duration: 0.35, stagger: 0.22, ease: 'back.out(3)' }, 5.95)
        // 开写：代码一行行长出来，猫探出头，彩块从电脑后面蹦出来
        .to('.th-row', { x: 300, duration: 0.3, stagger: 0.06, ease: 'power2.in' }, 7.2)
        .to('.th-icon', { scale: 0, duration: 0.2 }, 7.25)
        .to('.th-write', { autoAlpha: 1, duration: 0.01 }, 7.5)
        .to('.th-line', { scaleX: 1, duration: 0.34, stagger: 0.27, ease: 'steps(8)' }, 7.55)
        .to('.th-done', { scale: 1, duration: 0.5, ease: 'back.out(2.6)' }, 9.3)
        .to('.th-cat', { y: -12, duration: 0.45, ease: 'back.out(2.5)' }, 9.4)
      gsap.utils.toArray<SVGElement>('.th-pop').forEach((p, i) => {
        const dx = (i - 2.5) * 78
        t.to(p, { scale: 1, duration: 0.2 }, 9.45)
          .to(p, { x: dx, rotation: dx, duration: 1.3, ease: 'none' }, 9.45)
          .to(p, { y: -110 - (i % 3) * 26, duration: 0.5, ease: 'power2.out' }, 9.45)
          .to(p, { y: 60, duration: 0.8, ease: 'power2.in' }, 9.95)
          .to(p, { scale: 0, duration: 0.15 }, 10.6)
      })
      t.to('.th-write', { autoAlpha: 0, duration: 0.25 }, 11.4)
        .to('.th-cat', { y: 0, duration: 0.35, ease: 'power2.inOut' }, 11.3)
        .to({}, { duration: 0.1 }, END - 0.1)
      tl.current = t
      if (still) t.time(STEPS[0].pose)
    }, el)

    if (still) return () => ctx.revert()
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? tl.current?.play() : tl.current?.pause()), { threshold: 0.25 })
    io.observe(el)
    return () => {
      io.disconnect()
      ctx.revert()
    }
  }, [still])

  const jump = (i: number) => {
    if (still) tl.current?.time(STEPS[i].pose)
    else tl.current?.time(STEPS[i].at + 0.01).play()
  }

  return (
    <div ref={root} className="mp-theater">
      <ol className="mp-steps">
        {STEPS.map((s, i) => (
          <li key={s.title} ref={(el) => { items.current[i] = el }} data-on={i === step || undefined}>
            <button type="button" onClick={() => jump(i)} aria-current={i === step ? 'step' : undefined}>
              <strong>{s.title}</strong>
              <span>{s.desc}</span>
            </button>
          </li>
        ))}
      </ol>
      <svg viewBox="40 -92 560 560" className="mp-stage" role="img" aria-label="循环动画：安装包落进电脑，登录后配置自动写好，然后开始写代码">
        <defs><clipPath id="th-screen"><rect x="146" y="94" width="348" height="196" rx="10" /></clipPath></defs>
        <g className="th-pops">
          {POPS.map((c, i) => (
            <g key={c} transform="translate(320 70)">
              <g className="th-pop">
                {i % 3 === 0 ? <circle r="15" fill={c} stroke="#111" strokeWidth="4" /> : i % 3 === 1 ? <rect x="-13" y="-13" width="26" height="26" fill={c} stroke="#111" strokeWidth="4" /> : <path d="M0-16L16 13H-16z" fill={c} stroke="#111" strokeWidth="4" strokeLinejoin="round" />}
              </g>
            </g>
          ))}
        </g>
        <g className="th-cat"><g transform="translate(217 -104) scale(.4)"><Cat still={still} cycle mood={cheer ? 'smile' : undefined} /></g></g>
        <rect x="68" y="404" width="520" height="40" rx="6" fill="#111" /><rect x="58" y="394" width="520" height="40" rx="6" fill="#22C3B5" stroke="#111" strokeWidth="5" />
        <g className="th-tv">
          <path d="M262 340h116l20 54H242z" fill="#B79CFF" stroke="#111" strokeWidth="5" strokeLinejoin="round" />
          <rect x="130" y="80" width="400" height="270" rx="24" fill="#111" /><rect x="120" y="70" width="400" height="270" rx="24" fill="#FFD23F" stroke="#111" strokeWidth="5" />
          <rect x="146" y="94" width="348" height="196" rx="10" fill="#fff" stroke="#111" strokeWidth="5" />
          <circle cx="164" cy="315" r="8" fill="#FF7EB6" stroke="#111" strokeWidth="4" /><circle cx="190" cy="315" r="8" fill="#22C3B5" stroke="#111" strokeWidth="4" />
          <path d="M412 308h64M412 321h64" stroke="#111" strokeWidth="4" strokeLinecap="round" />
          <g clipPath="url(#th-screen)">
            <g className="th-pkg">
              <rect x="272" y="128" width="96" height="84" rx="6" fill="#22C3B5" stroke="#111" strokeWidth="5" /><path d="M308 128h24v84h-24z" fill="#FFD23F" stroke="#111" strokeWidth="4" /><path d="M320 148v32m-13-12l13 14 13-14" fill="none" stroke="#111" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            </g>
            {Array.from({ length: 10 }, (_, i) => <rect key={i} className="th-seg" x={190 + i * 26.5} y="240" width="21" height="24" rx="4" fill={POPS[i % 5]} stroke="#111" strokeWidth="4" />)}
            <g className="th-icon">
              <rect x="272" y="124" width="96" height="96" rx="24" fill="#1F1715" stroke="#111" strokeWidth="5" />
              <g transform="translate(283 131) scale(.145)"><path d={CAT_BODY} fill="#FF8A24" /><path d={CAT_FACE} fill="#1F1715" /></g>
            </g>
            <g className="th-login">
              {[152, 188].map((y) => (
                <g key={y}><rect x="222" y={y} width="196" height="28" rx="8" fill="#FDF6EC" stroke="#111" strokeWidth="4" /><path className="th-fill" d={`M238 ${y + 14}h110`} stroke="#111" strokeWidth="9" strokeDasharray="0.1 15.6" strokeLinecap="round" /></g>
              ))}
              <g className="th-press"><rect x="222" y="228" width="196" height="36" rx="18" fill="#FF7EB6" stroke="#111" strokeWidth="4" /><text x="320" y="252" textAnchor="middle">登录</text></g>
              <path className="th-cursor" d="M356 246l0 34 9-8 7 15 8-4-7-15 12-1z" fill="#fff" stroke="#111" strokeWidth="4" strokeLinejoin="round" />
            </g>
            <g className="th-rows">
              {[['接口地址', '#22C3B5', 158], ['专属密钥', '#FFD23F', 212]].map(([label, fill, y]) => (
                <g key={label} className="th-row"><rect x="204" y={y} width="232" height="42" rx="12" fill={String(fill)} stroke="#111" strokeWidth="4" /><text x="222" y={Number(y) + 28}>{label}</text><Check x={410} y={Number(y) + 21} /></g>
              ))}
            </g>
            <g className="th-write">
              {CODE.map(([c, x, y, w]) => <rect key={y} className="th-line" x={x} y={y} width={w} height="13" rx="6.5" fill={c} />)}
              <g className="th-done"><circle cx="430" cy="232" r="33" fill="#FF7EB6" stroke="#111" strokeWidth="5" /><path d="M415 232l11 12 20-23" fill="none" stroke="#111" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></g>
            </g>
          </g>
        </g>
      </svg>
    </div>
  )
}
