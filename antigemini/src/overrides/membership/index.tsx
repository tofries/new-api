import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Award,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  Gem,
  Gift,
  History,
  Lock,
  Percent,
  Shield,
  Sparkles,
  TrendingUp,
  UserPlus,
  Wallet,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { SectionPageLayout } from '@/components/layout'
import {
  CardStaggerContainer,
  CardStaggerItem,
} from '@/components/page-transition'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ROLE } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

import { MemberBadge } from '../../components/member-badge'
import {
  buildRecommendedUpgradeForGap,
  MEMBERSHIP_TIERS,
  TIER_MAP,
  useMemberState,
  type MemberTierCode,
  type MemberTierSpec,
} from '../../memphis/membership'

function TierEmblem({
  code,
  className = 'size-5',
}: {
  code: MemberTierCode
  className?: string
}) {
  switch (code) {
    case 'blackdiamond':
      return <Gem className={className} />
    case 'blackgold':
      return <Crown className={className} />
    case 'diamond':
      return <Sparkles className={className} />
    case 'platinum':
    case 'gold':
      return <Award className={className} />
    default:
      return <Shield className={className} />
  }
}

function formatLedgerTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function MembershipPage() {
  const member = useMemberState()
  const isAdmin = (useAuthStore((s) => s.auth.user?.role ?? ROLE.GUEST)) >= ROLE.ADMIN
  const [selectedCode, setSelectedCode] = useState<MemberTierCode>(member.tier.code)

  // Follow current member tier when user switches dev preview or upgrades live
  useEffect(() => {
    setSelectedCode(member.tier.code)
  }, [member.tier.code])

  const selectedTier: MemberTierSpec = TIER_MAP[selectedCode] ?? member.tier
  const selectedIdx = MEMBERSHIP_TIERS.findIndex((t) => t.code === selectedTier.code)
  const isViewingCurrent = selectedTier.code === member.tier.code
  const isSelectedUnlocked = member.growthPoints >= selectedTier.threshold
  const isSelectedHigher = selectedTier.level > member.tier.level
  const isSelectedLower = selectedTier.level < member.tier.level

  const claimedSet = useMemo(
    () => new Set(member.claimedGiftTiers),
    [member.claimedGiftTiers],
  )

  // Gap & progress metrics tailored to whichever card the user is currently inspecting
  const heroTargetTier = isViewingCurrent ? member.nextTier : isSelectedHigher ? selectedTier : null
  const heroGapGrowth = heroTargetTier
    ? Math.max(0, heroTargetTier.threshold - member.growthPoints)
    : 0
  const heroProgressPct = isViewingCurrent
    ? member.progressPct
    : isSelectedHigher
      ? Math.min(
          100,
          Math.max(
            4,
            Math.round((member.growthPoints / Math.max(1, selectedTier.threshold)) * 100),
          ),
        )
      : 100

  const heroUpgradePath = useMemo(
    () =>
      heroTargetTier
        ? buildRecommendedUpgradeForGap(heroTargetTier, member.growthPoints)
        : null,
    [heroTargetTier, member.growthPoints],
  )

  const cumulativeFutureGifts = useMemo(() => {
    if (!heroTargetTier) return 0
    return MEMBERSHIP_TIERS.filter(
      (t) =>
        t.level > member.tier.level &&
        t.level <= heroTargetTier.level &&
        !claimedSet.has(t.code),
    ).reduce((sum, t) => sum + t.upgradeGift, 0)
  }, [heroTargetTier, member.tier.level, claimedSet])

  const totalEarnedGifts = useMemo(
    () =>
      MEMBERSHIP_TIERS.filter((t) => claimedSet.has(t.code)).reduce(
        (sum, t) => sum + t.upgradeGift,
        0,
      ),
    [claimedSet],
  )

  const handleStepTier = (delta: number) => {
    const nextIdx = Math.min(
      MEMBERSHIP_TIERS.length - 1,
      Math.max(0, selectedIdx + delta),
    )
    setSelectedCode(MEMBERSHIP_TIERS[nextIdx].code)
  }

  const isDarkCard =
    selectedTier.code === 'blackgold' || selectedTier.code === 'blackdiamond'

  const perkItems = [
    {
      key: 'base-bonus',
      icon: Percent,
      title: '全档位会员基础加赠',
      value: `+${selectedTier.memberBonusPct}%`,
      desc:
        selectedTier.memberBonusPct > 0
          ? `充任意档位（含 ¥6 体验卡）均自动享受 +${selectedTier.memberBonusPct}% 会员基础加赠`
          : '升级至白银（累计 6 成长值）起全档位解锁 +4%～+24% 会员基础加赠',
      active: isSelectedUnlocked && selectedTier.memberBonusPct > 0,
    },
    {
      key: 'big-bonus',
      icon: Flame,
      title: '大档充能满额加赠',
      value: `+${selectedTier.bonusPct}%`,
      desc: `¥38 / ¥68 / ¥98 叠加 +42% 档位加赠，本级合计 +${selectedTier.bonusPct}%（平价不减扣）`,
      active: isSelectedUnlocked,
    },
    {
      key: 'consume-discount',
      icon: Zap,
      title: '全站积分消耗折扣',
      value: selectedTier.consumeDiscountLabel,
      desc:
        selectedTier.consumeRatio < 1
          ? `每次调用模型均自动按 ${selectedTier.consumeDiscountLabel} 结算，启动器热敏小票双行可见`
          : '升级白银（99 折）起生效，黑钻最高享全站 88 折积分消耗',
      active: isSelectedUnlocked && selectedTier.consumeRatio < 1,
    },
    {
      key: 'upgrade-gift',
      icon: Gift,
      title: '本级晋级礼金',
      value:
        selectedTier.upgradeGift > 0
          ? `+${selectedTier.upgradeGift.toLocaleString()} 分`
          : '注册礼 300 分',
      desc:
        selectedTier.upgradeGift > 0
          ? claimedSet.has(selectedTier.code)
            ? `已解锁并自动入账主余额（全 7 级累计可领 4,800 晋级礼金）`
            : `首次达到 ${selectedTier.threshold} 成长值即一次性发放，永久有效`
          : '凭邀请码注册即领 300 积分（约等值官价 ¥15 一杯奶茶算力）',
      active: isSelectedUnlocked,
    },
    {
      key: 'checkin-chest',
      icon: CalendarCheck,
      title: '每日签到与 7 天宝箱',
      value: `周满 ${selectedTier.checkinWeeklyMax} 分`,
      desc:
        selectedTier.checkinDay7Chest > 0
          ? `${selectedTier.checkinDailyDesc}，第 7 天开启 +${selectedTier.checkinDay7Chest} 分连签宝箱`
          : `${selectedTier.checkinDailyDesc}；升级白银后解锁 7 天连签大宝箱`,
      active: isSelectedUnlocked,
    },
    {
      key: 'channel-perk',
      icon: Crown,
      title: '专属通道与身份特权',
      value: selectedTier.channelPerk,
      desc: selectedTier.exclusivePerk,
      active: isSelectedUnlocked,
    },
  ]

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>会员中心</SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        <div className='flex items-center gap-2'>
          {isAdmin ? (
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-xs'
              render={<Link to={'/admin-growth' as never} />}
            >
              <Crown className='size-3.5' />
              成长卡密运营
            </Button>
          ) : null}
          {member.nextTier && member.recommendedUpgrade ? (
            <Button
              size='sm'
              className='h-8 gap-1.5 text-xs'
              render={
                <Link
                  to={
                    `/wallet?sku=${member.recommendedUpgrade.recommendedSkuCode}` as never
                  }
                />
              }
            >
              <Wallet className='size-3.5' />
              去充能升级
            </Button>
          ) : (
            <Button
              size='sm'
              className='h-8 gap-1.5 text-xs'
              render={<Link to='/wallet' />}
            >
              <Wallet className='size-3.5' />
              前往充能
            </Button>
          )}
        </div>
      </SectionPageLayout.Actions>

      <SectionPageLayout.Content>
        <CardStaggerContainer className='mx-auto flex w-full max-w-7xl flex-col gap-5 sm:gap-6'>
          {/* 1. 美团 / 携程风：顶部 7 级等级阶梯切换条 + 交互式金属质感会员卡 */}
          <CardStaggerItem>
            <div className='space-y-3.5'>
              {/* 7 级可点选里程碑轨 */}
              <div
                className='bg-card flex items-center gap-1.5 overflow-x-auto rounded-2xl border-2 p-2'
                role='tablist'
                aria-label='切换查看各会员等级权益'
              >
                {MEMBERSHIP_TIERS.map((tier) => {
                  const unlocked = member.growthPoints >= tier.threshold
                  const current = tier.code === member.tier.code
                  const active = tier.code === selectedTier.code

                  return (
                    <button
                      key={tier.code}
                      type='button'
                      role='tab'
                      aria-selected={active}
                      data-vip-tab={tier.code}
                      onClick={() => setSelectedCode(tier.code)}
                      className={cn(
                        'relative flex min-w-[92px] flex-1 flex-col items-center gap-0.5 rounded-xl px-2.5 py-2 text-center transition-all duration-150 focus-visible:outline-none',
                        active
                          ? 'ag-vip-tab-active'
                          : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                      )}
                    >
                      <div className='flex items-center gap-1 text-xs font-bold whitespace-nowrap'>
                        {current ? (
                          <span
                            className='inline-block size-1.5 rounded-full bg-amber-500'
                            aria-hidden='true'
                          />
                        ) : unlocked ? (
                          <Check className='size-3 text-emerald-600 dark:text-emerald-400' />
                        ) : (
                          <Lock className='size-2.5 opacity-55' />
                        )}
                        <span>{tier.shortName}</span>
                      </div>
                      <span className='font-mono text-[10px] opacity-75 tabular-nums'>
                        {current
                          ? '当前等级'
                          : tier.threshold === 0
                            ? '0 成长值'
                            : `${tier.threshold} 成长值`}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* 交互式金属质感会员主卡（含清晰进度条与「还差什么」行动指引） */}
              <div
                data-vip-hero={selectedTier.code}
                className={cn(
                  'ag-vip-hero-card relative overflow-hidden rounded-2xl border-2 transition-all duration-200',
                  `ag-vip-hero-${selectedTier.code}`,
                )}
              >
                {/* 装饰几何纹理 */}
                <div
                  aria-hidden='true'
                  className='pointer-events-none absolute -top-12 -right-12 size-52 rounded-full opacity-20 blur-2xl'
                  style={{
                    background: isDarkCard
                      ? 'radial-gradient(circle, #ffd23f 0%, transparent 70%)'
                      : 'radial-gradient(circle, #ffffff 0%, transparent 70%)',
                  }}
                />

                <div className='relative p-5 sm:p-6'>
                  {/* 卡顶：身份头衔 + 状态标签 + 左右翻卡箭头 */}
                  <div className='flex flex-wrap items-start justify-between gap-3'>
                    <div className='flex items-center gap-3'>
                      <div
                        className={cn(
                          'flex size-12 shrink-0 items-center justify-center rounded-2xl border-2',
                          isDarkCard
                            ? 'border-amber-300/40 bg-white/10 text-amber-200'
                            : 'border-black/15 bg-white/75 text-neutral-900',
                        )}
                      >
                        <TierEmblem code={selectedTier.code} className='size-6' />
                      </div>

                      <div>
                        <div className='flex flex-wrap items-center gap-2'>
                          <h2 className='text-xl font-black tracking-tight sm:text-2xl'>
                            {selectedTier.name}
                          </h2>
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                              isViewingCurrent
                                ? isDarkCard
                                  ? 'bg-amber-300 text-neutral-950'
                                  : 'bg-neutral-900 text-amber-300'
                                : isSelectedUnlocked
                                  ? isDarkCard
                                    ? 'bg-emerald-400/20 text-emerald-200'
                                    : 'bg-emerald-600/15 text-emerald-800'
                                  : isDarkCard
                                    ? 'bg-white/12 text-white/85'
                                    : 'bg-black/8 text-neutral-700',
                            )}
                          >
                            {isViewingCurrent
                              ? '当前等级'
                              : isSelectedUnlocked
                                ? '已解锁'
                                : `差 ${heroGapGrowth} 成长值解锁`}
                          </span>
                        </div>
                        <div className='mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs opacity-80'>
                          <span className='font-mono font-semibold'>
                            {member.memberNo}
                          </span>
                          <span>·</span>
                          <span>成长值永久有效，永不掉级</span>
                          {member.otoActive ? (
                            <>
                              <span>·</span>
                              <span className='inline-flex items-center gap-1 font-semibold'>
                                <Clock className='size-3' />
                                72h 追单活动剩余 {member.otoRemainingHours}h
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* 左右切卡按钮 */}
                    <div className='flex items-center gap-1.5'>
                      {!isViewingCurrent ? (
                        <button
                          type='button'
                          onClick={() => setSelectedCode(member.tier.code)}
                          className={cn(
                            'rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors',
                            isDarkCard
                              ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                              : 'border-black/15 bg-white/75 text-neutral-900 hover:bg-white',
                          )}
                        >
                          回到我的等级
                        </button>
                      ) : null}
                      <button
                        type='button'
                        disabled={selectedIdx <= 0}
                        onClick={() => handleStepTier(-1)}
                        aria-label='查看上一等级'
                        className={cn(
                          'flex size-8 items-center justify-center rounded-lg border transition-colors disabled:opacity-35',
                          isDarkCard
                            ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                            : 'border-black/15 bg-white/75 text-neutral-900 hover:bg-white',
                        )}
                      >
                        <ChevronLeft className='size-4' />
                      </button>
                      <button
                        type='button'
                        disabled={selectedIdx >= MEMBERSHIP_TIERS.length - 1}
                        onClick={() => handleStepTier(1)}
                        aria-label='查看下一等级'
                        className={cn(
                          'flex size-8 items-center justify-center rounded-lg border transition-colors disabled:opacity-35',
                          isDarkCard
                            ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                            : 'border-black/15 bg-white/75 text-neutral-900 hover:bg-white',
                        )}
                      >
                        <ChevronRight className='size-4' />
                      </button>
                    </div>
                  </div>

                  {/* 卡中：三项核心数值一目了然 */}
                  <div className='mt-5 grid grid-cols-3 gap-2.5 sm:gap-4'>
                    <div
                      className={cn(
                        'rounded-xl border px-3.5 py-2.5',
                        isDarkCard
                          ? 'border-white/15 bg-white/8'
                          : 'border-black/10 bg-white/65',
                      )}
                    >
                      <div className='text-[11px] font-medium opacity-75'>
                        会员基础 / 大档加赠
                      </div>
                      <div className='mt-1 flex items-baseline gap-1.5 font-mono tabular-nums'>
                        <span className='text-xl font-black sm:text-2xl'>
                          +{selectedTier.memberBonusPct}%
                        </span>
                        <span className='text-xs font-bold opacity-75'>
                          / +{selectedTier.bonusPct}%
                        </span>
                      </div>
                    </div>

                    <div
                      className={cn(
                        'rounded-xl border px-3.5 py-2.5',
                        isDarkCard
                          ? 'border-white/15 bg-white/8'
                          : 'border-black/10 bg-white/65',
                      )}
                    >
                      <div className='text-[11px] font-medium opacity-75'>
                        全站积分消耗
                      </div>
                      <div className='mt-1 flex items-baseline gap-1.5 font-mono tabular-nums'>
                        <span className='text-xl font-black sm:text-2xl'>
                          {selectedTier.consumeDiscountLabel}
                        </span>
                        <span className='hidden text-xs opacity-75 sm:inline'>
                          {selectedTier.consumeRatio < 1 ? '自动生效' : '标准费率'}
                        </span>
                      </div>
                    </div>

                    <div
                      className={cn(
                        'rounded-xl border px-3.5 py-2.5',
                        isDarkCard
                          ? 'border-white/15 bg-white/8'
                          : 'border-black/10 bg-white/65',
                      )}
                    >
                      <div className='text-[11px] font-medium opacity-75'>
                        本级晋级礼金
                      </div>
                      <div className='mt-1 flex items-baseline gap-1.5 font-mono tabular-nums'>
                        <span className='text-xl font-black sm:text-2xl'>
                          {selectedTier.upgradeGift > 0
                            ? `+${selectedTier.upgradeGift.toLocaleString()}`
                            : '300'}
                        </span>
                        <span className='text-xs opacity-75'>
                          {selectedTier.upgradeGift > 0
                            ? claimedSet.has(selectedTier.code)
                              ? '分 · 已领'
                              : '分'
                            : '分注册礼'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 卡底：精准进度条 + 明确告知「离升级还差多少、还差什么」 */}
                  <div
                    data-vip-progress-panel='true'
                    className={cn(
                      'mt-5 rounded-xl border p-3.5 sm:p-4',
                      isDarkCard
                        ? 'border-white/15 bg-black/28'
                        : 'border-black/10 bg-white/75',
                    )}
                  >
                    {heroTargetTier && heroUpgradePath ? (
                      <div className='space-y-3'>
                        <div className='flex flex-wrap items-baseline justify-between gap-2'>
                          <div className='text-sm font-bold'>
                            {isViewingCurrent ? (
                              <>
                                距离下一级「{heroTargetTier.name}」还差{' '}
                                <span className='font-mono text-lg font-black underline decoration-amber-500 decoration-2 underline-offset-4'>
                                  {heroGapGrowth}
                                </span>{' '}
                                成长值
                              </>
                            ) : (
                              <>
                                当前 {member.tier.name} → 升至「{heroTargetTier.name}」还差{' '}
                                <span className='font-mono text-lg font-black underline decoration-amber-500 decoration-2 underline-offset-4'>
                                  {heroGapGrowth}
                                </span>{' '}
                                成长值
                              </>
                            )}
                          </div>
                          <div className='font-mono text-xs font-semibold opacity-80 tabular-nums'>
                            {member.growthPoints} / {heroTargetTier.threshold} 成长值
                          </div>
                        </div>

                        {/* 进度轨 */}
                        <div
                          className={cn(
                            'h-2.5 w-full overflow-hidden rounded-full',
                            isDarkCard ? 'bg-white/15' : 'bg-black/10',
                          )}
                        >
                          <div
                            className='h-full rounded-full transition-all duration-300'
                            style={{
                              width: `${Math.max(4, heroProgressPct)}%`,
                              background: isDarkCard
                                ? 'linear-gradient(90deg, #ffd23f 0%, #fb923c 100%)'
                                : 'linear-gradient(90deg, #111111 0%, #374151 100%)',
                            }}
                          />
                        </div>

                        {/* 还差什么：两条具体可执行升级路径 */}
                        <div className='flex flex-col gap-2 pt-0.5 lg:flex-row lg:items-center lg:justify-between'>
                          <div className='flex flex-wrap items-center gap-2 text-xs'>
                            <span className='font-semibold opacity-80'>
                              怎么升最快：
                            </span>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium',
                                isDarkCard ? 'bg-white/12' : 'bg-black/6',
                              )}
                            >
                              <Wallet className='size-3.5 shrink-0' />
                              {heroUpgradePath.coversInOnePurchase
                                ? `充 ¥${heroUpgradePath.recommendedSkuPriceCny} ${heroUpgradePath.recommendedSkuName}一步达标`
                                : `再累计充能 ¥${heroUpgradePath.gapGrowth}`}
                              {cumulativeFutureGifts > 0
                                ? `（沿途领 +${cumulativeFutureGifts.toLocaleString()} 礼金）`
                                : ''}
                            </span>
                            <span className='opacity-60'>或</span>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium',
                                isDarkCard ? 'bg-white/12' : 'bg-black/6',
                              )}
                            >
                              <UserPlus className='size-3.5 shrink-0' />
                              邀 {heroUpgradePath.invitesNeededFor38} 位好友首充主力卡
                            </span>
                          </div>

                          <div className='flex shrink-0 items-center gap-2'>
                            <Button
                              size='sm'
                              className='h-8 gap-1 text-xs'
                              render={
                                <Link
                                  to={
                                    `/wallet?sku=${heroUpgradePath.recommendedSkuCode}` as never
                                  }
                                />
                              }
                            >
                              去充能升级
                              <ArrowRight className='size-3.5' />
                            </Button>
                            <Button
                              variant='outline'
                              size='sm'
                              className={cn(
                                'h-8 gap-1 text-xs',
                                isDarkCard &&
                                  'border-white/30 bg-white/10 text-white hover:bg-white/20',
                              )}
                              render={<Link to={'/invite' as never} />}
                            >
                              邀好友涨成长值
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : isSelectedLower ? (
                      <div className='flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm'>
                        <div className='flex items-center gap-2 font-semibold'>
                          <Check className='size-4 text-emerald-600 dark:text-emerald-400' />
                          <span>
                            已超越「{selectedTier.name}」· 当前你是{' '}
                            <strong>{member.tier.name}</strong>（累计{' '}
                            <span className='font-mono'>{member.growthPoints}</span>{' '}
                            成长值）
                          </span>
                        </div>
                        {member.nextTier ? (
                          <Button
                            variant='outline'
                            size='sm'
                            className='h-8 text-xs'
                            onClick={() => setSelectedCode(member.nextTier!.code)}
                          >
                            查看下一级「{member.nextTier.name}」
                          </Button>
                        ) : null}
                      </div>
                    ) : (
                      <div className='flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm'>
                        <div className='flex items-center gap-2 font-semibold'>
                          <Gem className='size-4 text-amber-300' />
                          <span>
                            已达最高黑钻等级（累计成长值{' '}
                            <span className='font-mono'>{member.growthPoints}</span>
                            ）· 全站最高 +66% 充能加赠与 88 折积分消耗永久生效
                          </span>
                        </div>
                        <span className='font-mono text-xs opacity-80'>
                          已领礼金 {totalEarnedGifts.toLocaleString()} 分
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </CardStaggerItem>

          {/* 2. 当前所选等级的 6 项专属权益卡片（随顶部会员卡实时切换） */}
          <CardStaggerItem>
            <div className='space-y-3'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-2'>
                  <h3 className='text-base font-black tracking-tight sm:text-lg'>
                    {selectedTier.name} · 专属权益
                  </h3>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                      isSelectedUnlocked
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {isSelectedUnlocked
                      ? '权益已生效'
                      : `升至${selectedTier.shortName}后解锁`}
                  </span>
                </div>
                <span className='text-muted-foreground text-xs'>
                  点击上方任意等级标签可横向对比其他层权益
                </span>
              </div>

              <div
                data-vip-perks-grid={selectedTier.code}
                className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'
              >
                {perkItems.map((item) => (
                  <Card
                    key={item.key}
                    data-card-hover='false'
                    className={cn(
                      'gap-0 py-0 transition-opacity',
                      !isSelectedUnlocked && 'opacity-85',
                    )}
                  >
                    <CardContent className='flex h-full flex-col justify-between gap-2.5 p-4'>
                      <div className='flex items-start justify-between gap-3'>
                        <div className='flex items-center gap-2.5'>
                          <span
                            className={cn(
                              'flex size-9 shrink-0 items-center justify-center rounded-xl border',
                              item.active
                                ? 'border-amber-500/40 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                : 'bg-muted/70 text-muted-foreground',
                            )}
                          >
                            <item.icon className='size-4' />
                          </span>
                          <div className='min-w-0'>
                            <div className='text-xs font-semibold text-muted-foreground'>
                              {item.title}
                            </div>
                            <div className='font-mono text-base font-black tracking-tight'>
                              {item.value}
                            </div>
                          </div>
                        </div>

                        <span
                          className={cn(
                            'shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold',
                            item.active
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {item.active ? '已享' : isSelectedUnlocked ? '基础' : '待解锁'}
                        </span>
                      </div>

                      <p className='text-muted-foreground text-xs leading-relaxed'>
                        {item.desc}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </CardStaggerItem>

          {/* 3. 快速升级成长任务卡（美团成长任务区：清晰告诉你怎么攒成长值） */}
          <CardStaggerItem>
            <div className='space-y-3'>
              <div>
                <h3 className='text-base font-black tracking-tight sm:text-lg'>
                  快速获取成长值
                </h3>
                <p className='text-muted-foreground mt-0.5 text-xs'>
                  成长值来自「算力充能」与「邀请好友首充」，永久累加不清空、不掉级
                </p>
              </div>

              <div className='grid grid-cols-1 gap-3 md:grid-cols-3'>
                <Card data-card-hover='false' className='gap-0 py-0'>
                  <CardContent className='flex h-full flex-col justify-between gap-3 p-4'>
                    <div className='space-y-1.5'>
                      <div className='flex items-center justify-between'>
                        <span className='inline-flex items-center gap-1.5 text-sm font-bold'>
                          <TrendingUp className='size-4 text-amber-600' />
                          算力充能升级
                        </span>
                        <span className='bg-muted rounded-md px-2 py-0.5 font-mono text-[11px] font-bold'>
                          ¥1 = +1 成长值
                        </span>
                      </div>
                      <p className='text-muted-foreground text-xs leading-relaxed'>
                        {member.recommendedUpgrade
                          ? `距「${member.recommendedUpgrade.targetTierName}」差 ${member.recommendedUpgrade.gapGrowth} 成长值，本单达标即按新等级实时结算加赠。`
                          : '你已达黑钻最高等级，每次充能均享最高 +66% 满额加赠。'}
                      </p>
                    </div>
                    <Button
                      size='sm'
                      className='h-8 w-full gap-1 text-xs'
                      render={
                        <Link
                          to={
                            member.recommendedUpgrade
                              ? (`/wallet?sku=${member.recommendedUpgrade.recommendedSkuCode}` as never)
                              : '/wallet'
                          }
                        />
                      }
                    >
                      {member.recommendedUpgrade
                        ? `去充 ¥${member.recommendedUpgrade.recommendedSkuPriceCny} ${member.recommendedUpgrade.recommendedSkuName}`
                        : '去钱包充能'}
                      <ArrowRight className='size-3.5' />
                    </Button>
                  </CardContent>
                </Card>

                <Card data-card-hover='false' className='gap-0 py-0'>
                  <CardContent className='flex h-full flex-col justify-between gap-3 p-4'>
                    <div className='space-y-1.5'>
                      <div className='flex items-center justify-between'>
                        <span className='inline-flex items-center gap-1.5 text-sm font-bold'>
                          <UserPlus className='size-4 text-sky-600' />
                          邀请好友首充
                        </span>
                        <span className='bg-muted rounded-md px-2 py-0.5 font-mono text-[11px] font-bold'>
                          +15～25 成长值
                        </span>
                      </div>
                      <p className='text-muted-foreground text-xs leading-relaxed'>
                        好友首充 ¥38 主力卡，你得 1,000 积分（官价 ¥50 算力）+ 15 成长值；零花费也能靠拉室友冲上黑钻。
                      </p>
                    </div>
                    <Button
                      variant='outline'
                      size='sm'
                      className='h-8 w-full gap-1 text-xs'
                      render={<Link to={'/invite' as never} />}
                    >
                      复制专属邀请链接
                      <ArrowRight className='size-3.5' />
                    </Button>
                  </CardContent>
                </Card>

                <Card data-card-hover='false' className='gap-0 py-0'>
                  <CardContent className='flex h-full flex-col justify-between gap-3 p-4'>
                    <div className='space-y-1.5'>
                      <div className='flex items-center justify-between'>
                        <span className='inline-flex items-center gap-1.5 text-sm font-bold'>
                          <CalendarCheck className='size-4 text-emerald-600' />
                          {member.otoActive ? '72h 追单活动' : '每日签到领宝箱'}
                        </span>
                        <span className='bg-muted rounded-md px-2 py-0.5 font-mono text-[11px] font-bold'>
                          {member.otoActive
                            ? `剩余 ${member.otoRemainingHours}h`
                            : `周满 ${member.tier.checkinWeeklyMax} 分`}
                        </span>
                      </div>
                      <p className='text-muted-foreground text-xs leading-relaxed'>
                        {member.otoActive
                          ? '首单后 72 小时内追充 ¥38 主力卡，可直接跳级按钻石档 +58% 结算，再叠加升级礼金。'
                          : `${member.tier.checkinDailyDesc}；高等级可解锁最高 300 分/周（一杯奶茶）连签宝箱。`}
                      </p>
                    </div>
                    <Button
                      variant='outline'
                      size='sm'
                      className='h-8 w-full gap-1 text-xs'
                      render={
                        <Link
                          to={
                            member.otoActive
                              ? ('/wallet?sku=card_38' as never)
                              : '/dashboard/overview'
                          }
                        />
                      }
                    >
                      {member.otoActive ? '立即享受 72h 追单' : '去概览每日签到'}
                      <ArrowRight className='size-3.5' />
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          </CardStaggerItem>

          {/* 4. 携程风：全 7 级会员权益全景对照表 */}
          <CardStaggerItem>
            <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
              <div className='flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5'>
                <div>
                  <h3 className='text-sm font-black tracking-tight sm:text-base'>
                    全 7 级会员权益一览表
                  </h3>
                  <p className='text-muted-foreground mt-0.5 text-xs'>
                    点选任意一行即可在顶部切换预览该等级会员卡与详细权益
                  </p>
                </div>
                <span className='text-muted-foreground font-mono text-xs'>
                  累计晋级礼金最高 4,800 积分
                </span>
              </div>

              <div className='overflow-x-auto'>
                <table className='w-full min-w-[760px] text-left text-xs'>
                  <thead>
                    <tr className='border-b bg-muted/45 text-muted-foreground'>
                      <th className='px-4 py-2.5 font-semibold'>会员等级</th>
                      <th className='px-3 py-2.5 font-semibold'>升级门槛</th>
                      <th className='px-3 py-2.5 font-semibold'>基础加赠</th>
                      <th className='px-3 py-2.5 font-semibold'>大档合计加赠</th>
                      <th className='px-3 py-2.5 font-semibold'>全站消耗折</th>
                      <th className='px-3 py-2.5 font-semibold'>晋级礼金</th>
                      <th className='px-3 py-2.5 font-semibold'>周满签上限</th>
                      <th className='px-4 py-2.5 font-semibold'>专属通道与特权</th>
                    </tr>
                  </thead>
                  <tbody className='divide-y'>
                    {MEMBERSHIP_TIERS.map((tier) => {
                      const isCurrent = tier.code === member.tier.code
                      const isNext = tier.code === member.nextTier?.code
                      const isFocused = tier.code === selectedTier.code
                      const gap = Math.max(0, tier.threshold - member.growthPoints)

                      return (
                        <tr
                          key={tier.code}
                          onClick={() => setSelectedCode(tier.code)}
                          className={cn(
                            'cursor-pointer transition-colors hover:bg-muted/45',
                            isCurrent && 'bg-amber-50/75 dark:bg-amber-950/25',
                            isFocused && !isCurrent && 'bg-muted/35',
                          )}
                        >
                          <td className='px-4 py-3 whitespace-nowrap'>
                            <div className='flex items-center gap-2'>
                              <MemberBadge tier={tier} size='sm' />
                              {isCurrent ? (
                                <span className='rounded bg-neutral-900 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 dark:bg-amber-300 dark:text-neutral-950'>
                                  当前
                                </span>
                              ) : isNext ? (
                                <span className='rounded border border-amber-500/50 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'>
                                  下一级
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className='px-3 py-3 font-mono whitespace-nowrap tabular-nums'>
                            <div className='font-semibold'>
                              {tier.threshold} 成长值
                            </div>
                            {gap > 0 ? (
                              <div className='text-muted-foreground text-[10px]'>
                                差 {gap}
                              </div>
                            ) : (
                              <div className='text-[10px] text-emerald-700 dark:text-emerald-400'>
                                已达成
                              </div>
                            )}
                          </td>
                          <td className='px-3 py-3 font-mono font-semibold whitespace-nowrap tabular-nums'>
                            +{tier.memberBonusPct}%
                          </td>
                          <td className='px-3 py-3 font-mono font-bold whitespace-nowrap tabular-nums'>
                            +{tier.bonusPct}%
                          </td>
                          <td className='px-3 py-3 font-mono font-semibold whitespace-nowrap tabular-nums'>
                            {tier.consumeDiscountLabel}
                          </td>
                          <td className='px-3 py-3 font-mono whitespace-nowrap tabular-nums'>
                            {tier.upgradeGift > 0 ? (
                              <span className='font-bold text-emerald-700 dark:text-emerald-400'>
                                +{tier.upgradeGift.toLocaleString()} 分
                              </span>
                            ) : (
                              <span className='text-muted-foreground'>—</span>
                            )}
                          </td>
                          <td className='px-3 py-3 font-mono whitespace-nowrap tabular-nums'>
                            {tier.checkinWeeklyMax} 分/周
                          </td>
                          <td className='text-muted-foreground px-4 py-3'>
                            {tier.channelPerk}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </CardStaggerItem>

          {/* 5. 成长值与晋级礼金流水记录 */}
          <CardStaggerItem>
            <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
              <div className='flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5'>
                <div className='flex items-center gap-2'>
                  <History className='text-muted-foreground size-4' />
                  <h3 className='text-sm font-black tracking-tight sm:text-base'>
                    成长值与晋级记录
                  </h3>
                </div>
                <span className='text-muted-foreground font-mono text-xs tabular-nums'>
                  累计充能 ¥{member.totalPaidCny} · 邀请成长 +{member.inviteGrowthPoints}
                </span>
              </div>

              <CardContent className='p-4 sm:p-5'>
                {member.recentLedger.length > 0 ? (
                  <div className='divide-y'>
                    {member.recentLedger.map((entry) => (
                      <div
                        key={entry.id}
                        className='flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between'
                      >
                        <div className='min-w-0'>
                          <div className='flex items-center gap-2 text-sm font-semibold'>
                            <span className='truncate'>{entry.title}</span>
                            <span className='text-muted-foreground font-mono text-[11px] font-normal'>
                              {formatLedgerTime(entry.created_at)}
                            </span>
                          </div>
                          {entry.detail ? (
                            <p className='text-muted-foreground mt-0.5 text-xs'>
                              {entry.detail}
                            </p>
                          ) : null}
                        </div>

                        <div className='flex shrink-0 items-center gap-2 font-mono text-xs font-bold tabular-nums'>
                          {entry.growth_delta > 0 ? (
                            <span className='rounded-md bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'>
                              +{entry.growth_delta} 成长值
                            </span>
                          ) : null}
                          {entry.points_delta > 0 ? (
                            <span className='rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'>
                              +{entry.points_delta.toLocaleString()} 积分
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className='text-muted-foreground flex flex-col items-center justify-center gap-2 py-6 text-center text-xs'>
                    <p>
                      暂无成长记录 — 完成首次充能或邀请好友首充主力卡后，成长值与晋级礼金流水将实时记录在这里。
                    </p>
                    <div className='mt-1 flex items-center gap-2'>
                      <Button
                        size='sm'
                        variant='outline'
                        className='h-8 text-xs'
                        render={<Link to='/wallet' />}
                      >
                        去钱包充能
                      </Button>
                      <Button
                        size='sm'
                        variant='ghost'
                        className='h-8 text-xs'
                        render={<Link to={'/invite' as never} />}
                      >
                        邀请好友赚成长值
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </CardStaggerItem>
        </CardStaggerContainer>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
