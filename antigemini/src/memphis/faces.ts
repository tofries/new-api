/** 颜文字眼睛。粗圆头线条，笔画粗细和角度对齐 logo 里的 >_ */
export type CatMood = 'cmd' | 'squeeze' | 'smile' | 'dot' | 'sleep' | 'panic'

export const FACES: Record<CatMood, { text: string; left: string; right: string; width: number; laugh?: boolean }> = {
  cmd: { text: '> _', left: 'M138 262L200 308L138 354', right: 'M312 354H386', width: 35 },
  squeeze: { text: '> <', left: 'M138 262L200 308L138 354', right: 'M374 262L312 308L374 354', width: 35, laugh: true },
  smile: { text: '^ ^', left: 'M126 328L168 280L210 328', right: 'M302 328L344 280L386 328', width: 33, laugh: true },
  dot: { text: '• •', left: 'M168 298V318', right: 'M344 298V318', width: 48 },
  sleep: { text: '- -', left: 'M132 316H204', right: 'M308 316H380', width: 30 },
  panic: { text: 'x x', left: 'M134 270L202 346M202 270L134 346', right: 'M310 270L378 346M378 270L310 346', width: 31, laugh: true },
}
