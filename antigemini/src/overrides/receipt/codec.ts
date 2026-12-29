import {
  POINTS_PER_USD,
  TIER_MAP,
  type MemberTierCode,
} from '../../memphis/membership'

export type ReceiptTierId = MemberTierCode

export interface SharedReceiptModel {
  name: string
  calls: number
  cost: number
}

export interface SharedReceipt {
  tierId: ReceiptTierId
  orderNo: string
  serialNo: string
  customerName: string
  scope: string
  filter: string
  terminal: string
  calls: number
  callsUnit: string
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  reasoning: number
  totalTokens: number
  cacheHitPct: number
  usdCost: number
  cnyCost: number
  pointsCost: number
  models: SharedReceiptModel[]
  quote: string
  timeStr: string
  affCode: string
}

export interface TierReceiptTheme {
  id: ReceiptTierId
  name: string
  en: string
  badge: string
  defaultQuote: string
  dark: boolean
  cardBg: string
  cardBorder: string
  ink: string
  ink2: string
  muted: string
  accent: string
  pillBg: string
  pillFg: string
  quoteBg: string
  ruleColor: string
}

export const RECEIPT_CNY_RATE = 7.25

export const TIER_RECEIPT_THEME: Record<ReceiptTierId, TierReceiptTheme> = {
  normal: {
    id: 'normal',
    name: TIER_MAP.normal.name,
    en: 'STANDARD',
    badge: '普通会员',
    defaultQuote: '代码跑通了记得 commit，本小票不作为报销凭证',
    dark: false,
    cardBg: '#FAF9F5',
    cardBorder: '#111111',
    ink: '#201E1C',
    ink2: '#4A4642',
    muted: '#7B756E',
    accent: '#C95224',
    pillBg: '#ECE9E2',
    pillFg: '#3B3734',
    quoteBg: 'rgba(32, 30, 28, .04)',
    ruleColor: 'rgba(32, 30, 28, .22)',
  },
  silver: {
    id: 'silver',
    name: TIER_MAP.silver.name,
    en: 'SILVER',
    badge: '白银会员',
    defaultQuote: '又来写代码啦？白银常客专座一直给你留着',
    dark: false,
    cardBg: '#F7F8FA',
    cardBorder: '#1E2530',
    ink: '#1E2530',
    ink2: '#465263',
    muted: '#6E7B8C',
    accent: '#475569',
    pillBg: '#E2E8F0',
    pillFg: '#1E293B',
    quoteBg: 'rgba(100, 116, 139, .07)',
    ruleColor: 'rgba(70, 82, 99, .24)',
  },
  gold: {
    id: 'gold',
    name: TIER_MAP.gold.name,
    en: 'GOLD PAPER EDITION',
    badge: '✦ 黄金会员',
    defaultQuote: '黄金档手感拉满，一杯奶茶钱干完一整周代码',
    dark: false,
    cardBg: 'linear-gradient(180deg, #FBF4E4 0%, #F3E6C9 100%)',
    cardBorder: '#8A5D12',
    ink: '#2A1E10',
    ink2: '#5C4527',
    muted: '#866C44',
    accent: '#B87A14',
    pillBg: 'linear-gradient(90deg, #EBD198, #DCBA6D)',
    pillFg: '#3A2608',
    quoteBg: 'rgba(196, 146, 52, .11)',
    ruleColor: 'rgba(155, 113, 44, .34)',
  },
  platinum: {
    id: 'platinum',
    name: TIER_MAP.platinum.name,
    en: 'PLATINUM',
    badge: '铂金会员',
    defaultQuote: '拥有专属永久编号的人，写出来的代码自带光环',
    dark: false,
    cardBg: 'linear-gradient(180deg, #F7FAFF 0%, #EBF2FC 100%)',
    cardBorder: '#1E3A5F',
    ink: '#111C2D',
    ink2: '#304866',
    muted: '#5D7796',
    accent: '#2B6CB0',
    pillBg: 'linear-gradient(90deg, #1E334E, #2D527C)',
    pillFg: '#EBF5FF',
    quoteBg: 'rgba(59, 130, 246, .08)',
    ruleColor: 'rgba(43, 108, 176, .28)',
  },
  diamond: {
    id: 'diamond',
    name: TIER_MAP.diamond.name,
    en: 'DIAMOND',
    badge: '钻石会员',
    defaultQuote: '这波 Token 燃烧量，实验室第一卷王实至名归',
    dark: true,
    cardBg: 'linear-gradient(180deg, #101B2D 0%, #162640 100%)',
    cardBorder: '#38BDF8',
    ink: '#F0F8FF',
    ink2: '#BDD7F0',
    muted: '#7D9EC2',
    accent: '#56CCF2',
    pillBg: 'linear-gradient(90deg, #1B3960, #2A6B9F)',
    pillFg: '#E0F7FF',
    quoteBg: 'rgba(86, 204, 242, .11)',
    ruleColor: 'rgba(125, 211, 252, .28)',
  },
  blackgold: {
    id: 'blackgold',
    name: '★ ' + TIER_MAP.blackgold.name,
    en: 'BLACK GOLD ELITE',
    badge: '★ 黑金会员',
    defaultQuote: '别人还在精打细算，黑金大佬已经全速开冲',
    dark: true,
    cardBg: 'linear-gradient(180deg, #16120F 0%, #211A14 100%)',
    cardBorder: '#D4A037',
    ink: '#FFF6E3',
    ink2: '#E7CFA0',
    muted: '#A68C60',
    accent: '#F3C76B',
    pillBg: 'linear-gradient(90deg, #B88628, #F6D98B, #C89531)',
    pillFg: '#1A1205',
    quoteBg: 'rgba(243, 199, 107, .11)',
    ruleColor: 'rgba(240, 195, 109, .30)',
  },
  blackdiamond: {
    id: 'blackdiamond',
    name: '💎 ' + TIER_MAP.blackdiamond.name,
    en: 'BLACK DIAMOND',
    badge: '💎 黑钻会员',
    defaultQuote: '全站屈指可数的黑钻席位，每一行代码都自带排面',
    dark: true,
    cardBg: 'linear-gradient(180deg, #0D0C15 0%, #171226 100%)',
    cardBorder: '#C084FC',
    ink: '#FAF6FF',
    ink2: '#DDD3F5',
    muted: '#958AB6',
    accent: '#E5C17B',
    pillBg: 'linear-gradient(90deg, #A78BFA, #E0B9FF, #F8DE94, #7DD3FC)',
    pillFg: '#110A1E',
    quoteBg: 'rgba(167, 139, 250, .13)',
    ruleColor: 'rgba(192, 132, 252, .32)',
  },
}

const SHORT_RECEIPT_ID_RE = /^[a-z0-9]{6,16}$/i

function cleanBase64UrlToken(input: string): string {
  let s = String(input || '').trim()
  if (!s) return ''
  // Some mobile QR scanners / chat linkifiers percent-encode base64 chars or append trailing punctuation.
  if (/%[0-9a-f]{2}/i.test(s)) {
    try {
      s = decodeURIComponent(s)
    } catch {
      // Keep original string if partially encoded.
    }
  }
  // URLSearchParams turns '+' into ' '; whitespace/newlines can sneak in via copy-paste.
  s = s.replace(/ /g, '+').replace(/[\r\n\t]+/g, '')
  s = s.replace(/[.,;:!?)\]}>。，；！？）】》]+$/u, '')
  return s
}

function base64UrlDecodeUTF8(input: string): string {
  const cleaned = cleanBase64UrlToken(input)
  if (!cleaned) throw new Error('empty')
  const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const bin = atob(padded)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

function extractCombinedParams(search: string, hash = ''): URLSearchParams {
  const combined = new URLSearchParams(search || '')
  if (hash) {
    const qIdx = hash.indexOf('?')
    const rawHashQuery =
      qIdx >= 0 ? hash.slice(qIdx + 1) : hash.replace(/^#\/?/, '')
    if (rawHashQuery && (rawHashQuery.includes('=') || rawHashQuery.startsWith('d='))) {
      const hashParams = new URLSearchParams(rawHashQuery)
      hashParams.forEach((v, k) => {
        if (!combined.has(k)) combined.set(k, v)
      })
    }
  }
  return combined
}

export function parseShortReceiptIdFromSearch(
  search: string,
  hash = '',
  pathname = '',
): string {
  const stripTrailing = (v: string) =>
    v.trim().replace(/[.,;:!?)\]}>。，；！？）】》/]+$/u, '')

  const checkPath = (rawPath: string): string => {
    const cleanPath = rawPath.split('?')[0] || ''
    const match = cleanPath.match(/(?:^|\/)r\/([^/?#]+)/i)
    if (!match?.[1]) return ''
    const cleaned = stripTrailing(match[1])
    return SHORT_RECEIPT_ID_RE.test(cleaned) ? cleaned.toLowerCase() : ''
  }

  if (pathname) {
    const fromPath = checkPath(pathname)
    if (fromPath) return fromPath
  }
  if (hash) {
    const fromHashPath = checkPath(hash.replace(/^#/, ''))
    if (fromHashPath) return fromHashPath
  }

  const params = extractCombinedParams(search, hash)
  const raw = (params.get('s') || params.get('id') || '').trim()
  const cleaned = stripTrailing(raw)
  return SHORT_RECEIPT_ID_RE.test(cleaned) ? cleaned.toLowerCase() : ''
}

function isValidTier(v: unknown): v is ReceiptTierId {
  return typeof v === 'string' && v in TIER_RECEIPT_THEME
}

export function fmtReceiptTokens(n: number): string {
  const v = Number(n) || 0
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M`
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`
  return String(Math.round(v))
}

export function fmtReceiptUSD(usd: number): string {
  const v = Number(usd) || 0
  if (v <= 0) return '$0.00'
  if (v < 0.01) return '<$0.01'
  if (v < 10) return `$${v.toFixed(3).replace(/0$/, '')}`
  return `$${v.toFixed(2)}`
}

export function fmtReceiptCNY(usd: number): string {
  const cny = (Number(usd) || 0) * RECEIPT_CNY_RATE
  if (cny <= 0) return '¥0.00'
  if (cny < 0.01) return '<¥0.01'
  return `¥${cny.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function fmtReceiptPoints(usd: number): string {
  const raw = (Number(usd) || 0) * POINTS_PER_USD
  if (raw <= 0) return '0 积分'
  if (raw < 1) return `${raw.toFixed(1)} 积分`
  return `${Math.round(raw).toLocaleString()} 积分`
}

export function receiptFunEquivalent(usd: number, calls: number): string {
  if (!calls) return '≈ 0.0 杯奶茶（区间零消费）'
  const cny = (Number(usd) || 0) * RECEIPT_CNY_RATE
  if (cny < 0.5) return '≈ 半颗薄荷糖 · 几乎白嫖'
  if (cny < 5) return `≈ ${Math.max(1, Math.round(cny / 2))} 根淀粉肠`
  if (cny < 18) return `≈ ${(cny / 9.9).toFixed(1)} 杯瑞幸生椰拿铁`
  if (cny < 45) return `≈ ${(cny / 18).toFixed(1)} 顿隆江猪脚饭`
  return `≈ ${(cny / 25).toFixed(1)} 杯霸王茶姬`
}

export function hashBarcodeBars(seed: string): number[] {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  const bits: number[] = []
  for (let i = 0; i < 64; i++) {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    bits.push((h >>> 0) % 3 === 0 ? 2 : 1)
  }
  return bits
}

export function parseSharedReceiptPayload(
  parsed: unknown,
  affCodeRaw = '',
): SharedReceipt | null {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const record = parsed as Record<string, unknown>

  const k = Array.isArray(record.k)
    ? record.k.map((x) => Math.max(0, Number(x) || 0))
    : [0, 0, 0, 0, 0]
  const [input = 0, output = 0, cacheRead = 0, cacheWrite = 0, reasoning = 0] = k
  const totalTokens = input + output + cacheRead + cacheWrite
  const hitDenom = input + cacheRead + cacheWrite
  const cacheHitPct = hitDenom > 0 ? Math.round((cacheRead / hitDenom) * 100) : 0
  const usdCost = Math.max(0, Number(record.$) || 0)
  const calls = Math.max(0, Math.round(Number(record.c) || 0))

  const rawModels = Array.isArray(record.m) ? record.m : []
  const models: SharedReceiptModel[] = rawModels
    .filter((x): x is unknown[] => Array.isArray(x) && x.length >= 2)
    .slice(0, 6)
    .map((x) => ({
      name: String(x[0] || '未知模型').slice(0, 64),
      calls: Math.max(0, Math.round(Number(x[1]) || 0)),
      cost: Math.max(0, Number(x[2]) || 0),
    }))

  const tierId: ReceiptTierId = isValidTier(record.t) ? record.t : 'normal'
  const pointsCost = usdCost > 0 ? Math.round(usdCost * POINTS_PER_USD) : 0
  const affCode = String(
    affCodeRaw || (typeof record.aff === 'string' ? record.aff : '') || '',
  )
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32)

  return {
    tierId,
    orderNo: String(record.o || 'AG-RECEIPT').slice(0, 32),
    serialNo: typeof record.s === 'string' ? record.s.slice(0, 16) : '',
    customerName:
      typeof record.n === 'string' && record.n.trim()
        ? record.n.trim().slice(0, 32)
        : '匿名反基米玩家',
    scope: String(record.sc || '消耗概览').slice(0, 48),
    filter: typeof record.f === 'string' ? record.f.slice(0, 48) : '',
    terminal: String(record.a || 'Codex Desktop').slice(0, 48),
    calls,
    callsUnit:
      typeof record.u === 'string' && record.u.trim()
        ? record.u.trim().slice(0, 8)
        : '次',
    input,
    output,
    cacheRead,
    cacheWrite,
    reasoning,
    totalTokens,
    cacheHitPct,
    usdCost,
    cnyCost: usdCost * RECEIPT_CNY_RATE,
    pointsCost,
    models,
    quote:
      typeof record.q === 'string' && record.q.trim()
        ? record.q.slice(0, 96)
        : TIER_RECEIPT_THEME[tierId].defaultQuote,
    timeStr: typeof record.tm === 'string' ? record.tm.slice(0, 24) : '',
    affCode,
  }
}

export function parseSharedReceiptFromSearch(
  search: string,
  hash = '',
): SharedReceipt | null {
  const params = extractCombinedParams(search, hash)
  const raw = params.get('d')?.trim() || ''
  const affCode = (params.get('aff') || '').trim()
  if (!raw) return null
  try {
    const parsed = JSON.parse(base64UrlDecodeUTF8(raw)) as unknown
    return parseSharedReceiptPayload(parsed, affCode)
  } catch {
    return null
  }
}
