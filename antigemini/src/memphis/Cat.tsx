import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { CAT_BODY } from './assets'
import { FACES, type CatMood } from './faces'
import { burst, clamp, pointer, useTick } from './rig'

const TRICKS: CatMood[] = ['smile', 'squeeze', 'dot']
/** 自己换脸的顺序，每眨一次眼换下一张 */
const CYCLE: CatMood[] = ['cmd', 'smile', 'dot', 'squeeze']

interface CatProps {
  still: boolean
  /** 外部指定表情；不传则自己决定（眨眼、犯困、被摸） */
  mood?: CatMood
  /** 每眨一次眼换一个表情 */
  cycle?: boolean
  tail?: boolean
  paws?: boolean
  /** 只看正前方，不跟鼠标（爪子要捂准眼睛时用） */
  ahead?: boolean
}

/**
 * 反基米的猫。轮廓沿用品牌猫标（坐标系同 mark-color.svg，约 44..486 × 69..446），
 * 平时就是 logo 上的 >_ 脸：脸会转向鼠标，会眨眼、犯困，点一下换一个颜文字
 */
export function Cat({ still, mood, cycle = false, tail = false, paws = true, ahead = false }: CatProps) {
  const anchor = useRef<SVGCircleElement>(null)
  const head = useRef<SVGGElement>(null)
  const face = useRef<SVGGElement>(null)
  const ears = useRef<SVGGElement>(null)
  const eyes = useRef<SVGGElement>(null)
  const tailRef = useRef<SVGGElement>(null)
  const look = useRef({ x: 0, y: 0, nextBlink: 0, blinkEnd: 0, swap: false })
  const trick = useRef(0)
  const timer = useRef(0)
  const [own, setOwn] = useState<CatMood | null>(null)
  const [turn, setTurn] = useState(0)
  const ownRef = useRef(own)
  ownRef.current = own
  const shown = mood ?? own ?? CYCLE[turn]

  useEffect(() => () => window.clearTimeout(timer.current), [])

  useTick(anchor, (t, k) => {
    const l = look.current
    const box = anchor.current!.getBoundingClientRect()
    const idle = performance.now() - pointer.lastMove
    const following = pointer.active && idle < 6000
    // 没有鼠标（或手机）时自己东张西望
    const tx = ahead ? 0 : following ? clamp((pointer.x - box.x) / 380) : Math.sin(t * 0.7) * 0.7
    const ty = ahead ? 0 : following ? clamp((pointer.y - box.y) / 300) : Math.sin(t * 0.43 + 1) * 0.35
    l.x += (tx - l.x) * 0.13 * k
    l.y += (ty - l.y) * 0.13 * k

    if (pointer.lastMove && idle > 14000 && ownRef.current === null) setOwn('sleep')
    if (idle < 14000 && ownRef.current === 'sleep') setOwn(null)

    // 脸比头动得多，看起来像在转头
    const breathe = Math.sin(t * 2.2)
    head.current?.setAttribute('transform', `translate(${l.x * 9} ${l.y * 6 + breathe * 2}) rotate(${l.x * 4} 256 440)`)
    face.current?.setAttribute('transform', `translate(${l.x * 28} ${l.y * 24})`)
    ears.current?.setAttribute('transform', `translate(${l.x * -5} ${l.y * -4})`)

    if (!l.nextBlink) l.nextBlink = t + 2.6
    if (t > l.nextBlink) {
      l.blinkEnd = t + 0.16
      l.nextBlink = t + 2.6 + Math.random() * 1.6
      l.swap = cycle
    }
    // 趁眼睛闭着的时候换脸；被摸、睡着或外部指定表情时先不换
    if (l.swap && t > l.blinkEnd - 0.07) {
      l.swap = false
      if (!mood && ownRef.current === null) setTurn((n) => (n + 1) % CYCLE.length)
    }
    const s = t < l.blinkEnd ? 0.12 : 1
    eyes.current?.setAttribute('transform', `translate(0 ${308 * (1 - s)}) scale(1 ${s})`)

    if (tailRef.current) {
      const a = Math.sin(t * 2.1) * 26
      const b = Math.sin(t * 2.1 - 0.9) * 46
      const d = `M425 415C500 ${430 + a * 0.2} ${535 + a} 370 ${530 + a} 300S${565 + b} 215 ${600 + b} 238`
      tailRef.current.childNodes.forEach((n) => (n as SVGPathElement).setAttribute('d', d))
    }
  }, !still)

  const pet = (e: MouseEvent) => {
    e.stopPropagation()
    // 跳过当前这张，保证点一下一定有变化
    if (TRICKS[trick.current % TRICKS.length] === shown) trick.current++
    setOwn(TRICKS[trick.current++ % TRICKS.length])
    burst(e.clientX, e.clientY, { count: 16, heart: true, power: 1.25 })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOwn(null), 1700)
  }

  const shape = FACES[shown]
  const TAIL = 'M425 415C500 430 535 370 530 300S565 215 600 238'
  return (
    <g className="cat" data-mood={shown} onClick={pet}>
      <circle ref={anchor} cx="256" cy="310" r="1" fill="none" />
      {tail && (
        <g ref={tailRef} fill="none" strokeLinecap="round">
          <path d={TAIL} stroke="#111" strokeWidth="62" />
          <path d={TAIL} stroke="#FF8A24" strokeWidth="46" />
        </g>
      )}
      <g ref={head}>
        <path className="cat-shadow" d={CAT_BODY} />
        <path d={CAT_BODY} fill="#FF8A24" stroke="#111" strokeWidth="8" strokeLinejoin="round" />
        <g ref={ears} fill="#FF7EB6">
          <path d="M87 118C82 146 79 172 78 196Q108 176 146 167Z" stroke="#FF7EB6" strokeWidth="8" strokeLinejoin="round" />
          <path d="M374 152L446 196Q418 202 398 196Q380 176 366 166Z" stroke="#FF7EB6" strokeWidth="8" strokeLinejoin="round" />
        </g>
        <path d="M256 172v36M224 175v22M288 175v22" stroke="#D95F00" strokeWidth="13" strokeLinecap="round" />
        <g ref={face} strokeLinecap="round" strokeLinejoin="round">
          <g className="cat-blush" fill="#FF7EB6">
            <ellipse cx="148" cy="390" rx="27" ry="16" />
            <ellipse cx="366" cy="392" rx="27" ry="16" />
          </g>
          <path d="M84 322L34 312M84 344L36 354M428 322L478 312M428 344L476 354" stroke="#111" strokeWidth="7" />
          <path d="M245 342h22l-11 12z" fill="#FF7EB6" stroke="#111" strokeWidth="7" />
          {shape.laugh ? (
            <path d="M226 366h60q-3 42 -30 42t-30 -42z" fill="#C2275F" stroke="#111" strokeWidth="8" />
          ) : (
            <path d="M226 366q15 20 30 0q15 20 30 0" fill="none" stroke="#111" strokeWidth="10" />
          )}
          <g ref={eyes} fill="none" stroke="#111" strokeWidth={shape.width}>
            <path d={shape.left} />
            <path d={shape.right} />
          </g>
        </g>
      </g>
      {paws && [142, 370].map((x, i) => (
        <g key={x} className={`cat-paw cat-paw-${i}`}>
          <rect x={x - 50} y="414" width="100" height="70" rx="35" fill="#FFB067" stroke="#111" strokeWidth="8" />
          <path d={`M${x - 15} 462v18M${x + 15} 462v18`} stroke="#111" strokeWidth="7" strokeLinecap="round" />
        </g>
      ))}
      <g className="cat-zzz" fill="#2D4BFF" fontWeight="900" aria-hidden="true">
        <text x="430" y="110" fontSize="64">Z</text><text x="484" y="52" fontSize="48">z</text><text x="524" y="8" fontSize="36">z</text>
      </g>
    </g>
  )
}
