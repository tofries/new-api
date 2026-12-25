import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { CAT_BODY, CAT_FACE } from './assets'

const Icon = () => (
  <>
    <rect x="-46" y="-46" width="92" height="92" rx="23" fill="#1F1715" stroke="#111" strokeWidth="5" />
    <g transform="translate(-36 -39) scale(.142)"><path d={CAT_BODY} fill="#FF8A24" /><path d={CAT_FACE} fill="#1F1715" /></g>
  </>
)

/** 安装示意：Mac 演示拖进应用程序，Windows 演示跟着向导装完 */
export function InstallLoop({ mac, still }: { mac: boolean; still: boolean }) {
  const root = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (still || !root.current) return
    const ctx = gsap.context(() => {
      const t = gsap.timeline({ repeat: -1, repeatDelay: 0.5 })
      const mid = { transformOrigin: '50% 50%' }
      if (mac) {
        gsap.set('.il-hand', { x: 60, y: 80, autoAlpha: 0 })
        t.to('.il-hand', { x: 0, y: 0, autoAlpha: 1, duration: 0.5 }, 0.3)
          .to('.il-app', { scale: 1.1, rotation: -6, duration: 0.2, ...mid }, 0.85)
          .to('.il-app, .il-hand', { x: 222, duration: 0.9, ease: 'power2.inOut' }, 1.1)
          .to('.il-app', { scale: 0, duration: 0.25, ease: 'back.in(2)' }, 2.05)
          .to('.il-folder', { scale: 1.16, duration: 0.14, yoyo: true, repeat: 1, ...mid }, 2.25)
          .to('.il-hand', { autoAlpha: 0, duration: 0.2 }, 2.4)
          .to('.il-app', { x: 0, rotation: 0, duration: 0.01 }, 3)
          .to('.il-app', { scale: 1, duration: 0.4, ease: 'back.out(2)' }, 3.1)
      } else {
        gsap.set('.il-bar', { scaleX: 0, transformOrigin: '0% 50%' })
        gsap.set('.il-ok', { scale: 0, ...mid })
        t.to('.il-app', { y: -10, duration: 0.3, yoyo: true, repeat: 5, ease: 'sine.inOut' }, 0.2)
          .to('.il-bar', { scaleX: 1, duration: 1.7, ease: 'steps(9)' }, 0.3)
          .to('.il-ok', { scale: 1, duration: 0.5, ease: 'back.out(2.6)' }, 2.1)
          .to('.il-ok', { scale: 0, duration: 0.2 }, 3.6)
          .to('.il-bar', { scaleX: 0, duration: 0.2 }, 3.6)
      }
    }, root)
    return () => ctx.revert()
  }, [mac, still])

  return (
    <svg ref={root} viewBox="0 0 460 270" className="mp-install" role="img" aria-label={mac ? '把反基米拖进应用程序文件夹' : '运行安装程序，等进度走完'}>
      <rect x="18" y="18" width="436" height="246" rx="16" fill="#111" /><rect x="8" y="8" width="436" height="246" rx="16" fill="#fff" stroke="#111" strokeWidth="5" />
      <path d="M10 48h432V24q0-14-14-14H24Q10 10 10 24z" fill="#B79CFF" /><path d="M8 48h436" stroke="#111" strokeWidth="5" />
      <circle cx="32" cy="29" r="7" fill="#FF7EB6" stroke="#111" strokeWidth="3.5" /><circle cx="54" cy="29" r="7" fill="#FFD23F" stroke="#111" strokeWidth="3.5" /><circle cx="76" cy="29" r="7" fill="#22C3B5" stroke="#111" strokeWidth="3.5" />
      {mac ? (
        <>
          <path d="M184 140h70m-18-17l19 17-19 17" fill="none" stroke="#111" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <g transform="translate(338 140)"><g className="il-folder"><path d="M-52-34h34l12 13h58v58q0 8-8 8h-88q-8 0-8-8z" fill="#22C3B5" stroke="#111" strokeWidth="5" strokeLinejoin="round" /><path d="M-18 24L0-10l18 34M-11 12h22" fill="none" stroke="#111" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></g></g>
          <text x="338" y="222" textAnchor="middle">应用程序</text><text x="116" y="222" textAnchor="middle">反基米</text>
          <g transform="translate(116 140)"><g className="il-app"><Icon /></g></g>
          <path className="il-hand" d="M134 156l0 40 11-10 8 18 10-5-8-17 14-2z" fill="#fff" stroke="#111" strokeWidth="5" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <g transform="translate(110 146)"><g className="il-app"><Icon /></g></g>
          <text x="190" y="128">正在安装反基米</text>
          <rect x="190" y="148" width="216" height="30" rx="15" fill="#FDF6EC" stroke="#111" strokeWidth="5" /><rect className="il-bar" x="196" y="154" width="204" height="18" rx="9" fill="#FF7EB6" />
          <g className="il-ok"><circle cx="396" cy="212" r="26" fill="#22C3B5" stroke="#111" strokeWidth="5" /><path d="M384 212l9 10 16-19" fill="none" stroke="#111" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></g>
        </>
      )}
    </svg>
  )
}
