import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Check,
  Copy,
  FileText,
  Gift,
  KeyRound,
  Settings2,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout'
import {
  CardStaggerContainer,
  CardStaggerItem,
} from '@/components/page-transition'
import { StatusBadge } from '@/components/status-badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { IconBadge } from '@/components/ui/icon-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { AnnouncementsPanel } from '@/features/dashboard/components/overview/announcements-panel'
import { ApiInfoPanel } from '@/features/dashboard/components/overview/api-info-panel'
import { FAQPanel } from '@/features/dashboard/components/overview/faq-panel'
import { OverviewDashboard as UpstreamOverviewDashboard } from '@/features/dashboard/components/overview/overview-dashboard'
import { SummaryCards } from '@/features/dashboard/components/overview/summary-cards'
import {
  useAnnouncements,
  useApiInfo,
  useDashboardContentVisibility,
  useFAQ,
} from '@/features/dashboard/hooks/use-status-data'
import { useProfile } from '@/features/profile/hooks'
import { getDisplayName } from '@/features/profile/lib'
import type { UserProfile } from '@/features/profile/types'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { useStatus } from '@/hooks/use-status'
import { getSelf } from '@/lib/api'
import { getUserAvatarFallback, getUserAvatarStyle } from '@/lib/avatar'
import { formatQuota } from '@/lib/format'
import { getRoleLabel, ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { MemberBadge } from '../../components/member-badge'
import { TieredCheckinCard } from '../../components/tiered-checkin-card'
import { OFFICIAL_QQ_GROUP } from '../../memphis/assets'
import { useMemberState } from '../../memphis/membership'

export function OfficialQqGroupBanner() {
  const { copiedText, copyToClipboard } = useCopyToClipboard({
    successMessage: `已复制 QQ 群号 ${OFFICIAL_QQ_GROUP}，打开 QQ 搜群即可加入`,
    errorMessage: `请手动复制 QQ 群号：${OFFICIAL_QQ_GROUP}`,
  })
  const copied = copiedText === OFFICIAL_QQ_GROUP

  return (
    <Card
      data-card-hover='false'
      role='region'
      aria-label='官方用户交流 QQ 群'
      className='gap-0 overflow-hidden border-[#111111] bg-[#ffd23f] py-0 text-[#111111] dark:border-[#ffd23f] dark:bg-[#2b2514] dark:text-[#f7f1e5]'
    >
      <CardContent className='flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5'>
        <div className='flex min-w-0 flex-wrap items-center gap-2 sm:gap-3'>
          <span className='inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-2.5 py-0.5 text-xs font-extrabold text-[#ffd23f] dark:bg-[#ffd23f] dark:text-[#111111]'>
            <Users className='size-3.5' aria-hidden='true' />
            官方交流 QQ 群
          </span>
          <span className='text-xs font-semibold sm:text-sm'>
            安装排障 · 问题反馈 · 福利通知，欢迎进群
          </span>
        </div>

        <div className='flex shrink-0 items-center gap-2'>
          <span
            className='select-all rounded-lg border-2 border-[#111111] bg-white px-2.5 py-0.5 font-mono text-sm font-black tracking-wider text-[#111111] dark:border-[#ffd23f] dark:bg-[#161822] dark:text-[#ffd23f]'
            title='可点击右侧按钮复制，或在 QQ 中直接搜索群号'
          >
            {OFFICIAL_QQ_GROUP}
          </span>
          <Button
            type='button'
            size='sm'
            className='h-8 gap-1.5 rounded-full border-2 border-[#111111] bg-[#ff7eb6] px-3 text-xs font-extrabold text-[#111111] hover:bg-[#ff66a8] dark:border-[#ffd23f]'
            onClick={() => void copyToClipboard(OFFICIAL_QQ_GROUP)}
            aria-label={`复制官方 QQ 群号 ${OFFICIAL_QQ_GROUP}`}
          >
            {copied ? (
              <Check className='size-3.5' aria-hidden='true' />
            ) : (
              <Copy className='size-3.5' aria-hidden='true' />
            )}
            <span>{copied ? '已复制' : '复制群号'}</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function PersonalBannerCard({
  profile,
  loading,
}: {
  profile: UserProfile | null
  loading: boolean
}) {
  const { t } = useTranslation()
  const authUser = useAuthStore((s) => s.auth.user)
  const member = useMemberState()

  if (loading && !authUser) {
    return (
      <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
        <CardContent className='p-4 sm:p-5'>
          <div className='flex items-center gap-4'>
            <Skeleton className='size-14 rounded-2xl' />
            <div className='space-y-2'>
              <Skeleton className='h-6 w-44' />
              <Skeleton className='h-4 w-64' />
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const effective = profile ?? (authUser as unknown as UserProfile | null)
  if (!effective) return null

  const displayName = getDisplayName(effective)
  const avatarName = effective.username || displayName
  const avatarFallback = getUserAvatarFallback(avatarName)
  const avatarFallbackStyle = getUserAvatarStyle(avatarName)
  const isStaff = (effective.role ?? ROLE.GUEST) >= ROLE.ADMIN
  const roleLabel = getRoleLabel(effective.role)

  return (
    <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
      <CardContent className='p-3.5 sm:p-5'>
        <div className='flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4'>
          <div className='flex min-w-0 items-center gap-3 sm:gap-4'>
            <Avatar className='ring-background h-12 w-12 shrink-0 rounded-xl text-sm ring-2 sm:h-14 sm:w-14 sm:rounded-2xl sm:text-base'>
              <AvatarFallback
                className='rounded-xl font-semibold text-white sm:rounded-2xl'
                style={avatarFallbackStyle}
              >
                {avatarFallback}
              </AvatarFallback>
            </Avatar>

            <div className='min-w-0 flex-1 space-y-1.5'>
              <div className='flex min-w-0 flex-wrap items-center gap-2'>
                <h2 className='truncate text-lg font-semibold tracking-tight sm:text-xl'>
                  {displayName}
                </h2>
                <Link
                  to={'/membership' as never}
                  className='inline-flex transition-transform hover:-translate-y-0.5'
                  title='查看会员中心与权益'
                >
                  <MemberBadge tier={member.tier} showDiscount size='sm' />
                </Link>
                <span className='text-muted-foreground font-mono text-xs font-semibold'>
                  {member.memberNo}
                </span>
                {isStaff ? (
                  <StatusBadge
                    label={roleLabel}
                    variant='neutral'
                    copyable={false}
                  />
                ) : null}
                {effective.id ? (
                  <StatusBadge
                    label={`${t('User ID')} ${effective.id}`}
                    variant='info'
                    copyText={String(effective.id)}
                  />
                ) : null}
              </div>

              <div className='text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm'>
                <span className='truncate'>@{effective.username}</span>
                {effective.email ? (
                  <>
                    <span>·</span>
                    <span className='truncate'>{effective.email}</span>
                  </>
                ) : null}
                <span>·</span>
                <span className='truncate'>
                  会员基础加赠 +{member.tier.memberBonusPct}%（大档 +{member.tier.bonusPct}%）
                  {member.nextTier
                    ? ` · 距${member.nextTier.name}差 ${member.pointsToNext} 成长值`
                    : ' · 已达最高等级'}
                </span>
              </div>
            </div>
          </div>

          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            <Button
              size='sm'
              className='h-8 gap-1.5 text-xs'
              render={<Link to='/wallet' />}
            >
              <Wallet className='size-3.5' />
              充能升级
            </Button>
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-xs'
              render={<Link to='/profile' />}
            >
              <Settings2 className='size-3.5' />
              账号偏好
            </Button>
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-xs'
              render={<Link to='/security' />}
            >
              <ShieldCheck className='size-3.5' />
              安全设置
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function QuickShortcutsCard() {
  const shortcuts = [
    {
      title: 'API 密钥',
      description: '创建或复制客户端密钥',
      to: '/keys' as const,
      icon: KeyRound,
      tone: 'info' as const,
    },
    {
      title: '钱包与充值',
      description: '查看积分余额、兑换码充能',
      to: '/wallet' as const,
      icon: Wallet,
      tone: 'success' as const,
    },
    {
      title: '使用明细',
      description: '查看模型调用与积分消耗记录',
      to: '/usage-logs/common' as const,
      icon: FileText,
      tone: 'chart-4' as const,
    },
  ]

  return (
    <div className='grid gap-3 sm:grid-cols-3'>
      {shortcuts.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className='group block focus-visible:outline-none'
        >
          <Card
            data-card-hover='false'
            className='h-full gap-0 py-0 transition-transform duration-150 group-hover:-translate-y-0.5'
          >
            <CardContent className='flex items-center justify-between gap-3 p-3.5 sm:p-4'>
              <div className='flex min-w-0 items-center gap-3'>
                <IconBadge tone={item.tone} size='sm'>
                  <item.icon />
                </IconBadge>
                <div className='min-w-0'>
                  <div className='truncate text-sm font-semibold'>
                    {item.title}
                  </div>
                  <div className='text-muted-foreground truncate text-xs'>
                    {item.description}
                  </div>
                </div>
              </div>
              <ArrowRight className='text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5' />
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  )
}

function InviteQuickCard({ profile }: { profile: UserProfile | null }) {
  const affCount = profile?.aff_count ?? 0
  const affQuota = profile?.aff_quota ?? 0

  return (
    <Card data-card-hover='false' className='gap-0 overflow-hidden py-0'>
      <CardContent className='flex flex-col gap-3 p-4 sm:p-5'>
        <div className='flex items-start justify-between gap-3'>
          <div className='flex min-w-0 items-center gap-3'>
            <IconBadge tone='chart-3' size='lg'>
              <Gift className='size-4 sm:size-5' />
            </IconBadge>
            <div className='min-w-0'>
              <h3 className='text-base font-semibold tracking-tight'>
                邀好友赚积分 &amp; 成长值
              </h3>
              <p className='text-muted-foreground mt-0.5 text-xs'>
                好友首充 ¥38 返 1,000 积分 + 15 成长值 · 已邀 {affCount} 人
                {affQuota > 0 ? ` · 待转入 ${formatQuota(affQuota)}` : ''}
              </p>
            </div>
          </div>
          <Button
            variant='outline'
            size='sm'
            className='h-8 shrink-0 gap-1 text-xs'
            render={<Link to={'/invite' as never} />}
          >
            去邀请
            <ArrowRight className='size-3.5' />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function StudentOverviewDashboard() {
  const { profile, loading, refreshProfile } = useProfile()
  const { status } = useStatus()
  const member = useMemberState()
  const queryClient = useQueryClient()
  const prevCheckedInRef = useRef<boolean | undefined>(undefined)
  const welcomeSyncedRef = useRef(false)

  useEffect(() => {
    if (member.welcomeBonusAwarded > 0 && !welcomeSyncedRef.current) {
      welcomeSyncedRef.current = true
      void refreshProfile()
      void queryClient.invalidateQueries({
        queryKey: ['dashboard', 'overview'],
      })
    }
  }, [member.welcomeBonusAwarded, queryClient, refreshProfile])

  const checkinEnabled = status?.checkin_enabled === true
  const turnstileEnabled = !!(
    status?.turnstile_check && status?.turnstile_site_key
  )
  const turnstileSiteKey = status?.turnstile_site_key || ''

  const { items: apiInfoItems } = useApiInfo()
  const { items: announcements } = useAnnouncements()
  const { items: faqItems } = useFAQ()
  const {
    apiInfo: apiInfoEnabled,
    announcements: announcementsEnabled,
    faq: faqEnabled,
  } = useDashboardContentVisibility()

  const showApiInfoPanel = apiInfoEnabled && apiInfoItems.length > 0
  const showAnnouncementsPanel = announcementsEnabled && announcements.length > 0
  const showFAQPanel = faqEnabled && faqItems.length > 0
  const showInfoPanels =
    showApiInfoPanel || showAnnouncementsPanel || showFAQPanel

  // Sync user balance immediately after a successful check-in in CheckinCalendarCard
  useEffect(() => {
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated') return
      const key = event.query.queryKey
      if (!Array.isArray(key) || key[0] !== 'checkin-status') return
      const data = event.query.state.data as
        | { stats?: { checked_in_today?: boolean } }
        | undefined
      if (!data?.stats) return

      const checkedToday = data.stats.checked_in_today === true
      const prev = prevCheckedInRef.current
      prevCheckedInRef.current = checkedToday

      if (prev === false && checkedToday) {
        void refreshProfile()
        void getSelf()
          .then((res) => {
            if (res.success && res.data) {
              const store = useAuthStore.getState().auth
              store.setUser({ ...(store.user ?? res.data), ...res.data })
            }
          })
          .catch(() => {})
        void queryClient.invalidateQueries({
          queryKey: ['dashboard', 'overview', 'summary-sparklines'],
        })
      }
    })
  }, [queryClient, refreshProfile])

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>概览</SectionPageLayout.Title>
      <SectionPageLayout.Content>
        <CardStaggerContainer className='mx-auto flex w-full max-w-7xl flex-col gap-4 sm:gap-5'>
          <CardStaggerItem>
            <OfficialQqGroupBanner />
          </CardStaggerItem>

          <CardStaggerItem>
            <PersonalBannerCard profile={profile} loading={loading} />
          </CardStaggerItem>

          <CardStaggerItem>
            <div className='grid gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.46fr)] xl:items-start'>
              <div className='order-2 space-y-4 sm:space-y-5 xl:order-1'>
                <SummaryCards />
                <QuickShortcutsCard />

                {showInfoPanels ? (
                  <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
                    {showAnnouncementsPanel ? <AnnouncementsPanel /> : null}
                    {showApiInfoPanel ? <ApiInfoPanel /> : null}
                    {showFAQPanel ? <FAQPanel /> : null}
                  </div>
                ) : null}
              </div>

              <div className='order-1 space-y-4 sm:space-y-5 xl:sticky xl:top-6 xl:order-2'>
                {checkinEnabled ? (
                  <TieredCheckinCard
                    checkinEnabled={checkinEnabled}
                    turnstileEnabled={turnstileEnabled}
                    turnstileSiteKey={turnstileSiteKey}
                    onAfterCheckin={() => void refreshProfile()}
                  />
                ) : null}
                <InviteQuickCard profile={profile} />
              </div>
            </div>
          </CardStaggerItem>
        </CardStaggerContainer>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}

export function OverviewDashboard() {
  const role = useAuthStore((s) => s.auth.user?.role ?? ROLE.GUEST)
  const member = useMemberState()
  if (role >= ROLE.ADMIN && !member.isPreviewing) {
    return <UpstreamOverviewDashboard />
  }
  return <StudentOverviewDashboard />
}
