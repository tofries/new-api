import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  Flame,
  Gift,
  KeyRound,
  Loader2,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Ticket,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { CopyButton } from '@/components/copy-button'
import { Dialog } from '@/components/dialog'
import { SectionPageLayout } from '@/components/layout'
import {
  CardStaggerContainer,
  CardStaggerItem,
} from '@/components/page-transition'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Wallet as UpstreamWallet } from '@/features/wallet'
import { BillingHistoryDialog } from '@/features/wallet/components/dialogs/billing-history-dialog'
import { CreemConfirmDialog } from '@/features/wallet/components/dialogs/creem-confirm-dialog'
import { PaymentConfirmDialog } from '@/features/wallet/components/dialogs/payment-confirm-dialog'
import { SubscriptionPlansCard } from '@/features/wallet/components/subscription-plans-card'
import { DEFAULT_DISCOUNT_RATE, PAYMENT_TYPES } from '@/features/wallet/constants'
import {
  useCreemPayment,
  usePayment,
  useRedemption,
  useTopupInfo,
  useWaffoPancakePayment,
  useWaffoPayment,
} from '@/features/wallet/hooks'
import {
  dispatchSelectedPayment,
  getDefaultPaymentType,
  getMinTopupAmount,
} from '@/features/wallet/lib'
import type {
  CreemProduct,
  PaymentMethod,
  UserWalletData,
  WaffoPayMethod,
} from '@/features/wallet/types'
import { useStatus } from '@/hooks/use-status'
import { useSystemConfig } from '@/hooks/use-system-config'
import { getSelf } from '@/lib/api'
import { ROLE } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

import { MemberBadge } from '../../components/member-badge'
import {
  computeSkuOffer,
  DEFAULT_QUOTA_PER_UNIT,
  formatBonusPct,
  formatOfficialCny,
  formatOfficialUsd,
  POINTS_PER_USD,
  quotaToPoints145,
  RECHARGE_SKUS,
  redeemGrowthCode,
  useMemberState,
  type RechargeSkuCode,
} from '../../memphis/membership'

const PURCHASE_LINKS_BY_PRICE_CNY: Readonly<Record<number, string>> = {
  6: 'https://wzyp.cn/item/vb52ff',
  18: 'https://wzyp.cn/item/plbkxz',
  38: 'https://wzyp.cn/item/djl6nj',
  68: 'https://wzyp.cn/item/ynbk8w',
}

const WECHAT_PAYMENT_ID_BY_PRICE_CNY: Readonly<Record<number, string>> = {
  98: 'cs2ch9',
}

interface WalletProps {
  initialShowHistory?: boolean
}

export function Wallet(props: WalletProps) {
  const role = useAuthStore((s) => s.auth.user?.role ?? ROLE.GUEST)
  const isAdmin = role >= ROLE.ADMIN
  const [useLegacyAdminView, setUseLegacyAdminView] = useState(false)

  if (isAdmin && useLegacyAdminView) {
    return (
      <div className='relative'>
        <div className='mx-auto flex max-w-7xl justify-end px-4 pt-3'>
          <Button
            variant='outline'
            size='sm'
            className='h-8 gap-1.5 text-xs'
            onClick={() => setUseLegacyAdminView(false)}
          >
            <SlidersHorizontal className='size-3.5' />
            返回新版充能页
          </Button>
        </div>
        <UpstreamWallet {...props} />
      </div>
    )
  }

  return (
    <AntigeminiWalletPage
      initialShowHistory={props.initialShowHistory}
      isAdmin={isAdmin}
      onSwitchLegacyView={isAdmin ? () => setUseLegacyAdminView(true) : undefined}
    />
  )
}

function AntigeminiWalletPage({
  initialShowHistory,
  isAdmin,
  onSwitchLegacyView,
}: {
  initialShowHistory?: boolean
  isAdmin: boolean
  onSwitchLegacyView?: () => void
}) {
  const [user, setUser] = useState<UserWalletData | null>(null)
  const [userLoading, setUserLoading] = useState(true)
  const [selectedSkuCode, setSelectedSkuCode] = useState<RechargeSkuCode>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('sku')
      if (param && RECHARGE_SKUS.some((s) => s.code === param)) {
        return param as RechargeSkuCode
      }
    }
    return 'card_38'
  })
  const [growthRedeeming, setGrowthRedeeming] = useState(false)
  const redeemInFlightRef = useRef(false)
  const [billingDialogOpen, setBillingDialogOpen] = useState(false)
  const [checkoutDialogOpen, setCheckoutDialogOpen] = useState(false)
  const [redemptionCode, setRedemptionCode] = useState('')
  const [modalCode, setModalCode] = useState('')
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod>()
  const [selectedWaffoMethodIndex, setSelectedWaffoMethodIndex] = useState<
    number | null
  >(null)
  const [paymentLoading, setPaymentLoading] = useState<string | null>(null)
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false)
  const [creemDialogOpen, setCreemDialogOpen] = useState(false)
  const [selectedCreemProduct, setSelectedCreemProduct] =
    useState<CreemProduct | null>(null)
  const [showSubscriptions, setShowSubscriptions] = useState(false)

  const queryClient = useQueryClient()
  const authUser = useAuthStore((s) => s.auth.user)
  const { status } = useStatus()
  const { currency } = useSystemConfig()
  const { topupInfo } = useTopupInfo()
  const member = useMemberState()

  const quotaPerUnit = Number(status?.quota_per_unit || DEFAULT_QUOTA_PER_UNIT)
  const effectiveUsdExchangeRate = useMemo(() => {
    return currency?.quotaDisplayType === 'USD'
      ? 1
      : currency?.usdExchangeRate || 1
  }, [currency?.quotaDisplayType, currency?.usdExchangeRate])

  const {
    amount: paymentAmount,
    calculating,
    processing,
    calculatePaymentAmount,
    processPayment,
  } = usePayment()
  const { redeeming, redeemCode } = useRedemption()
  const { processing: creemProcessing, processCreemPayment } = useCreemPayment()
  const { processing: waffoProcessing, processWaffoPayment } = useWaffoPayment()
  const { processing: pancakeProcessing, processWaffoPancakePayment } =
    useWaffoPancakePayment()

  const fetchUser = useCallback(async () => {
    try {
      setUserLoading(true)
      const response = await getSelf()
      if (response.success && response.data) {
        setUser(response.data as UserWalletData)
        const store = useAuthStore.getState().auth
        store.setUser({ ...(store.user ?? response.data), ...response.data })
      }
    } finally {
      setUserLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchUser()
  }, [fetchUser])

  useEffect(() => {
    if (initialShowHistory) {
      setBillingDialogOpen(true)
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [initialShowHistory])

  const offers = useMemo(
    () =>
      RECHARGE_SKUS.map((sku) =>
        computeSkuOffer(
          member.tier,
          member.growthPoints,
          sku,
          member.otoActive,
          member.claimedGiftTiers,
        ),
      ),
    [member.tier, member.growthPoints, member.otoActive, member.claimedGiftTiers],
  )

  const selectedOffer = useMemo(
    () => offers.find((o) => o.sku.code === selectedSkuCode) ?? offers[2],
    [offers, selectedSkuCode],
  )
  const purchaseUrl = PURCHASE_LINKS_BY_PRICE_CNY[selectedOffer.priceCny]
  const wechatPaymentId = WECHAT_PAYMENT_ID_BY_PRICE_CNY[selectedOffer.priceCny]
  const hasCustomCheckoutGuide = Boolean(purchaseUrl || wechatPaymentId)

  const effectiveUser = user ?? (authUser as unknown as UserWalletData | null)
  const currentQuota = effectiveUser?.quota ?? 0
  const usedQuota = effectiveUser?.used_quota ?? 0
  const currentPoints = quotaToPoints145(currentQuota, quotaPerUnit)
  const usedPoints = quotaToPoints145(usedQuota, quotaPerUnit)
  const requestCount = effectiveUser?.request_count ?? 0

  const hasOnlinePay = Boolean(
    (topupInfo?.enable_online_topup || topupInfo?.enable_stripe_topup) &&
      Array.isArray(topupInfo?.pay_methods) &&
      topupInfo.pay_methods.length > 0,
  )
  const hasWaffoPay = Boolean(
    topupInfo?.enable_waffo_topup &&
      Array.isArray(topupInfo?.waffo_pay_methods) &&
      topupInfo.waffo_pay_methods.length > 0,
  )
  const redemptionEnabled = topupInfo?.enable_redemption !== false
  const isRedeeming = redeeming || growthRedeeming

  const selectedTopupUsd = Math.max(
    1,
    Math.round(selectedOffer.grandTotalPoints / POINTS_PER_USD),
  )

  const handleRedeem = async (codeValue: string, onSuccess?: () => void) => {
    if (redeemInFlightRef.current || redeeming || growthRedeeming) {
      return
    }
    const trimmed = codeValue.trim()
    if (!trimmed) {
      toast.info('请输入兑换码或充能卡密')
      return
    }
    redeemInFlightRef.current = true
    try {
      setGrowthRedeeming(true)
      try {
        const growthRes = await redeemGrowthCode(trimmed)
        if (growthRes.status === 'redeemed') {
          toast.success(growthRes.message)
          onSuccess?.()
          await Promise.all([
            fetchUser(),
            queryClient.invalidateQueries({ queryKey: ['ag-membership'] }),
            queryClient.invalidateQueries({ queryKey: ['ag-checkin-status'] }),
            queryClient.invalidateQueries({ queryKey: ['ag-invite-summary'] }),
          ])
          return
        }
        if (growthRes.status === 'error') {
          toast.error(growthRes.message)
          return
        }
      } finally {
        setGrowthRedeeming(false)
      }

      const ok = await redeemCode(trimmed)
      if (ok) {
        onSuccess?.()
        await Promise.all([
          fetchUser(),
          queryClient.invalidateQueries({ queryKey: ['ag-membership'] }),
        ])
      }
    } finally {
      redeemInFlightRef.current = false
    }
  }

  const handlePaymentMethodSelect = async (method: PaymentMethod) => {
    setSelectedPaymentMethod(method)
    setSelectedWaffoMethodIndex(null)
    setPaymentLoading(method.type)
    try {
      const minTopup = getMinTopupAmount(topupInfo)
      const amt = Math.max(selectedTopupUsd, minTopup)
      await calculatePaymentAmount(amt, method.type)
      setCheckoutDialogOpen(false)
      setConfirmDialogOpen(true)
    } finally {
      setPaymentLoading(null)
    }
  }

  const handleWaffoMethodSelect = async (
    method: WaffoPayMethod,
    index: number,
  ) => {
    setSelectedPaymentMethod({
      name: method.name,
      type: PAYMENT_TYPES.WAFFO,
      icon: method.icon,
    })
    setSelectedWaffoMethodIndex(index)
    setPaymentLoading(`waffo-${index}`)
    try {
      await calculatePaymentAmount(selectedTopupUsd, PAYMENT_TYPES.WAFFO)
      setCheckoutDialogOpen(false)
      setConfirmDialogOpen(true)
    } finally {
      setPaymentLoading(null)
    }
  }

  const handlePaymentConfirm = async () => {
    if (!selectedPaymentMethod) return
    const success = await dispatchSelectedPayment(
      selectedPaymentMethod,
      selectedTopupUsd,
      selectedWaffoMethodIndex,
      {
        regular: processPayment,
        waffo: processWaffoPayment,
        waffoPancake: processWaffoPancakePayment,
      },
    )
    if (success) {
      setConfirmDialogOpen(false)
      await fetchUser()
    }
  }

  const handleCreemConfirm = async () => {
    if (!selectedCreemProduct) return
    const success = await processCreemPayment(selectedCreemProduct.productId)
    if (success) {
      setCreemDialogOpen(false)
      setSelectedCreemProduct(null)
      await fetchUser()
    }
  }

  const handleOpenCheckout = () => {
    if (!hasCustomCheckoutGuide && hasOnlinePay && topupInfo) {
      void calculatePaymentAmount(
        selectedTopupUsd,
        getDefaultPaymentType(topupInfo),
      )
    }
    setCheckoutDialogOpen(true)
  }

  const grandTotalPoints = selectedOffer.grandTotalPoints

  let checkoutDescription = '明账结算，充能完成后积分实时到账主余额'
  if (purchaseUrl) {
    checkoutDescription = '付款后返回此窗口，在下方输入兑换码'
  } else if (wechatPaymentId) {
    checkoutDescription = '添加微信好友完成支付并获取兑换码后，在下方输入兑换'
  }

  return (
    <>
      <SectionPageLayout>
        <SectionPageLayout.Title>钱包与充值</SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          <div className='flex items-center gap-2'>
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-xs'
              onClick={() => setBillingDialogOpen(true)}
            >
              <Receipt className='size-3.5' />
              订单历史
            </Button>
            {isAdmin ? (
              <Button
                variant='outline'
                size='sm'
                className='h-8 gap-1.5 text-xs'
                render={<Link to={'/admin-growth' as never} />}
              >
                <KeyRound className='size-3.5' />
                成长卡密运营
              </Button>
            ) : null}
            {isAdmin && onSwitchLegacyView ? (
              <Button
                variant='ghost'
                size='sm'
                className='text-muted-foreground h-8 gap-1.5 text-xs'
                onClick={onSwitchLegacyView}
              >
                <SlidersHorizontal className='size-3.5' />
                原生钱包
              </Button>
            ) : null}
          </div>
        </SectionPageLayout.Actions>

        <SectionPageLayout.Content>
          <CardStaggerContainer className='mx-auto flex w-full max-w-7xl flex-col gap-5 sm:gap-6'>
            {/* 1. 顶部极简积分余额与会员状态条（不展示多余的美元/算力换算） */}
            <CardStaggerItem>
              <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
                <CardContent className='p-4 sm:p-6'>
                  <div className='flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between'>
                    <div className='min-w-0 space-y-1.5'>
                      <div className='text-muted-foreground text-xs font-semibold tracking-wider uppercase'>
                        可用积分
                      </div>
                      {userLoading && !effectiveUser ? (
                        <Skeleton className='h-10 w-36' />
                      ) : (
                        <div className='flex items-baseline gap-2'>
                          <span className='font-mono text-3xl font-black tracking-tight tabular-nums sm:text-4xl'>
                            {currentPoints.toLocaleString()}
                          </span>
                          <span className='text-muted-foreground text-sm font-semibold'>
                            积分
                          </span>
                        </div>
                      )}
                      <div className='text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs'>
                        <span>累计已用 {usedPoints.toLocaleString()} 积分</span>
                        <span>·</span>
                        <span>累计调用 {requestCount.toLocaleString()} 次</span>
                      </div>
                    </div>

                    {/* 右侧会员护照面板（可直达会员中心） */}
                    <Link
                      to={'/membership' as never}
                      data-member-panel={member.tier.code}
                      className='ag-member-strip group flex flex-col gap-2.5 rounded-xl border-2 px-4 py-3 transition-transform duration-150 hover:-translate-y-0.5 sm:min-w-[330px]'
                    >
                      <div className='flex items-center justify-between gap-3'>
                        <div className='flex items-center gap-2'>
                          <MemberBadge tier={member.tier} size='md' />
                          <span className='text-muted-foreground font-mono text-xs font-semibold'>
                            {member.memberNo}
                          </span>
                        </div>
                        <span className='inline-flex items-center gap-1 text-xs font-bold tabular-nums'>
                          <span>会员中心</span>
                          <ChevronRight className='text-muted-foreground size-3.5 transition-transform group-hover:translate-x-0.5' />
                        </span>
                      </div>

                      <div className='flex flex-wrap items-center justify-between gap-3 text-xs'>
                        <span className='text-muted-foreground'>
                          会员基础加赠{' '}
                          <strong className='text-foreground font-mono'>
                            +{member.tier.memberBonusPct}%
                          </strong>
                          <span className='mx-1 opacity-50'>·</span>
                          大档合计{' '}
                          <strong className='text-foreground font-mono'>
                            +{member.tier.bonusPct}%
                          </strong>
                        </span>
                        {member.nextTier ? (
                          <span className='text-muted-foreground'>
                            距{member.nextTier.name}差{' '}
                            <strong className='text-foreground font-mono'>
                              {member.pointsToNext}
                            </strong>{' '}
                            成长值
                          </span>
                        ) : (
                          <span className='text-muted-foreground'>
                            已达最高等级 · 查看全部权益
                          </span>
                        )}
                      </div>

                      <div className='bg-muted/80 h-1.5 w-full overflow-hidden rounded-full'>
                        <div
                          className='ag-member-progress h-full rounded-full transition-all duration-300'
                          style={{ width: `${Math.max(6, member.progressPct)}%` }}
                        />
                      </div>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </CardStaggerItem>

            {/* 2. 五档充能货架：¥38 居正中 C 位（中位微宽、微高 + 专属墨黄顶帽），左右对称陪衬 */}
            <CardStaggerItem>
              <div className='space-y-4'>
                <div className='flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between'>
                  <div>
                    <h2 className='text-base font-black tracking-tight sm:text-lg'>
                      选择充能档位
                    </h2>
                    <p className='text-muted-foreground mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs sm:text-sm'>
                      <span className='ag-opening-inline inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold'>
                        <Flame className='size-3.5 shrink-0 fill-orange-500 text-orange-600 dark:fill-amber-300 dark:text-amber-300' />
                        开业优惠：¥38 及以上档位统一额外多赠 +10%
                      </span>
                      <span>
                        · 可叠会员基础加赠与升级礼金 · 按 145 积分 = $1（约 ¥7.25）透明换算官方额度
                      </span>
                    </p>
                  </div>

                  {member.otoActive ? (
                    <div className='inline-flex items-center gap-1.5 self-start rounded-full border border-amber-500/40 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 dark:border-amber-400/35 dark:bg-amber-950/50 dark:text-amber-200'>
                      <Clock className='size-3.5 shrink-0' />
                      <span>
                        新晋 72h 跳级特权生效中 · 剩余 {member.otoRemainingHours} 小时
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* 5 列对称货架：中间第 3 列（¥38）更宽更高，视觉焦点自然锁定正中 */}
                <div className='grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.22fr)_minmax(0,1fr)_minmax(0,1fr)] xl:items-stretch'>
                  {offers.map((offer) => {
                    const isSelected = offer.sku.code === selectedOffer.sku.code
                    const isFeatured = Boolean(offer.sku.featured)
                    const hasBonus = offer.totalBonusPoints > 0
                    let dynamicSubtitle = offer.sku.subtitle
                    if (offer.sku.code === 'card_6' && member.tier.level >= 2) {
                      dynamicSubtitle = '小额补能，同享会员基础'
                    } else if (
                      offer.sku.code === 'card_98' &&
                      member.tier.level >= 4
                    ) {
                      dynamicSubtitle =
                        offer.unlockedTiers.length > 0
                          ? `一步升${offer.resultingTier.shortName} · 享开业 +10%`
                          : '大额储备 · 享开业 +10%'
                    }

                    let bonusStripClass = 'bg-muted/55 text-muted-foreground'
                    if (hasBonus) {
                      bonusStripClass = isFeatured
                        ? 'ag-gift-strip-featured'
                        : 'ag-gift-strip'
                    }

                    let footerHint = `成长值 +${offer.growthGain}`
                    if (offer.unlockedTiers.length > 0) {
                      footerHint = `升${offer.resultingTier.shortName} · 基础 +${offer.resultingTier.memberBonusPct}%`
                    }

                    return (
                      <button
                        key={offer.sku.code}
                        type='button'
                        onClick={() => setSelectedSkuCode(offer.sku.code)}
                        aria-pressed={isSelected}
                        data-sku-card={offer.sku.code}
                        data-selected={isSelected ? 'true' : 'false'}
                        data-featured={isFeatured ? 'true' : 'false'}
                        className={cn(
                          'ag-sku-card group relative flex flex-col overflow-hidden rounded-2xl text-left transition-all duration-150 focus-visible:outline-none',
                          isFeatured && 'ag-sku-card-featured',
                          isSelected && 'ag-sku-card-selected',
                        )}
                      >
                        {/* 仅正中央 ¥38 主力档拥有专属克制顶帽条 */}
                        {isFeatured ? (
                          <div className='ag-sku-crown flex items-center justify-between gap-2 px-4 py-2 text-xs font-bold'>
                            <span className='inline-flex items-center gap-1.5'>
                              <Star className='size-3.5 fill-current' />
                              <span>
                                {offer.isOtoApplied
                                  ? '72h 追单活动 · 跳级钻石档'
                                  : offer.sku.featuredTag}
                              </span>
                            </span>
                            <span className='inline-flex items-center gap-1 font-mono text-[11px] opacity-95'>
                              {isSelected ? (
                                <>
                                  <Check className='size-3 stroke-[3]' />
                                  <span>已选</span>
                                </>
                              ) : (
                                '开业特惠'
                              )}
                            </span>
                          </div>
                        ) : null}

                        <div
                          className={cn(
                            'flex flex-1 flex-col justify-between',
                            isFeatured ? 'p-4 sm:p-5' : 'p-4',
                          )}
                        >
                          <div>
                            {/* 顶部：名称 + 右上角「额外加赠 +X%」角标 */}
                            <div className='flex items-start justify-between gap-2'>
                              <div className='min-w-0'>
                                <div
                                  className={cn(
                                    'truncate font-bold tracking-tight',
                                    isFeatured ? 'text-base' : 'text-sm',
                                  )}
                                >
                                  {offer.sku.name}
                                </div>
                                <p className='text-muted-foreground mt-0.5 truncate text-[11px]'>
                                  {dynamicSubtitle}
                                </p>
                              </div>

                              {/* 1(b) 右上角明确展示开业优惠额外多赠比例 */}
                              {offer.cornerExtraPct > 0 ? (
                                <span
                                  data-corner-extra={offer.sku.code}
                                  className={cn(
                                    'shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold whitespace-nowrap tabular-nums',
                                    isFeatured
                                      ? 'ag-extra-pill-featured'
                                      : 'ag-extra-pill',
                                  )}
                                >
                                  开业优惠 +{formatBonusPct(offer.cornerExtraPct)}
                                </span>
                              ) : (
                                <span
                                  className={cn(
                                    'mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                                    isSelected
                                      ? 'border-foreground bg-foreground text-background'
                                      : 'border-muted-foreground/30 bg-transparent',
                                  )}
                                  aria-hidden='true'
                                >
                                  {isSelected ? (
                                    <Check className='size-2.5 stroke-[3]' />
                                  ) : null}
                                </span>
                              )}
                            </div>

                            {/* 价格与最终到账总积分 */}
                            <div className='mt-3 flex items-baseline justify-between gap-2'>
                              <div className='flex items-baseline gap-0.5'>
                                <span className='text-muted-foreground text-xs font-bold'>
                                  ¥
                                </span>
                                <span
                                  className={cn(
                                    'font-mono font-black tracking-tight tabular-nums',
                                    isFeatured
                                      ? 'text-2xl leading-none'
                                      : 'text-xl leading-none',
                                  )}
                                >
                                  {offer.priceCny}
                                </span>
                              </div>
                              <div className='text-right'>
                                <span className='text-muted-foreground text-[11px]'>
                                  实得{' '}
                                </span>
                                <span
                                  className={cn(
                                    'font-mono font-bold tabular-nums',
                                    isFeatured ? 'text-base' : 'text-sm',
                                  )}
                                >
                                  {offer.grandTotalPoints.toLocaleString()}
                                </span>
                                <span className='text-muted-foreground ml-0.5 text-[11px]'>
                                  分
                                </span>
                              </div>
                            </div>

                            {/* 对应官方美元额度与人民币等值换算 */}
                            <div
                              data-sku-equivalent={offer.sku.code}
                              className='bg-muted/45 text-muted-foreground mt-2 flex items-center justify-between gap-1.5 rounded-lg border border-dashed px-2.5 py-1.5 text-[11px] tabular-nums'
                            >
                              <span className='shrink-0 font-medium'>
                                约等值官方
                              </span>
                              <span className='text-foreground font-mono font-semibold whitespace-nowrap'>
                                {formatOfficialUsd(offer.equivalentUsd)}
                                <span className='text-muted-foreground mx-1 font-normal'>
                                  /
                                </span>
                                {formatOfficialCny(offer.equivalentCny)}
                              </span>
                            </div>

                            {/* 2(a) 最大字号突出展示「当前总加赠」（含升级额外积分） */}
                            <div
                              data-total-bonus={offer.sku.code}
                              className={cn(
                                'mt-3 rounded-xl px-3 py-2.5',
                                bonusStripClass,
                              )}
                            >
                              <div className='flex items-center justify-between gap-1 text-[11px] font-semibold opacity-85'>
                                <span className='inline-flex items-center gap-1'>
                                  <Gift className='size-3 shrink-0' />
                                  <span>
                                    {offer.upgradeGiftTotal > 0
                                      ? '总加赠 · 含升级礼'
                                      : '当前总加赠'}
                                  </span>
                                </span>
                                {isSelected && !isFeatured ? (
                                  <span className='inline-flex items-center gap-0.5 font-bold'>
                                    <Check className='size-3 stroke-[3]' />
                                    已选
                                  </span>
                                ) : null}
                              </div>

                              <div className='mt-1.5 flex flex-col gap-0.5'>
                                <span
                                  className={cn(
                                    'font-mono font-black tracking-tight tabular-nums',
                                    isFeatured
                                      ? 'text-[36px] leading-none'
                                      : 'text-[30px] leading-none',
                                  )}
                                >
                                  {hasBonus
                                    ? `+${formatBonusPct(offer.totalBonusPct)}`
                                    : '0%'}
                                </span>
                                <span className='font-mono text-xs font-bold tabular-nums opacity-85'>
                                  {hasBonus
                                    ? `共送 +${offer.totalBonusPoints.toLocaleString()} 积分`
                                    : '基础积分到账'}
                                </span>
                              </div>
                            </div>

                            {/* 2(b) 详细加赠原因拆分清单（来源一目了然，方便比对） */}
                            <div
                              data-bonus-reasons={offer.sku.code}
                              className='mt-3 space-y-1.5 border-t border-dashed pt-2.5 text-[11px]'
                            >
                              {offer.reasons.length > 0 ? (
                                offer.reasons.map((reason) => {
                                  const isOpening = reason.tone === 'sku'
                                  return (
                                    <div
                                      key={reason.id}
                                      data-opening-row={
                                        isOpening ? offer.sku.code : undefined
                                      }
                                      className={cn(
                                        'flex items-center justify-between gap-1.5 leading-snug',
                                        isOpening &&
                                          'ag-opening-row -mx-1.5 rounded-lg px-1.5 py-1',
                                      )}
                                    >
                                      <span
                                        className={cn(
                                          'inline-flex min-w-0 items-center gap-1 truncate',
                                          isOpening
                                            ? 'ag-opening-row-label font-bold'
                                            : reason.tone === 'upgrade' ||
                                                reason.tone === 'activity'
                                              ? 'text-foreground font-medium'
                                              : 'text-muted-foreground',
                                        )}
                                      >
                                        {isOpening ? (
                                          <Flame className='size-3 shrink-0 fill-orange-500 text-orange-600 dark:fill-amber-300 dark:text-amber-300' />
                                        ) : reason.tone === 'upgrade' ||
                                          reason.tone === 'activity' ? (
                                          <Sparkles className='size-2.5 shrink-0 text-amber-600 dark:text-amber-400' />
                                        ) : (
                                          <span
                                            className='bg-muted-foreground/45 size-1 shrink-0 rounded-full'
                                            aria-hidden='true'
                                          />
                                        )}
                                        <span className='truncate'>
                                          {reason.label}
                                        </span>
                                      </span>
                                      <span className='font-mono whitespace-nowrap tabular-nums'>
                                        <strong
                                          className={cn(
                                            isOpening
                                              ? 'ag-opening-row-pct font-extrabold'
                                              : reason.tone === 'upgrade' ||
                                                  reason.tone === 'activity'
                                                ? 'font-semibold text-amber-700 dark:text-amber-300'
                                                : 'text-foreground font-semibold',
                                          )}
                                        >
                                          {reason.pctLabel}
                                        </strong>
                                        <span
                                          className={cn(
                                            'ml-1 text-[10px]',
                                            isOpening
                                              ? 'ag-opening-row-pts font-semibold'
                                              : 'text-muted-foreground',
                                          )}
                                        >
                                          +{reason.points.toLocaleString()}
                                        </span>
                                      </span>
                                    </div>
                                  )
                                })
                              ) : (
                                <div className='text-muted-foreground flex items-center justify-between'>
                                  <span>
                                    {offer.sku.code === 'card_6'
                                      ? '体验基准档'
                                      : '标准充能档'}
                                  </span>
                                  <span className='font-mono'>无加赠</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* 底部极简基础锚点与等级说明 */}
                          <div className='text-muted-foreground mt-3 flex items-center justify-between gap-1 border-t pt-2 text-[10.5px] tabular-nums'>
                            <span>基础 {offer.basePoints.toLocaleString()}</span>
                            <span className='truncate'>{footerHint}</span>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </CardStaggerItem>

            {/* 3. 底部结算确认条 */}
            <CardStaggerItem>
              <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
                <CardContent className='p-4 sm:p-5'>
                  <div className='flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
                    <div className='min-w-0 space-y-1.5'>
                      <div className='flex flex-wrap items-center gap-x-2 gap-y-1 text-sm'>
                        <span className='font-bold'>
                          已选：{selectedOffer.sku.name}（¥{selectedOffer.priceCny}）
                        </span>
                        <span className='text-muted-foreground hidden sm:inline'>
                          ·
                        </span>
                        <span className='text-muted-foreground font-mono text-xs sm:text-sm'>
                          基础 {selectedOffer.basePoints.toLocaleString()}
                          {selectedOffer.totalBonusPoints > 0
                            ? ` + 总加赠 ${selectedOffer.totalBonusPoints.toLocaleString()} (+${formatBonusPct(selectedOffer.totalBonusPct)})`
                            : ''}
                          {' = '}
                          <strong className='text-foreground font-bold'>
                            共得 {grandTotalPoints.toLocaleString()} 积分
                          </strong>
                          <span className='text-muted-foreground ml-1.5 text-xs'>
                            （约等值官方{' '}
                            {formatOfficialUsd(selectedOffer.equivalentUsd)} /{' '}
                            {formatOfficialCny(selectedOffer.equivalentCny)}）
                          </span>
                        </span>
                      </div>

                      {selectedOffer.unlockedTiers.length > 0 ? (
                        <p className='text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs'>
                          <Sparkles className='size-3.5 shrink-0 text-amber-600 dark:text-amber-400' />
                          <span>
                            本次充能成长值 +{selectedOffer.growthGain}，完成后将晋级
                            <strong className='text-foreground mx-1 font-semibold'>
                              {selectedOffer.resultingTier.name}
                            </strong>
                            ，额外获赠{' '}
                            <strong className='text-foreground font-mono'>
                              +{selectedOffer.upgradeGiftTotal}
                            </strong>{' '}
                            晋级礼金，并开启
                            <strong className='text-foreground mx-1 font-semibold'>
                              {selectedOffer.resultingTier.perkSummary}
                            </strong>
                            。
                          </span>
                        </p>
                      ) : (
                        <p className='text-muted-foreground text-xs'>
                          本次充能累计成长值 +{selectedOffer.growthGain}
                          {member.nextTier
                            ? `，距离「${member.nextTier.name}」（基础加赠 +${member.nextTier.memberBonusPct}%）还差 ${Math.max(0, member.pointsToNext - selectedOffer.growthGain)} 成长值。`
                            : '，当前已享黑钻最高 +10% 会员基础加赠与全部开业优惠权益。'}
                        </p>
                      )}
                    </div>

                    <div className='flex shrink-0 items-center gap-2.5'>
                      <Button
                        size='lg'
                        className='h-11 w-full gap-2 px-6 text-sm sm:w-auto'
                        onClick={handleOpenCheckout}
                      >
                        <span>立即充能 ¥{selectedOffer.priceCny}</span>
                        <ArrowRight className='size-4' />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </CardStaggerItem>

            {/* 4. 已有兑换码 / 充能卡密单行核销区 */}
            <CardStaggerItem>
              <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
                <CardContent className='p-4 sm:p-5'>
                  <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                    <div className='flex items-center gap-2.5'>
                      <span className='bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg border'>
                        <Ticket className='size-4' />
                      </span>
                      <div>
                        <div className='text-sm font-bold'>已有充能卡密 / 兑换码？</div>
                        <p className='text-muted-foreground text-xs'>
                          {redemptionEnabled
                            ? '输入兑换码实时到账积分，不限使用期限'
                            : '管理员尚未开启兑换码功能，开启后可直接在此核销'}
                        </p>
                      </div>
                    </div>

                    <form
                      className='flex w-full items-center gap-2 sm:w-auto sm:min-w-[360px]'
                      onSubmit={(e) => {
                        e.preventDefault()
                        void handleRedeem(redemptionCode, () =>
                          setRedemptionCode(''),
                        )
                      }}
                    >
                      <Input
                        value={redemptionCode}
                        onChange={(e) => setRedemptionCode(e.target.value)}
                        placeholder='输入兑换码或充能卡密'
                        disabled={!redemptionEnabled || isRedeeming}
                        className='h-9 min-w-0 flex-1 font-mono text-xs sm:text-sm'
                      />
                      <Button
                        type='submit'
                        variant='outline'
                        size='sm'
                        disabled={
                          !redemptionEnabled ||
                          isRedeeming ||
                          !redemptionCode.trim()
                        }
                        className='h-9 shrink-0 px-4'
                      >
                        {isRedeeming ? (
                          <Loader2 className='size-4 animate-spin' />
                        ) : (
                          '立即兑换'
                        )}
                      </Button>
                    </form>
                  </div>
                </CardContent>
              </Card>
            </CardStaggerItem>

            {/* 保留原生订阅套餐面板（后台未配套餐时自动隐藏不占位） */}
            <div className={showSubscriptions ? undefined : 'hidden'}>
              <SubscriptionPlansCard
                topupInfo={topupInfo}
                onAvailabilityChange={(avail) => setShowSubscriptions(avail)}
                userQuota={effectiveUser?.quota}
                onPurchaseSuccess={fetchUser}
              />
            </div>

            {/* 5. 底部克制信任脚注 */}
            <div className='text-muted-foreground flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pb-2 text-center text-xs'>
              <span className='inline-flex items-center gap-1'>
                <ShieldCheck className='size-3.5' />
                按量透明扣费
              </span>
              <span>·</span>
              <span>充能积分永久有效</span>
              <span>·</span>
              <span>会员等级永久不掉级</span>
            </div>
          </CardStaggerContainer>
        </SectionPageLayout.Content>
      </SectionPageLayout>

      {/* 充能确认弹窗 */}
      <Dialog
        open={checkoutDialogOpen}
        onOpenChange={setCheckoutDialogOpen}
        title={`充能确认 · ${selectedOffer.sku.name}`}
        description={checkoutDescription}
        contentClassName='max-sm:w-[calc(100vw-1.5rem)] sm:max-w-md'
        contentHeight='auto'
        bodyClassName='space-y-4'
      >
        {purchaseUrl ? (
          <div className='space-y-2 rounded-xl border p-3 text-sm'>
            <p>
              请先打开对应价格档位的链接，付款后返回此页面，在下方输入兑换码兑换。
            </p>
            <a
              href={purchaseUrl}
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary inline-flex items-center gap-1 font-semibold hover:underline'
            >
              打开 ¥{selectedOffer.priceCny} 商品链接{' '}
              <ExternalLink className='size-3' />
            </a>
          </div>
        ) : null}
        {wechatPaymentId ? (
          <div className='space-y-2 rounded-xl border p-3 text-sm'>
            <p>
              请先添加下方微信好友完成 ¥{selectedOffer.priceCny} 支付，获取兑换码后返回此页面，在下方输入兑换码兑换。
            </p>
            <div className='bg-muted/50 flex items-center justify-between gap-2 rounded-lg border px-3 py-2'>
              <div className='min-w-0 text-xs'>
                <span className='text-muted-foreground mr-1.5'>微信号：</span>
                <code className='font-mono text-sm font-bold select-all'>
                  {wechatPaymentId}
                </code>
              </div>
              <CopyButton
                value={wechatPaymentId}
                variant='outline'
                size='sm'
                className='h-7 gap-1 px-2.5 text-xs'
                iconClassName='size-3.5'
                aria-label='复制微信号'
              >
                复制微信号
              </CopyButton>
            </div>
          </div>
        ) : null}
        <div className='bg-muted/45 space-y-2.5 rounded-xl border p-3.5 text-sm'>
          <div className='flex items-center justify-between'>
            <span className='text-muted-foreground'>实付金额</span>
            <span className='font-mono text-lg font-black'>
              ¥{selectedOffer.priceCny}
            </span>
          </div>
          <div className='flex items-center justify-between text-xs'>
            <span className='text-muted-foreground'>基础积分</span>
            <span className='font-mono font-semibold'>
              {selectedOffer.basePoints.toLocaleString()} 分
            </span>
          </div>
          {selectedOffer.reasons.map((reason) => {
            const isOpening = reason.tone === 'sku'
            return (
              <div
                key={reason.id}
                className={cn(
                  'flex items-center justify-between text-xs',
                  isOpening && 'ag-opening-row -mx-2 rounded-lg px-2 py-1.5',
                )}
              >
                <span
                  className={cn(
                    isOpening
                      ? 'ag-opening-row-label inline-flex items-center gap-1 font-bold'
                      : 'text-muted-foreground',
                  )}
                >
                  {isOpening ? (
                    <Flame className='size-3.5 shrink-0 fill-orange-500 text-orange-600 dark:fill-amber-300 dark:text-amber-300' />
                  ) : null}
                  <span>
                    {reason.label}（{reason.pctLabel}）
                  </span>
                </span>
                <span
                  className={cn(
                    'font-mono font-bold',
                    isOpening
                      ? 'ag-opening-row-pct font-extrabold'
                      : 'text-emerald-700 dark:text-emerald-400',
                  )}
                >
                  +{reason.points.toLocaleString()} 分
                </span>
              </div>
            )
          })}
          {selectedOffer.totalBonusPoints > 0 ? (
            <div className='flex items-center justify-between border-t border-dashed pt-2 text-xs'>
              <span className='text-muted-foreground font-medium'>
                合计加赠（+{formatBonusPct(selectedOffer.totalBonusPct)}）
              </span>
              <span className='font-mono font-bold text-emerald-700 dark:text-emerald-400'>
                +{selectedOffer.totalBonusPoints.toLocaleString()} 分
              </span>
            </div>
          ) : null}
          <div className='flex items-center justify-between border-t border-dashed pt-2.5'>
            <span className='font-semibold'>预计实得总计</span>
            <span className='font-mono text-base font-black'>
              {grandTotalPoints.toLocaleString()} 积分
            </span>
          </div>
          <div className='flex items-center justify-between text-xs'>
            <span className='text-muted-foreground'>约等值官方额度</span>
            <span className='font-mono font-semibold tabular-nums'>
              {formatOfficialUsd(selectedOffer.equivalentUsd)} ·{' '}
              {formatOfficialCny(selectedOffer.equivalentCny)}
            </span>
          </div>
        </div>

        {!hasCustomCheckoutGuide && hasOnlinePay && topupInfo?.pay_methods ? (
          <div className='space-y-2'>
            <div className='text-muted-foreground text-xs font-semibold uppercase'>
              在线支付
            </div>
            <div className='grid grid-cols-2 gap-2'>
              {topupInfo.pay_methods.map((method) => (
                <Button
                  key={method.type}
                  variant='outline'
                  disabled={!!paymentLoading}
                  onClick={() => void handlePaymentMethodSelect(method)}
                  className='h-10 justify-center gap-2'
                >
                  {paymentLoading === method.type ? (
                    <Loader2 className='size-4 animate-spin' />
                  ) : null}
                  <span>{method.name}</span>
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        {!hasCustomCheckoutGuide && hasWaffoPay && topupInfo?.waffo_pay_methods ? (
          <div className='space-y-2'>
            <div className='text-muted-foreground text-xs font-semibold uppercase'>
              Waffo 支付
            </div>
            <div className='grid grid-cols-2 gap-2'>
              {topupInfo.waffo_pay_methods.map((method, idx) => (
                <Button
                  key={`${method.name}-${method.payMethodType ?? ''}-${method.payMethodName ?? ''}`}
                  variant='outline'
                  disabled={!!paymentLoading}
                  onClick={() => void handleWaffoMethodSelect(method, idx)}
                  className='h-10 justify-center gap-2'
                >
                  {paymentLoading === `waffo-${idx}` ? (
                    <Loader2 className='size-4 animate-spin' />
                  ) : null}
                  <span>{method.name}</span>
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        {!hasCustomCheckoutGuide &&
        topupInfo?.enable_creem_topup &&
        Array.isArray(topupInfo.creem_products) &&
        topupInfo.creem_products.length > 0 ? (
          <div className='space-y-2'>
            <div className='text-muted-foreground text-xs font-semibold uppercase'>
              Creem 支付
            </div>
            <div className='grid grid-cols-2 gap-2'>
              {topupInfo.creem_products.map((prod) => (
                <Button
                  key={prod.productId}
                  variant='outline'
                  onClick={() => {
                    setSelectedCreemProduct(prod)
                    setCheckoutDialogOpen(false)
                    setCreemDialogOpen(true)
                  }}
                  className='h-10 justify-center text-xs'
                >
                  {prod.name}
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        <div className='space-y-2.5 border-t pt-3.5'>
          <div className='flex items-center justify-between gap-2'>
            <span className='inline-flex items-center gap-1.5 text-xs font-semibold'>
              <KeyRound className='size-3.5' />
              使用「{selectedOffer.sku.name}」充能卡密核销
            </span>
            {!hasCustomCheckoutGuide && topupInfo?.topup_link ? (
              <a
                href={topupInfo.topup_link}
                target='_blank'
                rel='noopener noreferrer'
                className='text-primary inline-flex items-center gap-1 text-xs font-semibold hover:underline'
              >
                去领卡密
                <ExternalLink className='size-3' />
              </a>
            ) : null}
          </div>

          {!hasCustomCheckoutGuide && !hasOnlinePay && !hasWaffoPay ? (
            <p className='text-muted-foreground text-xs leading-relaxed'>
              通过官方发卡或群内获取「¥{selectedOffer.priceCny} 通用充能码」，粘贴到下方即可按本单
              <strong className='text-foreground mx-0.5'>
                {selectedOffer.resultingTier.name}
              </strong>
              实时权益到账。
            </p>
          ) : null}

          {!redemptionEnabled ? (
            <p className='text-muted-foreground text-xs leading-relaxed'>
              管理员尚未开启兑换码功能，开启后可直接在此核销
            </p>
          ) : null}

          <form
            className='flex gap-2'
            onSubmit={(e) => {
              e.preventDefault()
              void handleRedeem(modalCode, () => {
                setModalCode('')
                setCheckoutDialogOpen(false)
              })
            }}
          >
            <Input
              value={modalCode}
              onChange={(e) => setModalCode(e.target.value)}
              placeholder='粘贴充能卡密 / 兑换码'
              disabled={!redemptionEnabled || isRedeeming}
              className='h-9 flex-1 font-mono text-xs'
            />
            <Button
              type='submit'
              size='sm'
              disabled={!redemptionEnabled || isRedeeming || !modalCode.trim()}
              className='h-9 shrink-0 px-4'
            >
              {isRedeeming ? (
                <Loader2 className='size-4 animate-spin' />
              ) : (
                '立即核销'
              )}
            </Button>
          </form>
        </div>

        <div className='text-muted-foreground flex items-center justify-between border-t pt-3 text-[11px]'>
          <span>积分永久有效 · 核销即时到账</span>
          <span>当前身份：{member.tier.name}</span>
        </div>
      </Dialog>

      <PaymentConfirmDialog
        open={confirmDialogOpen}
        onOpenChange={setConfirmDialogOpen}
        onConfirm={handlePaymentConfirm}
        topupAmount={selectedTopupUsd}
        paymentAmount={paymentAmount}
        paymentMethod={selectedPaymentMethod}
        calculating={calculating}
        processing={processing || waffoProcessing || pancakeProcessing}
        discountRate={
          topupInfo?.discount?.[selectedTopupUsd] || DEFAULT_DISCOUNT_RATE
        }
        usdExchangeRate={effectiveUsdExchangeRate}
      />

      <BillingHistoryDialog
        open={billingDialogOpen}
        onOpenChange={setBillingDialogOpen}
      />

      <CreemConfirmDialog
        open={creemDialogOpen}
        onOpenChange={setCreemDialogOpen}
        onConfirm={handleCreemConfirm}
        product={selectedCreemProduct}
        processing={creemProcessing}
      />
    </>
  )
}
