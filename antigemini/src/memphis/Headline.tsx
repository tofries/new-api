import { useEffect, useState } from 'react'

/** 首页轮换标题。每行控制在 6 个字左右，两行等高，切换时不会顶动版面 */
export const HEADLINES: { top: string; pop: string; color: string }[] = [
  { top: '登录一下，', pop: 'AI 就能玩', color: '#FF8A24' },
  { top: '写代码归你，', pop: '配环境归猫', color: '#FF7EB6' },
  { top: '跳过说明书，', pop: '直接问 AI', color: '#22C3B5' },
  { top: '别人还在配，', pop: '你已开写了', color: '#FFD23F' },
  { top: '装好点登录，', pop: '剩下不用管', color: '#B79CFF' },
]
const SHAPES = ['circle', 'square', 'tri', 'half', 'circle']

const Chars = ({ text, from }: { text: string; from: number }) => (
  <>
    {[...text].map((ch, i) => (
      <span key={i} className="mp-ch" style={{ animationDelay: `${(from + i) * 42}ms` }}>{ch === ' ' ? '\u00a0' : ch}</span>
    ))}
  </>
)

export function Headline({ still }: { still: boolean }) {
  const [i, setI] = useState(0)
  const [auto, setAuto] = useState(!still)
  const [hover, setHover] = useState(false)
  const h = HEADLINES[i]

  useEffect(() => {
    if (!auto || hover) return
    const id = window.setTimeout(() => setI((n) => (n + 1) % HEADLINES.length), 4600)
    return () => window.clearTimeout(id)
  }, [auto, hover, i])

  return (
    <div onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <h1 aria-label={`${HEADLINES[0].top}${HEADLINES[0].pop}`}>
        <span key={i} aria-hidden="true">
          <span className="mp-line"><Chars text={h.top} from={0} /></span>
          <span className="mp-line mp-pop" style={{ color: h.color }}><Chars text={h.pop} from={h.top.length} /></span>
        </span>
      </h1>
      <div className="mp-picks" role="group" aria-label="换一句标题">
        {HEADLINES.map((item, n) => (
          <button key={item.pop} type="button" aria-pressed={n === i} aria-label={item.top + item.pop} onClick={() => { setI(n); setAuto(false) }}>
            <span className={`mp-shape mp-shape-${SHAPES[n]}`} style={{ '--fill': item.color } as React.CSSProperties} />
          </button>
        ))}
      </div>
    </div>
  )
}
