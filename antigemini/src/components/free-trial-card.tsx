import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Clock,
  Download,
  Gift,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { IconBadge } from '@/components/ui/icon-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

export interface FreeTrialEventRow {
  id: number
  eventType: string
  daysDelta: number
  title: string
  createdAt: string
}

export interface FreeTrialStatusData {
  enabled: boolean
  eligible: boolean
  isWeChatBound: boolean
  status: 'disabled' | 'ineligible' | 'active' | 'expired' | string
  active: boolean
  baseDays: number
  inviteBonusDays: number
  invitedWeChatCount: number
  totalDays: number
  remainingSeconds: number
  remainingDays: number
  remainingHours: number
  expiresAt: string | null
  models: string[]
  channelGroup: string
  userGroup: string
  dualInvitePoints: number
  inviteBonusDaysPerFriend: number
  events: FreeTrialEventRow[]
}

async function fetchFreeTrialStatus(): Promise<FreeTrialStatusData | null> {
  try {
    const res = await api.get('/api/ag/free-trial/status', {
      skipErrorHandler: true,
    })
    const body = res?.data as
      | { success?: boolean; data?: FreeTrialStatusData }
      | undefined
    return body?.success && body.data ? body.data : null
  } catch {
    return null
  }
}

function useFreeTrialStatus() {
  const userId = useAuthStore((s) => s.auth.user?.id ?? null)
  return useQuery({
    queryKey: ['ag-free-trial-status', userId ?? 'anon'],
    queryFn: fetchFreeTrialStatus,
    enabled: Boolean(userId),
    staleTime: 30_000,
    retry: false,
  })
}

function formatRemainingText(data: FreeTrialStatusData): string {
  if (!data.active || data.remainingSeconds <= 0) return '已到期'
  const totalHours = Math.max(1, Math.ceil(data.remainingSeconds / 3600))
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  if (days >= 1 && hours > 0) return `剩余 ${days} 天 ${hours} 小时`
  if (days >= 1) return `剩余 ${days} 天`
  return `剩余 ${hours} 小时`
}

function formatShortExpiry(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function FreeTrialCard(props: { className?: string }) {
  const { data, isLoading } = useFreeTrialStatus()

  if (isLoading) {
    return (
      <Card
        data-card-hover='false'
        className={cn('gap-0 overflow-hidden py-0', props.className)}
      >
        <CardContent className='space-y-3 p-4 sm:p-5'>
          <Skeleton className='h-5 w-52' />
          <Skeleton className='h-4 w-full max-w-md' />
          <div className='flex gap-2'>
            <Skeleton className='h-9 w-44' />
            <Skeleton className='h-9 w-36' />
          </div>
        </CardContent>
      </Card>
    )
  }

  // Hide cleanly when opening-week free trial is disabled on this environment
  if (!data || !data.enabled) return null

  const expiryStr = formatShortExpiry(data.expiresAt)
  const isActive = data.active && data.isWeChatBound
  const isExpired = data.isWeChatBound && !data.active

  let statusBadge = (
    <span className='inline-flex items-center gap-1 rounded-full border border-amber-600/40 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:border-amber-400/40 dark:bg-amber-900/60 dark:text-amber-200'>
      微信注册用户专享
    </span>
  )
  if (isActive) {
    statusBadge = (
      <span className='inline-flex items-center gap-1 rounded-full border border-emerald-600/40 bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-900/60 dark:text-emerald-200'>
        <Clock className='size-3' />
        {formatRemainingText(data)}
      </span>
    )
  } else if (isExpired) {
    statusBadge = (
      <span className='inline-flex items-center gap-1 rounded-full border border-amber-600/40 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:border-amber-400/40 dark:bg-amber-900/60 dark:text-amber-200'>
        体验已到期 · 邀好友可续
      </span>
    )
  }

  let descriptionNode = (
    <>
      新用户通过微信扫码注册即可免费畅用 7 天{' '}
      <strong className='text-foreground'>Luna 体验模型</strong>
      （不消耗正常业务积分）。当前账号尚未绑定微信，可前往账号安全绑定或用微信新开账号体验。
    </>
  )
  if (isActive) {
    descriptionNode = (
      <>
        在 Codex 下拉框直接选带「<strong className='text-foreground'>免费体验</strong>」标识的专属模型（
        <code className='font-mono text-[11px]'>-free</code>
        ）即可走独立免费池随便用、不扣正常积分；正价版 Luna 与旗舰主力模型照常走标准付费池，两套完全分开互不打扰。
      </>
    )
  } else if (isExpired) {
    descriptionNode = (
      <>
        你的免费体验周期已结束，现在切回标准付费池正常使用。每邀请 1 位微信新好友注册，即可立即额外{' '}
        <strong className='text-foreground'>
          +{data.inviteBonusDaysPerFriend} 天免费体验
        </strong>{' '}
        并双方各得{' '}
        <strong className='text-foreground'>
          +{data.dualInvitePoints} 积分
        </strong>
        。
      </>
    )
  }

  let actionButtons = (
    <Button
      size='sm'
      className='h-9 gap-1.5 px-4 text-xs font-bold'
      render={<Link to={'/profile' as never} />}
    >
      <Sparkles className='size-3.5' />
      前往账号设置绑定微信
      <ArrowRight className='size-3.5' />
    </Button>
  )
  if (isActive) {
    actionButtons = (
      <>
        <Button
          size='sm'
          variant='secondary'
          className='h-9 gap-1.5 border border-neutral-900 bg-[#ffd23f] px-4 text-xs font-bold text-neutral-950 hover:bg-[#ffdc66] dark:border-amber-400'
          render={<Link to={'/invite' as never} />}
        >
          <UserPlus className='size-3.5' />
          邀微信好友 +1 天 &amp; 各得 {data.dualInvitePoints} 积分
          <ArrowRight className='size-3.5' />
        </Button>

        <Button
          size='sm'
          variant='outline'
          className='h-9 gap-1.5 px-3.5 text-xs font-semibold'
          render={<Link to={'/download' as never} />}
        >
          <Download className='size-3.5' />
          启动器一键开写
        </Button>
      </>
    )
  } else if (isExpired) {
    actionButtons = (
      <Button
        size='sm'
        className='h-9 gap-1.5 px-4 text-xs font-bold'
        render={<Link to={'/invite' as never} />}
      >
        <Gift className='size-3.5' />
        去邀微信好友 +1 天免费 &amp; 各得 {data.dualInvitePoints} 积分
        <ArrowRight className='size-3.5' />
      </Button>
    )
  }

  return (
    <Card
      data-card-hover='false'
      data-free-trial-card='true'
      className={cn('gap-0 overflow-hidden py-0', props.className)}
    >
      {/* 顶部柔和撞色条：延续孟菲斯卡片结构，不突兀 */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-3 sm:px-5',
          isActive
            ? 'bg-emerald-50/85 dark:bg-emerald-950/35'
            : 'bg-amber-50/80 dark:bg-amber-950/30',
        )}
      >
        <div className='flex min-w-0 flex-wrap items-center gap-2'>
          <IconBadge tone={isActive ? 'success' : 'warning'} size='sm'>
            <Sparkles />
          </IconBadge>
          <span className='text-sm font-black tracking-tight sm:text-base'>
            开业首周特惠 · Luna 免费体验
          </span>
          {statusBadge}
        </div>

        <div className='flex flex-wrap items-center gap-2 text-xs'>
          <span className='bg-card inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold'>
            <ShieldCheck className='size-3 text-emerald-600' />
            独立体验池 · 0 积分
          </span>
          {isActive && expiryStr ? (
            <span className='text-muted-foreground font-mono text-[11px]'>
              截止 {expiryStr}
            </span>
          ) : null}
        </div>
      </div>

      <CardContent className='space-y-4 p-4 sm:p-5'>
        {/* 模型标签与号池隔离说明 */}
        <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div className='space-y-1.5'>
            <div className='flex flex-wrap items-center gap-1.5'>
              <span className='text-muted-foreground text-xs font-semibold'>
                免费体验模型：
              </span>
              {data.models.map((m) => (
                <span
                  key={m}
                  className='bg-secondary text-secondary-foreground inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-bold'
                >
                  {m}
                </span>
              ))}
              {data.isWeChatBound ? (
                <span className='text-muted-foreground font-mono text-[11px]'>
                  （基础 {data.baseDays} 天
                  {data.inviteBonusDays > 0
                    ? ` + 邀友加赠 ${data.inviteBonusDays} 天`
                    : ''}
                  ）
                </span>
              ) : null}
            </div>
            <p className='text-muted-foreground text-xs leading-relaxed'>
              {descriptionNode}
            </p>
          </div>
        </div>

        {/* 突出清晰的主交互按钮区 */}
        <div className='flex flex-wrap items-center gap-2.5 pt-0.5'>
          {actionButtons}
        </div>
      </CardContent>
    </Card>
  )
}
