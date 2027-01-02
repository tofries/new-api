import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  ArrowRightLeft,
  Award,
  CalendarPlus,
  Check,
  Copy,
  Crown,
  Flame,
  Gift,
  Link2,
  Loader2,
  MessageSquareShare,
  ReceiptText,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { SectionPageLayout } from '@/components/layout'
import {
  CardStaggerContainer,
  CardStaggerItem,
} from '@/components/page-transition'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { IconBadge, type IconBadgeTone } from '@/components/ui/icon-badge'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { TransferDialog } from '@/features/wallet/components/dialogs/transfer-dialog'
import { useAffiliate, useTopupInfo } from '@/features/wallet/hooks'
import type { UserWalletData } from '@/features/wallet/types'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { api, getSelf } from '@/lib/api'
import { formatQuota } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

import { FreeTrialCard, type FreeTrialStatusData } from '../../components/free-trial-card'
import { MemberBadge } from '../../components/member-badge'
import {
  DEFAULT_QUOTA_PER_UNIT,
  quotaToPoints145,
  useMemberState,
} from '../../memphis/membership'

interface InviteRewardTier {
  skuCode: string
  name: string
  priceCny: number
  inviterPoints: number
  inviterGrowth: number
  featured?: boolean
  anchorNote?: string
}

interface InviteMilestone {
  count: number
  title: string
  subtitle: string
  bonusPoints: number
  bonusGrowth: number
  currentPaid: number
  remaining: number
  reached: boolean
  claimed: boolean
  canClaim: boolean
}

interface InviteeRow {
  id: number
  inviteeMasked: string
  stage: 'registered' | 'activated' | 'first_recharged' | string
  firstRechargeSku: string | null
  firstRechargeCny: number
  pointsRewarded: number
  growthRewarded: number
  dualPointsRewarded?: boolean
  trialDayRewarded?: boolean
  isWeChatRegistered?: boolean
  updatedAt: string
}

interface InviteSummaryResponse {
  affCode: string
  registeredCount: number
  activatedCount: number
  paidCount: number
  wechatInvitedCount?: number
  freeTrialDaysEarned?: number
  totalPointsEarned: number
  totalGrowthEarned: number
  registerGiftPoints: number
  dualRegisterRewardPoints?: number
  activationRewardPoints: number
  freeTrialBonusDaysPerInvite?: number
  freeTrial?: FreeTrialStatusData | null
  rewardTiers: InviteRewardTier[]
  milestones: InviteMilestone[]
  invitees: InviteeRow[]
}

const FALLBACK_REWARD_TIERS: InviteRewardTier[] = [
  { skuCode: 'card_6', name: '体验卡', priceCny: 6, inviterPoints: 150, inviterGrowth: 3 },
  { skuCode: 'card_18', name: '课设卡', priceCny: 18, inviterPoints: 450, inviterGrowth: 8 },
  {
    skuCode: 'card_38',
    name: '熬夜主力卡',
    priceCny: 38,
    inviterPoints: 1000,
    inviterGrowth: 15,
    featured: true,
    anchorNote: '约官价 ¥50 算力',
  },
  { skuCode: 'card_68', name: '囤货卡', priceCny: 68, inviterPoints: 1800, inviterGrowth: 25 },
  { skuCode: 'card_98', name: '进阶直通卡', priceCny: 98, inviterPoints: 2600, inviterGrowth: 35 },
]

const FALLBACK_MILESTONES: InviteMilestone[] = [
  {
    count: 1,
    title: '破冰首单奖',
    subtitle: '第 1 位好友完成首充',
    bonusPoints: 300,
    bonusGrowth: 5,
    currentPaid: 0,
    remaining: 1,
    reached: false,
    claimed: false,
    canClaim: false,
  },
  {
    count: 3,
    title: '宿舍满员奖',
    subtitle: '累计 3 位好友首充',
    bonusPoints: 1000,
    bonusGrowth: 15,
    currentPaid: 0,
    remaining: 3,
    reached: false,
    claimed: false,
    canClaim: false,
  },
  {
    count: 5,
    title: '实验室带头人',
    subtitle: '累计 5 位好友首充',
    bonusPoints: 2000,
    bonusGrowth: 30,
    currentPaid: 0,
    remaining: 5,
    reached: false,
    claimed: false,
    canClaim: false,
  },
  {
    count: 10,
    title: '校园大使礼遇',
    subtitle: '累计 10 位好友首充',
    bonusPoints: 5000,
    bonusGrowth: 60,
    currentPaid: 0,
    remaining: 10,
    reached: false,
    claimed: false,
    canClaim: false,
  },
]

async function fetchInviteSummary(): Promise<InviteSummaryResponse | null> {
  try {
    const res = await api.get('/api/ag/invite/summary', {
      skipErrorHandler: true,
    })
    const body = res?.data as
      | { success?: boolean; data?: InviteSummaryResponse }
      | undefined
    return body?.success && body.data ? body.data : null
  } catch {
    return null
  }
}

function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function InvitePage() {
  const queryClient = useQueryClient()
  const authUser = useAuthStore((s) => s.auth.user)
  const member = useMemberState()

  const [user, setUser] = useState<UserWalletData | null>(null)
  const [userLoading, setUserLoading] = useState(true)
  const [transferDialogOpen, setTransferDialogOpen] = useState(false)
  const [copiedKey, setCopiedKey] = useState<'link' | 'code' | 'blurb' | null>(null)
  const [claimingCount, setClaimingCount] = useState<number | null>(null)

  const { copyToClipboard } = useCopyToClipboard({ notify: false })
  const { topupInfo } = useTopupInfo()
  const {
    affiliateCode,
    affiliateLink,
    loading: affiliateLoading,
    transferQuota,
    transferring,
  } = useAffiliate()

  const { data: inviteSummary } = useQuery({
    queryKey: ['ag-invite-summary', authUser?.id ?? 'anon'],
    queryFn: fetchInviteSummary,
    enabled: Boolean(authUser?.id),
    staleTime: 30_000,
    retry: false,
  })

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

  const effectiveUser = user ?? (authUser as unknown as UserWalletData | null)

  const handleCopy = async (kind: 'link' | 'code' | 'blurb', value: string) => {
    if (!value) return
    const ok = await copyToClipboard(value)
    if (ok) {
      setCopiedKey(kind)
      let copyMsg = '已复制分享文案，可直接粘贴到宿舍群/朋友圈'
      if (kind === 'link') copyMsg = '已复制专属邀请链接'
      else if (kind === 'code') copyMsg = '已复制邀请码'
      toast.success(copyMsg)
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === kind ? null : curr))
      }, 1800)
    } else {
      toast.error('复制失败，请手动选中复制')
    }
  }

  const handleTransfer = async (amount: number) => {
    const success = await transferQuota(amount)
    if (success) {
      await fetchUser()
    }
    return success
  }

  const handleClaimMilestone = async (milestoneCount: number) => {
    setClaimingCount(milestoneCount)
    try {
      const res = await api.post(
        '/api/ag/invite/milestones/claim',
        { milestoneCount },
        { skipErrorHandler: true },
      )
      const body = res?.data as { success?: boolean; message?: string } | undefined
      if (body?.success) {
        toast.success(body.message || '里程碑奖励已领取')
        await Promise.all([
          fetchUser(),
          queryClient.invalidateQueries({ queryKey: ['ag-invite-summary'] }),
          queryClient.invalidateQueries({ queryKey: ['ag-membership'] }),
        ])
      } else {
        toast.error(body?.message || '领取失败，请稍后再试')
      }
    } catch (err) {
      const msg = (
        err as { response?: { data?: { message?: string } } }
      )?.response?.data?.message
      toast.error(msg || '领取失败，请稍后再试')
    } finally {
      setClaimingCount(null)
    }
  }

  const complianceConfirmed = topupInfo?.payment_compliance_confirmed !== false
  const pendingQuota = effectiveUser?.aff_quota ?? 0
  const hasPendingTransfer = pendingQuota > 0
  const nativeHistoryPoints = quotaToPoints145(
    effectiveUser?.aff_history_quota ?? 0,
    DEFAULT_QUOTA_PER_UNIT,
  )

  const registeredCount = Math.max(
    effectiveUser?.aff_count ?? 0,
    inviteSummary?.registeredCount ?? 0,
  )
  const paidCount = inviteSummary?.paidCount ?? 0
  const totalPointsEarned = Math.max(
    nativeHistoryPoints,
    inviteSummary?.totalPointsEarned ?? 0,
  )
  const totalGrowthEarned = Math.max(
    member.inviteGrowthPoints,
    inviteSummary?.totalGrowthEarned ?? 0,
  )

  const rewardTiers = inviteSummary?.rewardTiers ?? FALLBACK_REWARD_TIERS
  const milestones = inviteSummary?.milestones ?? FALLBACK_MILESTONES
  const invitees = inviteSummary?.invitees ?? []
  const dualRewardPoints = inviteSummary?.dualRegisterRewardPoints ?? 88
  const freeTrialBonusPerInvite = inviteSummary?.freeTrialBonusDaysPerInvite ?? 1
  const freeTrialDaysEarned = inviteSummary?.freeTrialDaysEarned ?? 0
  const freeTrialEnabled = inviteSummary?.freeTrial?.enabled !== false

  const shareBlurb = affiliateLink
    ? `写课设/毕设直接冲反基米启动器，免梯子零配置直连写代码：点我链接微信注册立领 7 天免费用 Luna 体验模型 + 388 积分（含新人 300 分 + 双方各得 88 分）${affiliateLink}`
    : ''

  const milestoneProgressPct = Math.min(100, Math.round((paidCount / 10) * 100))

  const stats: {
    label: string
    value: string
    description: string
    icon: typeof Users
    tone: IconBadgeTone
  }[] = [
    {
      label: '已邀请注册',
      value: `${registeredCount} 人`,
      description: '通过专属链接注册的好友',
      icon: Users,
      tone: 'info',
    },
    {
      label: '已完成首充',
      value: `${paidCount} 人`,
      description: '计入 1/3/5/10 人里程碑奖励',
      icon: UserCheck,
      tone: 'warning',
    },
    {
      label: '累计邀请积分',
      value: `${totalPointsEarned.toLocaleString()} 积分`,
      description: `含注册双方各 +${dualRewardPoints} 分、首充返利与里程碑`,
      icon: Gift,
      tone: 'success',
    },
    {
      label: '累计赚取成长值',
      value: `+${totalGrowthEarned}`,
      description:
        freeTrialEnabled && freeTrialDaysEarned > 0
          ? `永久不掉级 · 已额外加赠 +${freeTrialDaysEarned} 天免费 Luna`
          : '永久计入会员等级，不掉级',
      icon: TrendingUp,
      tone: 'chart-3',
    },
  ]

  const steps = [
    {
      num: '01',
      title: '发专属链接给微信好友',
      desc: '一键复制链接或分享文案发给宿舍群、课设搭档或实验室同学',
      icon: Link2,
    },
    {
      num: '02',
      title: `微信注册立得 300 分 + 双方各得 ${dualRewardPoints} 积分`,
      desc: `好友凭链接微信注册即领 300 积分 + 7 天免费体验模型，你与好友同步实时到账 ${dualRewardPoints} 积分（官网与启动器均立即可见）；双方均为微信注册还为你额外 +${freeTrialBonusPerInvite} 天免费体验`,
      icon: UserPlus,
    },
    {
      num: '03',
      title: '首充照常返积分 + 成长值（原有福利不变）',
      desc: '好友首充 ¥38 主力卡，你仍立得 1,000 积分（约官价 ¥50 算力）+ 15 成长值，叠满里程碑免费冲高阶会员',
      icon: Sparkles,
    },
  ]

  return (
    <>
      <SectionPageLayout>
        <SectionPageLayout.Title>邀请</SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          <Button
            variant='outline'
            size='sm'
            className='h-8 gap-1.5 text-xs'
            render={<Link to={'/membership' as never} />}
          >
            <Crown className='size-3.5' />
            会员中心
          </Button>
        </SectionPageLayout.Actions>

        <SectionPageLayout.Content>
          <CardStaggerContainer className='mx-auto flex w-full max-w-7xl flex-col gap-5 sm:gap-6'>
            {/* 1. 顶部邀请核心权益与一键分享工具箱 */}
            <CardStaggerItem>
              <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
                <CardContent className='space-y-5 p-4 sm:p-6'>
                  <div className='grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center'>
                    <div className='space-y-3'>
                      <div className='inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900 dark:border-amber-400/35 dark:bg-amber-950/50 dark:text-amber-200'>
                        <Flame className='size-3.5' />
                        <span>拉室友赚积分 · 零花费免费冲黑钻</span>
                      </div>

                      <div>
                        <h2 className='text-xl font-black tracking-tight sm:text-2xl'>
                          邀微信好友注册双方各得 {dualRewardPoints} 积分 + 送 {freeTrialBonusPerInvite} 天免费 Luna，首充再返 1,000 积分
                        </h2>
                        <p className='text-muted-foreground mt-1.5 text-xs leading-relaxed sm:text-sm'>
                          原有正式邀请福利全部保留：好友微信注册立领 <strong className='text-foreground'>300 积分 + 7 天免费体验 Luna</strong>，注册即刻<strong className='text-foreground'>双方各到账 {dualRewardPoints} 积分</strong>（启动器余额实时同步），双方均为微信注册再为你<strong className='text-foreground'>额外 +{freeTrialBonusPerInvite} 天免费体验</strong>；好友首充 ¥38 主力卡仍返 <strong className='text-foreground'>1,000 积分 + 15 成长值</strong>。
                        </p>
                      </div>

                      {/* 双端具体奖励摘要胶囊 */}
                      <div className='flex flex-wrap items-center gap-2 text-xs'>
                        <span className='ag-gift-strip inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold'>
                          <Gift className='size-3.5 shrink-0' />
                          微信注册：双方各得 +{dualRewardPoints} 积分（启动器可见）
                        </span>
                        {freeTrialEnabled ? (
                          <span className='inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-950/45 dark:text-emerald-200'>
                            <CalendarPlus className='size-3.5 shrink-0' />
                            首周加码：每邀 1 位微信好友 +{freeTrialBonusPerInvite} 天免费 Luna
                            {freeTrialDaysEarned > 0 ? `（已赚 +${freeTrialDaysEarned} 天）` : ''}
                          </span>
                        ) : null}
                        <span className='bg-muted/70 text-foreground inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold'>
                          <TrendingUp className='size-3.5 shrink-0 text-amber-600' />
                          好友首充 ¥38 → +1,000 分 &amp; +15 成长值
                        </span>
                      </div>
                    </div>

                    {/* 右侧分享工具箱 */}
                    <div className='bg-muted/35 flex flex-col gap-3 rounded-2xl border-2 p-4'>
                      <div className='flex items-center justify-between gap-2'>
                        <span className='text-xs font-bold'>你的专属邀请链接</span>
                        {affiliateCode ? (
                          <button
                            type='button'
                            onClick={() => void handleCopy('code', affiliateCode)}
                            className='bg-card hover:bg-muted inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors'
                          >
                            <span>邀请码：{affiliateCode}</span>
                            {copiedKey === 'code' ? (
                              <Check className='size-3 text-emerald-600' />
                            ) : (
                              <Copy className='size-3 opacity-65' />
                            )}
                          </button>
                        ) : null}
                      </div>

                      {affiliateLoading ? (
                        <Skeleton className='h-10 w-full rounded-lg' />
                      ) : (
                        <div className='flex flex-col gap-2 sm:flex-row'>
                          <Input
                            value={affiliateLink}
                            readOnly
                            aria-label='专属邀请链接'
                            className='bg-card h-10 min-w-0 flex-1 font-mono text-xs'
                          />
                          <Button
                            className='h-10 shrink-0 gap-1.5 border-2 border-neutral-900 bg-[#ffd23f] px-5 text-xs font-black text-neutral-950 hover:bg-[#ffdc66] dark:border-amber-400'
                            onClick={() => void handleCopy('link', affiliateLink)}
                          >
                            {copiedKey === 'link' ? (
                              <Check className='size-3.5' />
                            ) : (
                              <Copy className='size-3.5' />
                            )}
                            {copiedKey === 'link' ? '已复制邀请链接' : '一键复制邀请链接'}
                          </Button>
                        </div>
                      )}

                      <div className='flex flex-wrap items-center justify-between gap-2 pt-0.5'>
                        <span className='text-muted-foreground text-[11px]'>
                          发给宿舍群 / 课设群，自带专属绑定参数
                        </span>
                        <Button
                          variant='outline'
                          size='sm'
                          disabled={!shareBlurb}
                          onClick={() => void handleCopy('blurb', shareBlurb)}
                          className='h-7 gap-1.5 text-xs'
                        >
                          {copiedKey === 'blurb' ? (
                            <Check className='size-3' />
                          ) : (
                            <MessageSquareShare className='size-3' />
                          )}
                          {copiedKey === 'blurb' ? '已复制安利文案' : '复制群分享文案'}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* 会员升级联动条：告诉用户拉几个人就能免费升级 */}
                  <div
                    data-invite-upgrade-banner='true'
                    className='bg-muted/45 flex flex-col gap-2.5 rounded-xl border px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between'
                  >
                    <div className='flex flex-wrap items-center gap-2 text-xs'>
                      <MemberBadge tier={member.tier} size='sm' />
                      {member.nextTier && member.recommendedUpgrade ? (
                        <span className='text-muted-foreground'>
                          距下一级「
                          <strong className='text-foreground'>
                            {member.nextTier.name}
                          </strong>
                          」还差{' '}
                          <strong className='text-foreground font-mono'>
                            {member.recommendedUpgrade.gapGrowth}
                          </strong>{' '}
                          成长值 — 只需再邀{' '}
                          <strong className='text-foreground font-mono'>
                            {member.recommendedUpgrade.invitesNeededFor38}
                          </strong>{' '}
                          位好友首充主力卡即可免费达标（解锁基础加赠 +{member.nextTier.memberBonusPct}% + 领 +{member.nextTier.upgradeGift} 礼金）
                        </span>
                      ) : (
                        <span className='text-muted-foreground'>
                          你已达最高黑钻等级 · 每次邀请好友首充仍稳拿最高 2,600 积分与里程碑大礼
                        </span>
                      )}
                    </div>
                    <Link
                      to={'/membership' as never}
                      className='text-foreground inline-flex shrink-0 items-center gap-1 text-xs font-bold hover:underline'
                    >
                      查看会员中心
                      <ArrowRight className='size-3.5' />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </CardStaggerItem>

            {/* 1b. 首周免费体验状态联动卡片 */}
            <CardStaggerItem>
              <FreeTrialCard />
            </CardStaggerItem>

            {/* 2. 四项核心邀请数据卡片 + 原生待划转奖励条 */}
            <CardStaggerItem>
              <div className='space-y-3'>
                {userLoading && !effectiveUser ? (
                  <Card data-card-hover='false' className='gap-0 py-0'>
                    <div className='grid grid-cols-2 divide-x sm:grid-cols-4'>
                      {['a', 'b', 'c', 'd'].map((k) => (
                        <div key={k} className='p-4 sm:p-5'>
                          <Skeleton className='h-4 w-20' />
                          <Skeleton className='mt-2.5 h-7 w-24' />
                        </div>
                      ))}
                    </div>
                  </Card>
                ) : (
                  <Card
                    data-card-hover='false'
                    className='gap-0 overflow-hidden py-0'
                  >
                    <div className='divide-border/35 grid grid-cols-2 divide-y sm:grid-cols-4 sm:divide-x sm:divide-y-0'>
                      {stats.map((item) => (
                        <div key={item.label} className='min-w-0 p-4 sm:p-5'>
                          <div className='flex items-center gap-2'>
                            <IconBadge tone={item.tone} size='stat'>
                              <item.icon />
                            </IconBadge>
                            <div className='text-muted-foreground truncate text-xs font-medium'>
                              {item.label}
                            </div>
                          </div>
                          <div className='text-foreground mt-2 font-mono text-xl font-black tracking-tight tabular-nums sm:text-2xl'>
                            {item.value}
                          </div>
                          <div className='text-muted-foreground mt-1 text-[11px]'>
                            {item.description}
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

                {hasPendingTransfer ? (
                  <div className='bg-card flex flex-col gap-3 rounded-xl border-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between'>
                    <div className='text-xs sm:text-sm'>
                      <span className='font-bold'>待划转邀请奖励：</span>
                      <span className='font-mono font-black text-emerald-700 dark:text-emerald-400'>
                        {formatQuota(pendingQuota)}
                      </span>
                      <span className='text-muted-foreground ml-2 text-xs'>
                        {complianceConfirmed
                          ? '可一键转入主余额直接调用模型'
                          : '管理员确认合规条款后开放划转'}
                      </span>
                    </div>
                    <Button
                      size='sm'
                      className='h-8 shrink-0 gap-1.5 text-xs'
                      disabled={!complianceConfirmed}
                      onClick={() => setTransferDialogOpen(true)}
                    >
                      <ArrowRightLeft className='size-3.5' />
                      转入主余额
                    </Button>
                  </div>
                ) : null}
              </div>
            </CardStaggerItem>

            {/* 3. 四档累计首充人数里程碑（1 / 3 / 5 / 10 人额外加码，支持一键领取） */}
            <CardStaggerItem>
              <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
                <div className='flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5'>
                  <div className='flex items-center gap-2'>
                    <Award className='size-4 text-amber-600' />
                    <h3 className='text-sm font-black tracking-tight sm:text-base'>
                      累计邀友首充里程碑（额外叠加奖励）
                    </h3>
                  </div>
                  <span className='text-muted-foreground font-mono text-xs font-semibold tabular-nums'>
                    当前进度：{paidCount} / 10 位首充好友
                  </span>
                </div>

                <CardContent className='space-y-4 p-4 sm:p-5'>
                  {/* 总进度条 */}
                  <div className='bg-muted h-2 w-full overflow-hidden rounded-full'>
                    <div
                      className='h-full rounded-full bg-amber-400 transition-all duration-300'
                      style={{ width: `${Math.max(3, milestoneProgressPct)}%` }}
                    />
                  </div>

                  {/* 4 张里程碑卡片 */}
                  <div
                    data-invite-milestones='true'
                    className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'
                  >
                    {milestones.map((m) => {
                      let cardTone = 'border-border/50 bg-muted/20'
                      if (m.canClaim) {
                        cardTone =
                          'border-neutral-900 bg-amber-50/90 dark:border-amber-400 dark:bg-amber-950/35'
                      } else if (m.claimed) {
                        cardTone =
                          'border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-950/20'
                      }

                      let badgeTone = 'bg-muted text-muted-foreground'
                      let badgeLabel = `差 ${m.remaining} 人`
                      if (m.claimed) {
                        badgeTone =
                          'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        badgeLabel = '已领取'
                      } else if (m.canClaim) {
                        badgeTone =
                          'bg-neutral-900 text-amber-300 dark:bg-amber-300 dark:text-neutral-950'
                        badgeLabel = '可领取'
                      }

                      return (
                      <div
                        key={m.count}
                        data-milestone-card={m.count}
                        className={cn(
                          'flex flex-col justify-between gap-3 rounded-xl border-2 p-3.5 transition-colors',
                          cardTone,
                        )}
                      >
                        <div className='space-y-2'>
                          <div className='flex items-center justify-between gap-2'>
                            <span className='font-mono text-xs font-black'>
                              满 {m.count} 人
                            </span>
                            <span
                              className={cn(
                                'rounded-md px-2 py-0.5 text-[10px] font-bold',
                                badgeTone,
                              )}
                            >
                              {badgeLabel}
                            </span>
                          </div>

                          <div>
                            <div className='text-sm font-bold'>{m.title}</div>
                            <div className='text-muted-foreground text-[11px]'>
                              {m.subtitle}
                            </div>
                          </div>

                          <div className='space-y-0.5 pt-1 font-mono tabular-nums'>
                            <div className='text-lg font-black text-emerald-700 dark:text-emerald-400'>
                              +{m.bonusPoints.toLocaleString()} 积分
                            </div>
                            <div className='text-xs font-semibold text-amber-700 dark:text-amber-300'>
                              +{m.bonusGrowth} 成长值
                            </div>
                          </div>
                        </div>

                        {m.canClaim ? (
                          <Button
                            size='sm'
                            className='h-8 w-full gap-1 text-xs'
                            disabled={claimingCount === m.count}
                            onClick={() => void handleClaimMilestone(m.count)}
                          >
                            {claimingCount === m.count ? (
                              <Loader2 className='size-3.5 animate-spin' />
                            ) : (
                              <Gift className='size-3.5' />
                            )}
                            立即领取奖励
                          </Button>
                        ) : (
                          <div className='text-muted-foreground border-t pt-2 text-[11px]'>
                            {m.claimed
                              ? '已发放到主余额与成长账本'
                              : `再邀 ${m.remaining} 位好友首充即可解锁`}
                          </div>
                        )}
                      </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            </CardStaggerItem>

            {/* 4. 透明阶梯返利表 + 3 步流程与热敏小票联动 */}
            <CardStaggerItem>
              <div className='grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]'>
                {/* 左：好友首充 5 档阶梯奖励明账 */}
                <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
                  <div className='border-b px-4 py-3.5 sm:px-5'>
                    <h3 className='text-sm font-black tracking-tight sm:text-base'>
                      好友首充阶梯奖励明细
                    </h3>
                    <p className='text-muted-foreground mt-0.5 text-xs'>
                      按好友首单实付档位实时发放积分 + 成长值，不封顶
                    </p>
                  </div>

                  <div className='overflow-x-auto'>
                    <table
                      data-invite-reward-table='true'
                      className='w-full text-left text-xs'
                    >
                      <thead>
                        <tr className='border-b bg-muted/45 text-muted-foreground'>
                          <th className='px-4 py-2.5 font-semibold'>好友首充档位</th>
                          <th className='px-3 py-2.5 font-semibold'>你获赠积分</th>
                          <th className='px-4 py-2.5 font-semibold'>你获赠成长值</th>
                        </tr>
                      </thead>
                      <tbody className='divide-y'>
                        {rewardTiers.map((row) => (
                          <tr
                            key={row.skuCode}
                            className={cn(
                              row.featured && 'bg-amber-50/80 dark:bg-amber-950/25',
                            )}
                          >
                            <td className='px-4 py-3'>
                              <div className='flex items-center gap-2 font-semibold'>
                                <span className='font-mono font-bold'>
                                  ¥{row.priceCny}
                                </span>
                                <span>{row.name}</span>
                                {row.featured ? (
                                  <span className='rounded bg-neutral-900 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 dark:bg-amber-300 dark:text-neutral-950'>
                                    最常见
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td className='px-3 py-3 font-mono whitespace-nowrap tabular-nums'>
                              <span className='font-black text-emerald-700 dark:text-emerald-400'>
                                +{row.inviterPoints.toLocaleString()} 积分
                              </span>
                              {row.anchorNote ? (
                                <span className='text-muted-foreground ml-1.5 text-[10px] font-sans'>
                                  （{row.anchorNote}）
                                </span>
                              ) : null}
                            </td>
                            <td className='px-4 py-3 font-mono font-bold text-amber-700 whitespace-nowrap tabular-nums dark:text-amber-300'>
                              +{row.inviterGrowth} 成长值
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className='text-muted-foreground border-t bg-muted/25 px-4 py-2.5 text-[11px] sm:px-5'>
                    注册即享双端加码：好友凭你的链接通过微信注册成功，双方同步实时到账{' '}
                    <strong className='text-foreground font-mono'>+{dualRewardPoints} 积分</strong>
                    （官网与启动器均可立即查看），且双方均为微信注册时额外为你加赠{' '}
                    <strong className='text-foreground font-mono'>+{freeTrialBonusPerInvite} 天</strong>{' '}
                    Luna 免费体验（独立体验池，不扣正常积分）。
                  </div>
                </Card>

                {/* 右：3 步流程 + 热敏算力小票裂变加码 */}
                <div className='flex flex-col gap-4'>
                  <Card data-card-hover='false' className='gap-0 py-0'>
                    <div className='border-b px-4 py-3.5 sm:px-5'>
                      <h3 className='text-sm font-black tracking-tight sm:text-base'>
                        3 步拿满邀请奖励
                      </h3>
                    </div>
                    <CardContent className='space-y-3.5 p-4 sm:p-5'>
                      {steps.map((step) => (
                        <div key={step.num} className='flex items-start gap-3'>
                          <span className='bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-black'>
                            {step.num}
                          </span>
                          <div className='min-w-0'>
                            <div className='text-xs font-bold sm:text-sm'>
                              {step.title}
                            </div>
                            <p className='text-muted-foreground mt-0.5 text-xs leading-relaxed'>
                              {step.desc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card data-card-hover='false' className='gap-0 py-0'>
                    <CardContent className='flex items-start gap-3 p-4 sm:p-5'>
                      <span className='flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'>
                        <ReceiptText className='size-4' />
                      </span>
                      <div className='min-w-0 space-y-1'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <span className='text-sm font-bold'>
                            晒热敏算力小票，每周再领 +300 积分
                          </span>
                        </div>
                        <p className='text-muted-foreground text-xs leading-relaxed'>
                          反基米桌面启动器打出的复古热敏算力小票，底部自动附带你的专属邀请二维码。发 QQ 空间 / 朋友圈 / 小红书不仅省事拉新，截图进群每周还能额外领 +300 积分。
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </CardStaggerItem>

            {/* 5. 受邀好友实时进度表 */}
            <CardStaggerItem>
              <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
                <div className='flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3.5 sm:px-5'>
                  <h3 className='text-sm font-black tracking-tight sm:text-base'>
                    受邀好友进度
                  </h3>
                  <span className='text-muted-foreground text-xs'>
                    共 {registeredCount} 位好友 · {paidCount} 位已完成首充
                  </span>
                </div>

                <CardContent className='p-4 sm:p-5'>
                  {invitees.length > 0 ? (
                    <div className='divide-y'>
                      {invitees.map((row) => {
                        let stageLabel = '已注册'
                        let stageTone = 'bg-muted text-muted-foreground'
                        if (row.stage === 'first_recharged') {
                          stageLabel = `已首充 ¥${row.firstRechargeCny}`
                          stageTone =
                            'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        } else if (row.stage === 'activated') {
                          stageLabel = '已激活调用'
                          stageTone =
                            'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                        }
                        return (
                          <div
                            key={row.id}
                            className='flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between'
                          >
                            <div className='flex items-center gap-2.5'>
                              <span className='font-mono text-sm font-bold'>
                                {row.inviteeMasked}
                              </span>
                              <span
                                className={cn(
                                  'rounded-md px-2 py-0.5 text-[11px] font-bold',
                                  stageTone,
                                )}
                              >
                                {stageLabel}
                              </span>
                              <span className='text-muted-foreground font-mono text-[11px]'>
                                {formatDateTime(row.updatedAt)}
                              </span>
                            </div>

                            <div className='flex flex-wrap items-center gap-2 font-mono text-xs font-bold tabular-nums'>
                              {row.trialDayRewarded ? (
                                <span className='rounded-md bg-teal-100 px-2 py-0.5 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200'>
                                  +{freeTrialBonusPerInvite} 天免费体验
                                </span>
                              ) : null}
                              {row.pointsRewarded > 0 ? (
                                <span className='rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'>
                                  +{row.pointsRewarded.toLocaleString()} 积分
                                </span>
                              ) : null}
                              {row.growthRewarded > 0 ? (
                                <span className='rounded-md bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'>
                                  +{row.growthRewarded} 成长值
                                </span>
                              ) : null}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className='text-muted-foreground flex flex-col items-center justify-center gap-2 py-6 text-center text-xs'>
                      <p>
                        还没有受邀好友记录 — 复制上方专属链接发给同学，好友注册即领 300 积分，完成首充后奖励会自动结算到这里。
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </CardStaggerItem>
          </CardStaggerContainer>
        </SectionPageLayout.Content>
      </SectionPageLayout>

      <TransferDialog
        open={transferDialogOpen}
        onOpenChange={setTransferDialogOpen}
        onConfirm={handleTransfer}
        availableQuota={pendingQuota}
        transferring={transferring}
      />
    </>
  )
}
