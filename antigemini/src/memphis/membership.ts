import { useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'

import { api, getSelf } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

/**
 * V6 Restrained Hard-Currency & Composable Real-Time Bonus Model
 * - Surface recharge anchor: ¥1 = 100 积分
 * - Transparent API settlement: 145 积分 = $1.00 official API quota (500,000 quota units)
 * - Reference FX: 1 USD = ¥7.25 -> 145 积分 = $1.00 = ¥7.25 official value (100 pts = ¥5.00)
 * - Composable Bonus Architecture (evaluated against post-purchase tier `resultingTier`):
 *   Total Bonus = (a) Member Base Bonus (0% → +10%, applies even on ¥6)
 *               + (b) Opening Offer Extra Bonus (¥6: 0%, ¥18: +5%/+90, ¥38: +11.8%/+450, ¥68: +14.7%/+1000, ¥98: +15.3%/+1500)
 *               + (c) Activity Bonus (e.g. 72h OTO leapfrog to Diamond base +6%)
 *               + (d) Upgrade Gift Points (folded into total bonus % & points for clear comparison)
 */
export const POINTS_PER_USD = 145
export const VIRTUAL_USD_TO_CNY = 7.25
export const DEFAULT_QUOTA_PER_UNIT = 500000

export type MemberTierCode =
  | 'normal'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'blackgold'
  | 'blackdiamond'

export interface MemberTierSpec {
  code: MemberTierCode
  group: string
  level: number
  name: string
  shortName: string
  /** Growth points threshold (¥1 paid = +1, invite rewards also add growth) */
  threshold: number
  /** One-time bonus points granted upon first reaching this tier */
  upgradeGift: number
  /** Built-in member base bonus % on ALL tiers (including ¥6): 0, 1, 2, 4, 6, 8, 10 */
  memberBonusPct: number
  /** Combined flagship ¥38 opening bonus % (memberBonusPct + 11.8): 11.8 → 21.8 */
  bonusPct: number
  /** Uniform consumption multiplier (1.0; channel groups are decoupled from membership) */
  consumeRatio: number
  /** Reserved legacy field (empty when consumption discounts are disabled) */
  consumeDiscountLabel: string
  /** Daily & 7-day check-in rules for VIP Center */
  checkinDailyDesc: string
  checkinDay7Chest: number
  checkinWeeklyMax: number
  /** Channel & exclusive VIP perks */
  channelPerk: string
  exclusivePerk: string
  /** Concise signature perk shown in wallet & overview */
  perkSummary: string
  /** Whether this tier unlocks 7-day check-in chest */
  unlocksCheckinChest: boolean
  /** Badge visual preset */
  tone: 'neutral' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'blackgold' | 'blackdiamond'
}

export const MEMBERSHIP_TIERS: readonly MemberTierSpec[] = [
  {
    code: 'normal',
    group: 'default',
    level: 1,
    name: '普通会员',
    shortName: '普通',
    threshold: 0,
    upgradeGift: 0,
    memberBonusPct: 0,
    bonusPct: 11.8,
    consumeRatio: 1.0,
    consumeDiscountLabel: '',
    checkinDailyDesc: '固定 10 分/天（月封 150 分）',
    checkinDay7Chest: 0,
    checkinWeeklyMax: 70,
    channelPerk: '标准共享算力池',
    exclusivePerk: '微信注册即领 300 积分（一杯奶茶算力）',
    perkSummary: '标准共享池 · 透明计费',
    unlocksCheckinChest: false,
    tone: 'neutral',
  },
  {
    code: 'silver',
    group: 'default',
    level: 2,
    name: '白银会员',
    shortName: '白银',
    threshold: 6,
    upgradeGift: 100,
    memberBonusPct: 1,
    bonusPct: 12.8,
    consumeRatio: 1.0,
    consumeDiscountLabel: '',
    checkinDailyDesc: 'D1-3 领 15 分 · D4-6 领 25 分',
    checkinDay7Chest: 80,
    checkinWeeklyMax: 200,
    channelPerk: '标准共享算力池',
    exclusivePerk: '解锁 72h 追单活动与 7 天连签宝箱（周领 200 分）',
    perkSummary: '全档位基础加赠 +1% · 解锁 72h 追单活动',
    unlocksCheckinChest: true,
    tone: 'silver',
  },
  {
    code: 'gold',
    group: 'default',
    level: 3,
    name: '黄金会员',
    shortName: '黄金',
    threshold: 38,
    upgradeGift: 250,
    memberBonusPct: 2,
    bonusPct: 13.8,
    consumeRatio: 1.0,
    consumeDiscountLabel: '',
    checkinDailyDesc: 'D1-3 领 15 分 · D4-6 领 25 分',
    checkinDay7Chest: 80,
    checkinWeeklyMax: 200,
    channelPerk: '标准高可用算力池',
    exclusivePerk: '主力档开业优惠叠会员 +13.8% · 邀请首充全额返利',
    perkSummary: '主力档开业合计 +13.8% · 解锁 7 天满签宝箱',
    unlocksCheckinChest: true,
    tone: 'gold',
  },
  {
    code: 'platinum',
    group: 'default',
    level: 4,
    name: '铂金会员',
    shortName: '铂金',
    threshold: 88,
    upgradeGift: 450,
    memberBonusPct: 4,
    bonusPct: 15.8,
    consumeRatio: 1.0,
    consumeDiscountLabel: '',
    checkinDailyDesc: 'D1-3 领 15 分 · D4-6 领 25 分',
    checkinDay7Chest: 120,
    checkinWeeklyMax: 240,
    channelPerk: '优先排队通道',
    exclusivePerk: '解锁启动器黑金热敏小票皮肤 · 宝箱升级至 +120 分',
    perkSummary: '主力档开业合计 +15.8% · 解锁黑金热敏小票皮肤',
    unlocksCheckinChest: true,
    tone: 'platinum',
  },
  {
    code: 'diamond',
    group: 'default',
    level: 5,
    name: '钻石会员',
    shortName: '钻石',
    threshold: 168,
    upgradeGift: 800,
    memberBonusPct: 6,
    bonusPct: 17.8,
    consumeRatio: 1.0,
    consumeDiscountLabel: '',
    checkinDailyDesc: 'D1-3 领 15 分 · D4-6 领 25 分',
    checkinDay7Chest: 120,
    checkinWeeklyMax: 240,
    channelPerk: '优先排队通道',
    exclusivePerk: '全档位基础 +6% · 晋级一次性领 +800 积分',
    perkSummary: '主力档开业合计 +17.8% · 晋级礼金 +800 分',
    unlocksCheckinChest: true,
    tone: 'diamond',
  },
  {
    code: 'blackgold',
    group: 'default',
    level: 6,
    name: '黑金会员',
    shortName: '黑金',
    threshold: 328,
    upgradeGift: 1200,
    memberBonusPct: 8,
    bonusPct: 19.8,
    consumeRatio: 1.0,
    consumeDiscountLabel: '',
    checkinDailyDesc: 'D1-3 领 15 分 · D4-6 领 25 分',
    checkinDay7Chest: 180,
    checkinWeeklyMax: 300,
    channelPerk: '免费接入防降智小班池',
    exclusivePerk: '低并发防降智小班池 · 周满签 300 分（一杯奶茶）',
    perkSummary: '主力档开业合计 +19.8% · 免费接入防降智小班池',
    unlocksCheckinChest: true,
    tone: 'blackgold',
  },
  {
    code: 'blackdiamond',
    group: 'default',
    level: 7,
    name: '黑钻会员',
    shortName: '黑钻',
    threshold: 588,
    upgradeGift: 2000,
    memberBonusPct: 10,
    bonusPct: 21.8,
    consumeRatio: 1.0,
    consumeDiscountLabel: '',
    checkinDailyDesc: 'D1-3 领 15 分 · D4-6 领 25 分',
    checkinDay7Chest: 180,
    checkinWeeklyMax: 300,
    channelPerk: '顶配极速通道 + 独享月卡优先配额',
    exclusivePerk: '会员基础 +10% 叠开业优惠 · 累计 4,800 晋级礼',
    perkSummary: '主力档开业合计 +21.8% · 顶配极速通道与优先配额',
    unlocksCheckinChest: true,
    tone: 'blackdiamond',
  },
] as const

export const TIER_MAP: Record<MemberTierCode, MemberTierSpec> = Object.fromEntries(
  MEMBERSHIP_TIERS.map((tier) => [tier.code, tier]),
) as Record<MemberTierCode, MemberTierSpec>

export type RechargeSkuCode =
  | 'card_6'
  | 'card_18'
  | 'card_38'
  | 'card_68'
  | 'card_98'

export interface RechargeSkuSpec {
  code: RechargeSkuCode
  name: string
  subtitle: string
  priceCny: number
  basePoints: number
  /** Exact V6 opening offer bonus points (¥6: 0, ¥18: +90, ¥38: +450, ¥68: +1000, ¥98: +1500) */
  extraBonusPoints: number
  /** Opening offer bonus % shown in top-right badge (¥6: 0, ¥18: +5%, ¥38: +11.8%, ¥68: +14.7%, ¥98: +15.3%) */
  extraBonusPct: number
  featured?: boolean
  featuredTag?: string
  subtleTag?: string
}

export const RECHARGE_SKUS: readonly RechargeSkuSpec[] = [
  {
    code: 'card_6',
    name: '体验卡',
    subtitle: '零水分基准档 · 轻装试水',
    priceCny: 6,
    basePoints: 600,
    extraBonusPoints: 0,
    extraBonusPct: 0,
  },
  {
    code: 'card_18',
    name: '课设卡',
    subtitle: '开业优惠 · 应付单次课设',
    priceCny: 18,
    basePoints: 1800,
    extraBonusPoints: 90,
    extraBonusPct: 5,
  },
  {
    code: 'card_38',
    name: '熬夜主力卡',
    subtitle: '开业优惠主推 · 多数同学选择',
    priceCny: 38,
    basePoints: 3800,
    extraBonusPoints: 450,
    extraBonusPct: 11.8,
    featured: true,
    featuredTag: '开业优惠 · 多数同学选择',
  },
  {
    code: 'card_68',
    name: '囤货无忧卡',
    subtitle: '开业优惠多赠 · 囤货更划算',
    priceCny: 68,
    basePoints: 6800,
    extraBonusPoints: 1000,
    extraBonusPct: 14.7,
  },
  {
    code: 'card_98',
    name: '进阶直通卡',
    subtitle: '一步升铂金 · 享开业多赠',
    priceCny: 98,
    basePoints: 9800,
    extraBonusPoints: 1500,
    extraBonusPct: 15.3,
  },
] as const

export interface BonusReasonItem {
  id: 'member' | 'sku' | 'activity' | 'upgrade'
  label: string
  /** Formatted percentage contribution, e.g. '+8%' or '+9.2%' */
  pctLabel: string
  points: number
  tone: 'default' | 'sku' | 'activity' | 'upgrade'
}

export interface ComputedSkuOffer {
  sku: RechargeSkuSpec
  priceCny: number
  basePoints: number
  memberBonusPct: number
  memberBonusPoints: number
  skuExtraBonusPct: number
  skuExtraBonusPoints: number
  activityBonusPct: number
  activityBonusPoints: number
  cornerExtraPct: number
  rechargeBonusPoints: number
  unlockedTiers: MemberTierSpec[]
  upgradeGiftTotal: number
  totalBonusPoints: number
  totalBonusPct: number
  grandTotalPoints: number
  reasons: BonusReasonItem[]
  isOtoApplied: boolean
  effectiveUsd: number
  equivalentUsd: number
  equivalentCny: number
  virtualFold: number
  growthGain: number
  resultingTier: MemberTierSpec
}

export interface GrowthLedgerItem {
  id: number
  event_type: string
  growth_delta: number
  points_delta: number
  price_cny: number
  sku_code: string | null
  tier_after: string
  title: string
  detail: string
  created_at: string
}

export interface RecommendedUpgradePath {
  targetTierCode: MemberTierCode
  targetTierName: string
  gapGrowth: number
  recommendedSkuCode: RechargeSkuCode
  recommendedSkuName: string
  recommendedSkuPriceCny: number
  coversInOnePurchase: boolean
  invitesNeededFor38: number
}

export interface RemoteMembershipSnapshot {
  userId: number
  username: string
  displayName: string
  memberNo: string
  tierCode: MemberTierCode
  growthPoints: number
  totalPaidCny: number
  inviteGrowthPoints: number
  progressPct: number
  pointsToNext: number
  claimedGiftTiers: MemberTierCode[]
  oto: {
    active: boolean
    used: boolean
    expiresAt: string | null
    remainingHours: number
  }
  recommendedUpgrade: RecommendedUpgradePath | null
  recentLedger: GrowthLedgerItem[]
  welcomeBonusAwarded?: number
}

export function formatBonusPct(pct: number): string {
  const rounded = Math.round(pct * 10) / 10
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`
}

export function pointsToOfficialUsd(points: number): number {
  if (!points || points <= 0) return 0
  return points / POINTS_PER_USD
}

export function pointsToOfficialCny(points: number): number {
  if (!points || points <= 0) return 0
  return (points / POINTS_PER_USD) * VIRTUAL_USD_TO_CNY
}

export function formatOfficialUsd(usd: number): string {
  return `$${usd.toFixed(2)}`
}

export function formatOfficialCny(cny: number): string {
  const rounded = Math.round(cny * 10) / 10
  return Number.isInteger(rounded) ? `¥${rounded}` : `¥${rounded.toFixed(1)}`
}

export function getTierByCode(code?: string | null): MemberTierSpec {
  if (!code) return TIER_MAP.normal
  const normalized = code.trim().toLowerCase().replaceAll(/[\s_-]+/g, '')
  const aliases: Record<string, MemberTierCode> = {
    default: 'normal',
    normal: 'normal',
    silver: 'silver',
    vip1: 'silver',
    gold: 'gold',
    vip2: 'gold',
    platinum: 'platinum',
    vip3: 'platinum',
    diamond: 'diamond',
    vip4: 'diamond',
    blackgold: 'blackgold',
    vip5: 'blackgold',
    blackdiamond: 'blackdiamond',
    vip6: 'blackdiamond',
  }
  const matched = aliases[normalized]
  return matched ? TIER_MAP[matched] : TIER_MAP.normal
}

export function getTierByGrowth(growthPoints: number): MemberTierSpec {
  let current = MEMBERSHIP_TIERS[0]
  for (const tier of MEMBERSHIP_TIERS) {
    if (growthPoints >= tier.threshold) {
      current = tier
    }
  }
  return current
}

export function getNextTier(tier: MemberTierSpec): MemberTierSpec | null {
  const idx = MEMBERSHIP_TIERS.findIndex((t) => t.code === tier.code)
  if (idx < 0 || idx >= MEMBERSHIP_TIERS.length - 1) return null
  return MEMBERSHIP_TIERS[idx + 1]
}

export function buildRecommendedUpgradeForGap(
  targetTier: MemberTierSpec,
  growthPoints: number,
): RecommendedUpgradePath {
  const gapGrowth = Math.max(0, targetTier.threshold - growthPoints)
  const exactSku =
    RECHARGE_SKUS.find((s) => s.priceCny >= gapGrowth) ??
    RECHARGE_SKUS.at(-1) ??
    RECHARGE_SKUS[0]
  const invitesNeededFor38 = Math.max(1, Math.ceil(gapGrowth / 15))
  return {
    targetTierCode: targetTier.code,
    targetTierName: targetTier.name,
    gapGrowth,
    recommendedSkuCode: exactSku.code,
    recommendedSkuName: exactSku.name,
    recommendedSkuPriceCny: exactSku.priceCny,
    coversInOnePurchase: exactSku.priceCny >= gapGrowth,
    invitesNeededFor38,
  }
}

export function computeSkuOffer(
  currentTier: MemberTierSpec,
  currentGrowth: number,
  sku: RechargeSkuSpec,
  otoActive: boolean,
  claimedGiftTiers?: readonly MemberTierCode[],
): ComputedSkuOffer {
  const effectiveGrowth = Math.max(currentGrowth, currentTier.threshold)
  const growthGain = sku.priceCny
  const nextGrowth = effectiveGrowth + growthGain
  const resultingTier = getTierByGrowth(nextGrowth)

  const claimedSet = claimedGiftTiers ? new Set(claimedGiftTiers) : null
  const unlockedTiers = MEMBERSHIP_TIERS.filter((t) =>
    claimedSet
      ? t.level > 1 && t.level <= resultingTier.level && !claimedSet.has(t.code)
      : t.level > currentTier.level && t.level <= resultingTier.level,
  )
  const upgradeGiftTotal = unlockedTiers.reduce((sum, t) => sum + t.upgradeGift, 0)

  const memberBonusPct = resultingTier.memberBonusPct
  const memberBonusPoints = Math.round((sku.basePoints * memberBonusPct) / 100)

  const skuExtraBonusPoints = sku.extraBonusPoints
  const skuExtraBonusPct = sku.extraBonusPct

  let isOtoApplied = false
  let activityBonusPct = 0
  if (
    sku.code === 'card_38' &&
    otoActive &&
    resultingTier.level < TIER_MAP.diamond.level
  ) {
    isOtoApplied = true
    activityBonusPct = Math.max(
      0,
      TIER_MAP.diamond.memberBonusPct - resultingTier.memberBonusPct,
    )
  }
  const activityBonusPoints = Math.round((sku.basePoints * activityBonusPct) / 100)

  const cornerExtraPct = Math.round((skuExtraBonusPct + activityBonusPct) * 10) / 10
  const rechargeBonusPoints =
    memberBonusPoints + skuExtraBonusPoints + activityBonusPoints

  const totalBonusPoints = rechargeBonusPoints + upgradeGiftTotal
  const totalBonusPct =
    sku.basePoints > 0
      ? Math.round(((totalBonusPoints / sku.basePoints) * 100) * 10) / 10
      : 0
  const grandTotalPoints = sku.basePoints + totalBonusPoints

  const reasons: BonusReasonItem[] = []
  if (memberBonusPoints > 0) {
    reasons.push({
      id: 'member',
      label: `${resultingTier.shortName}会员基础`,
      pctLabel: `+${formatBonusPct(memberBonusPct)}`,
      points: memberBonusPoints,
      tone: 'default',
    })
  }
  if (skuExtraBonusPoints > 0) {
    reasons.push({
      id: 'sku',
      label: '开业优惠 · 额外多赠',
      pctLabel: `+${formatBonusPct(skuExtraBonusPct)}`,
      points: skuExtraBonusPoints,
      tone: 'sku',
    })
  }
  if (activityBonusPoints > 0) {
    reasons.push({
      id: 'activity',
      label: '72h 追单活动',
      pctLabel: `+${formatBonusPct(activityBonusPct)}`,
      points: activityBonusPoints,
      tone: 'activity',
    })
  }
  if (upgradeGiftTotal > 0) {
    const upgradePct = (upgradeGiftTotal / sku.basePoints) * 100
    reasons.push({
      id: 'upgrade',
      label:
        unlockedTiers.length > 1
          ? `连升${resultingTier.shortName}礼金`
          : `升${resultingTier.shortName}礼金`,
      pctLabel: `+${formatBonusPct(upgradePct)}`,
      points: upgradeGiftTotal,
      tone: 'upgrade',
    })
  }

  const activeRatio = resultingTier.consumeRatio
  const equivalentUsd = pointsToOfficialUsd(grandTotalPoints)
  const equivalentCny = pointsToOfficialCny(grandTotalPoints)
  const effectiveUsd = equivalentUsd / activeRatio
  const virtualFold = (sku.priceCny / (effectiveUsd * VIRTUAL_USD_TO_CNY)) * 10

  return {
    sku,
    priceCny: sku.priceCny,
    basePoints: sku.basePoints,
    memberBonusPct,
    memberBonusPoints,
    skuExtraBonusPct,
    skuExtraBonusPoints,
    activityBonusPct,
    activityBonusPoints,
    cornerExtraPct,
    rechargeBonusPoints,
    unlockedTiers,
    upgradeGiftTotal,
    totalBonusPoints,
    totalBonusPct,
    grandTotalPoints,
    reasons,
    isOtoApplied,
    effectiveUsd,
    equivalentUsd,
    equivalentCny,
    virtualFold,
    growthGain,
    resultingTier,
  }
}

export function quotaToPoints145(
  quota: number,
  quotaPerUnit = DEFAULT_QUOTA_PER_UNIT,
): number {
  if (!quota || quota <= 0) return 0
  const raw = (quota / (quotaPerUnit || DEFAULT_QUOTA_PER_UNIT)) * POINTS_PER_USD
  if (raw > 0 && raw < 1) return Number(raw.toFixed(1))
  return Math.round(raw)
}

export function quotaToUsd(
  quota: number,
  quotaPerUnit = DEFAULT_QUOTA_PER_UNIT,
): number {
  if (!quota || quota <= 0) return 0
  return quota / (quotaPerUnit || DEFAULT_QUOTA_PER_UNIT)
}

/* ==========================================================================
   Growth Backend API Client (`/api/ag/*`) — Graceful Fallback when Offline
   ========================================================================== */
const notifiedWelcomeUsers = new Set<number>()

export function notifyWelcomeBonusOnce(userId: number, awarded: number): void {
  const uid = Number(userId || 0)
  const pts = Number(awarded || 0)
  if (pts <= 0 || notifiedWelcomeUsers.has(uid)) return
  notifiedWelcomeUsers.add(uid)
  toast.success(`欢迎加入反基米！已自动发放 ${pts} 积分新人体验礼`)
}

export async function fetchGrowthMembership(): Promise<RemoteMembershipSnapshot | null> {
  try {
    const res = await api.get('/api/ag/membership', {
      skipErrorHandler: true,
    })
    const body = res?.data as
      | { success?: boolean; data?: RemoteMembershipSnapshot }
      | undefined
    if (body?.success && body.data) {
      const awarded = Number(body.data.welcomeBonusAwarded || 0)
      if (awarded > 0) {
        try {
          const selfRes = await getSelf()
          if (selfRes?.success && selfRes.data) {
            const auth = useAuthStore.getState().auth
            auth.setUser({ ...(auth.user ?? selfRes.data), ...selfRes.data })
          }
        } catch {
          // Ignore transient balance refresh failure; next poll will reflect updated quota
        }
        notifyWelcomeBonusOnce(Number(body.data.userId || 0), awarded)
      }
      return body.data
    }
    return null
  } catch {
    return null
  }
}

export type GrowthRedeemResult =
  | {
      status: 'redeemed'
      message: string
      grandTotalPoints: number
      resultingTierCode: MemberTierCode
      upgradeGiftTotal: number
    }
  | { status: 'fallback' }
  | { status: 'error'; message: string }

export async function redeemGrowthCode(code: string): Promise<GrowthRedeemResult> {
  try {
    const res = await api.post(
      '/api/ag/recharge/redeem',
      { code },
      { skipErrorHandler: true },
    )
    const body = res?.data as
      | {
          success?: boolean
          code?: string
          message?: string
          data?: {
            grandTotalPoints?: number
            resultingTierCode?: MemberTierCode
            upgradeGiftTotal?: number
          }
        }
      | undefined

    if (!body || typeof body !== 'object' || typeof body.success !== 'boolean') {
      return { status: 'fallback' }
    }
    if (body.success && body.data) {
      return {
        status: 'redeemed',
        message: body.message || '充能成功！积分已实时到账',
        grandTotalPoints: Number(body.data.grandTotalPoints || 0),
        resultingTierCode: body.data.resultingTierCode || 'normal',
        upgradeGiftTotal: Number(body.data.upgradeGiftTotal || 0),
      }
    }
    if (body.code === 'FALLBACK_NEWAPI') {
      return { status: 'fallback' }
    }
    return { status: 'error', message: body.message || '卡密核销失败' }
  } catch (err) {
    const status = (err as { response?: { status?: number; data?: { code?: string; message?: string } } })?.response?.status
    const errData = (err as { response?: { data?: { code?: string; message?: string } } })?.response?.data
    if (status === 404 || errData?.code === 'FALLBACK_NEWAPI') {
      return { status: 'fallback' }
    }
    if (status === 409) {
      return { status: 'error', message: errData?.message || '该充能卡密已被核销' }
    }
    return { status: 'fallback' }
  }
}

/* ==========================================================================
   Dev-Only Local Member Tier Preview Store (Tree-shaken out in production)
   ========================================================================== */
export interface DevPreviewState {
  tierOverride: MemberTierCode | null
  otoActive: boolean
  otoRemainingHours: number
}

const DEV_STORAGE_KEY = 'ag:dev-member-preview:v1'

function readInitialDevPreview(): DevPreviewState {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return { tierOverride: null, otoActive: false, otoRemainingHours: 68 }
  }
  const params = new URLSearchParams(window.location.search)
  const urlTier = params.get('tier')
  const urlOto = params.get('oto')
  if (urlTier || urlOto) {
    const tierOverride = urlTier ? getTierByCode(urlTier).code : null
    const otoActive = urlOto === '1' || urlOto === 'true'
    return { tierOverride, otoActive, otoRemainingHours: 68 }
  }
  try {
    const raw = window.localStorage.getItem(DEV_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DevPreviewState>
      return {
        tierOverride:
          parsed.tierOverride && parsed.tierOverride in TIER_MAP
            ? parsed.tierOverride
            : null,
        otoActive: Boolean(parsed.otoActive),
        otoRemainingHours: Number(parsed.otoRemainingHours || 68),
      }
    }
  } catch {
    // ignore
  }
  return { tierOverride: null, otoActive: false, otoRemainingHours: 68 }
}

let devPreviewSnapshot: DevPreviewState = readInitialDevPreview()
const devPreviewListeners = new Set<() => void>()

export function setDevMemberPreview(patch: Partial<DevPreviewState>) {
  if (!import.meta.env.DEV) return
  devPreviewSnapshot = { ...devPreviewSnapshot, ...patch }
  try {
    window.localStorage.setItem(DEV_STORAGE_KEY, JSON.stringify(devPreviewSnapshot))
  } catch {
    // ignore
  }
  for (const listener of devPreviewListeners) {
    listener()
  }
}

export function useDevMemberPreview(): DevPreviewState {
  return useSyncExternalStore(
    (cb) => {
      devPreviewListeners.add(cb)
      return () => devPreviewListeners.delete(cb)
    },
    () => devPreviewSnapshot,
    () => devPreviewSnapshot,
  )
}

export interface ResolvedMemberState {
  tier: MemberTierSpec
  nextTier: MemberTierSpec | null
  growthPoints: number
  totalPaidCny: number
  inviteGrowthPoints: number
  progressPct: number
  pointsToNext: number
  memberNo: string
  otoActive: boolean
  otoRemainingHours: number
  claimedGiftTiers: MemberTierCode[]
  recentLedger: GrowthLedgerItem[]
  recommendedUpgrade: RecommendedUpgradePath | null
  backendConnected: boolean
  isLoadingRemote: boolean
  isPreviewing: boolean
  welcomeBonusAwarded: number
}

export function useMemberState(): ResolvedMemberState {
  const user = useAuthStore((s) => s.auth.user)
  const preview = useDevMemberPreview()

  const { data: remote, isLoading: isLoadingRemote } = useQuery({
    queryKey: ['ag-membership', user?.id ?? 'anon'],
    queryFn: fetchGrowthMembership,
    enabled: Boolean(user?.id),
    staleTime: 30_000,
    retry: false,
  })

  const realTier = remote
    ? getTierByCode(remote.tierCode)
    : getTierByCode(user?.group)
  const isPreviewing = import.meta.env.DEV && preview.tierOverride !== null
  const tier =
    isPreviewing && preview.tierOverride ? TIER_MAP[preview.tierOverride] : realTier
  const nextTier = getNextTier(tier)

  let growthPoints = realTier.threshold
  if (isPreviewing) {
    growthPoints = tier.threshold
  } else if (remote) {
    growthPoints = Math.max(Number(remote.growthPoints || 0), realTier.threshold)
  }

  const totalPaidCny = isPreviewing
    ? tier.threshold
    : Number(remote?.totalPaidCny || 0)
  const inviteGrowthPoints = isPreviewing
    ? 0
    : Number(remote?.inviteGrowthPoints || 0)

  const progressPct = nextTier
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((growthPoints - tier.threshold) /
              Math.max(1, nextTier.threshold - tier.threshold)) *
              100,
          ),
        ),
      )
    : 100

  const pointsToNext = nextTier ? Math.max(0, nextTier.threshold - growthPoints) : 0
  const numericId = Number(user?.id || remote?.userId || 0)
  const memberNo =
    remote?.memberNo ||
    (numericId > 0 ? `NO.${String(numericId).padStart(4, '0')}` : 'NO.0001')

  const otoActive = isPreviewing
    ? Boolean(preview.otoActive) && tier.level < TIER_MAP.diamond.level
    : Boolean(
        (remote?.oto?.active || (import.meta.env.DEV && preview.otoActive)) &&
          tier.level < TIER_MAP.diamond.level,
      )
  const otoRemainingHours =
    !isPreviewing && remote?.oto?.active
      ? remote.oto.remainingHours
      : preview.otoRemainingHours

  const claimedGiftTiers: MemberTierCode[] = isPreviewing
    ? MEMBERSHIP_TIERS.filter((t) => t.level > 1 && t.level <= tier.level).map(
        (t) => t.code,
      )
    : remote?.claimedGiftTiers ??
      MEMBERSHIP_TIERS.filter((t) => t.level > 1 && t.level <= tier.level).map(
        (t) => t.code,
      )

  const recommendedUpgrade = nextTier
    ? buildRecommendedUpgradeForGap(nextTier, growthPoints)
    : null

  return {
    tier,
    nextTier,
    growthPoints,
    totalPaidCny,
    inviteGrowthPoints,
    progressPct,
    pointsToNext,
    memberNo,
    otoActive,
    otoRemainingHours,
    claimedGiftTiers,
    recentLedger: remote?.recentLedger ?? [],
    recommendedUpgrade,
    backendConnected: Boolean(remote),
    isLoadingRemote,
    isPreviewing,
    welcomeBonusAwarded: Number(remote?.welcomeBonusAwarded || 0),
  }
}
