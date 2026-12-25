import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Loader2,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CheckinCalendarCard as UpstreamCheckinCalendarCard } from '@/features/profile/components/checkin-calendar-card'
import { api, getSelf } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

interface CheckinDaySchedule {
  day: number
  points: number
  isChest: boolean
}

interface CheckinRecord {
  checkin_date: string
  points: number
  streak_day: number
  is_chest: boolean
}

interface CheckinStatusData {
  today: string
  month: string
  tierCode: string
  tierName: string
  isPaidTier: boolean
  checkedInToday: boolean
  todayPoints: number
  currentStreak: number
  nextStreakDay: number
  nextDayReward: number
  monthlyPoints: number
  todayMonthPoints: number
  monthlyCap: number | null
  monthlyCapReached: boolean
  totalCheckins: number
  totalPoints: number
  day7ChestPoints: number
  weeklyMaxPoints: number
  schedule: CheckinDaySchedule[]
  records: CheckinRecord[]
}

function getCurrentMonthStr(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number)
  const d = new Date(y, (m || 1) - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const WEEK_DAYS = ['日', '一', '二', '三', '四', '五', '六']

async function fetchTieredCheckinStatus(
  month: string,
): Promise<CheckinStatusData | null> {
  try {
    const res = await api.get(
      `/api/ag/checkin/status?month=${encodeURIComponent(month)}`,
      { skipErrorHandler: true },
    )
    const body = res?.data as
      | { success?: boolean; data?: CheckinStatusData }
      | undefined
    return body?.success && body.data ? body.data : null
  } catch {
    return null
  }
}

export function TieredCheckinCard({
  checkinEnabled,
  turnstileEnabled,
  turnstileSiteKey,
  onAfterCheckin,
}: {
  checkinEnabled: boolean
  turnstileEnabled: boolean
  turnstileSiteKey: string
  onAfterCheckin?: () => void
}) {
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.auth.user)
  const [month, setMonth] = useState(getCurrentMonthStr)
  const [submitting, setSubmitting] = useState(false)

  const { data, isLoading, isFetched } = useQuery({
    queryKey: ['ag-checkin-status', user?.id ?? 'anon', month],
    queryFn: () => fetchTieredCheckinStatus(month),
    enabled: Boolean(user?.id),
    staleTime: 30_000,
    retry: false,
  })

  const recordMap = useMemo(() => {
    const map = new Map<string, CheckinRecord>()
    for (const r of data?.records ?? []) {
      map.set(r.checkin_date, r)
    }
    return map
  }, [data?.records])

  const calendarCells = useMemo(() => {
    const [y, m] = month.split('-').map(Number)
    const first = new Date(y, (m || 1) - 1, 1)
    const startWeekday = first.getDay()
    const daysInMonth = new Date(y, m || 1, 0).getDate()
    const cells: Array<{ dateStr: string; day: number } | null> = []
    for (let i = 0; i < startWeekday; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateStr: `${month}-${String(d).padStart(2, '0')}`,
        day: d,
      })
    }
    return cells
  }, [month])

  // Graceful fallback to upstream native CheckinCalendarCard if growth sidecar is offline
  if (isFetched && !data) {
    return (
      <UpstreamCheckinCalendarCard
        checkinEnabled={checkinEnabled}
        turnstileEnabled={turnstileEnabled}
        turnstileSiteKey={turnstileSiteKey}
      />
    )
  }

  const handleCheckin = async () => {
    if (submitting || data?.checkedInToday || data?.monthlyCapReached) return
    setSubmitting(true)
    try {
      const res = await api.post(
        '/api/ag/checkin',
        {},
        { skipErrorHandler: true },
      )
      const body = res?.data as
        | { success?: boolean; message?: string; data?: { pointsAwarded?: number } }
        | undefined
      if (body?.success) {
        toast.success(body.message || '签到成功！')
        const selfRes = await getSelf().catch(() => null)
        if (selfRes?.success && selfRes.data) {
          const store = useAuthStore.getState().auth
          store.setUser({ ...(store.user ?? selfRes.data), ...selfRes.data })
        }
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['ag-checkin-status'] }),
          queryClient.invalidateQueries({ queryKey: ['ag-membership'] }),
          queryClient.invalidateQueries({
            queryKey: ['dashboard', 'overview', 'summary-sparklines'],
          }),
        ])
        onAfterCheckin?.()
      } else {
        toast.error(body?.message || '签到失败，请稍后重试')
      }
    } catch (err) {
      const msg = (
        err as { response?: { data?: { message?: string } } }
      )?.response?.data?.message
      toast.error(msg || '签到失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  const schedule = data?.schedule ?? []
  const currentStreak = data?.currentStreak ?? 0
  const checkedToday = Boolean(data?.checkedInToday)
  const capReached = Boolean(data?.monthlyCapReached)

  return (
    <Card
      data-card-hover='false'
      data-tiered-checkin='true'
      className='gap-0 overflow-hidden py-0'
    >
      {/* 顶部标题与立即签到按钮 */}
      <div className='flex items-start justify-between gap-3 border-b p-4 sm:p-5'>
        <div className='min-w-0'>
          <div className='flex flex-wrap items-center gap-2'>
            <CalendarCheck className='size-4 shrink-0 text-amber-600' />
            <h3 className='text-base font-black tracking-tight'>每日签到</h3>
            {data ? (
              <span className='bg-muted rounded-md px-2 py-0.5 font-mono text-[10px] font-bold'>
                {data.isPaidTier
                  ? `连签 ${currentStreak}/7 天`
                  : `本月 ${data.todayMonthPoints}/${data.monthlyCap} 分`}
              </span>
            ) : null}
          </div>
          <p className='text-muted-foreground mt-1 text-xs'>
            {checkedToday
              ? `今日已签到，已领 +${data?.todayPoints ?? 0} 积分`
              : capReached
                ? `普通会员本月免费签到已达 ${data?.monthlyCap} 积分上限`
                : data?.isPaidTier
                  ? `今日签到可领 +${data.nextDayReward} 积分 · 满 7 天开 +${data.day7ChestPoints} 分宝箱`
                  : `每日签到领 +${data?.nextDayReward ?? 10} 积分 · 升级白银解锁周满 200 分宝箱`}
          </p>
        </div>

        <Button
          size='sm'
          disabled={isLoading || submitting || checkedToday || capReached}
          onClick={() => void handleCheckin()}
          className='h-9 shrink-0 gap-1.5 px-3.5 text-xs'
        >
          {submitting ? (
            <Loader2 className='size-3.5 animate-spin' />
          ) : checkedToday ? (
            <Check className='size-3.5' />
          ) : (
            <Sparkles className='size-3.5' />
          )}
          {checkedToday
            ? '今日已签'
            : capReached
              ? '本月已满'
              : `立即签到 +${data?.nextDayReward ?? 10}`}
        </Button>
      </div>

      <CardContent className='space-y-4 p-4 sm:p-5'>
        {/* 7 天连签梯度条（付费解锁宝箱 / 普通提示升白银） */}
        {data?.isPaidTier ? (
          <div className='grid grid-cols-7 gap-1'>
            {schedule.map((slot) => {
              const done = slot.day <= currentStreak
              const isNext = !checkedToday && slot.day === data.nextStreakDay
              return (
                <div
                  key={slot.day}
                  className={cn(
                    'flex flex-col items-center justify-center rounded-lg border py-1.5 text-center transition-colors',
                    done
                      ? 'border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : isNext
                        ? 'border-neutral-900 bg-amber-100 text-neutral-950 dark:border-amber-400 dark:bg-amber-950/45 dark:text-amber-200'
                        : slot.isChest
                          ? 'border-amber-500/40 bg-amber-50/60 text-amber-900 dark:bg-amber-950/25 dark:text-amber-200'
                          : 'bg-muted/35 text-muted-foreground',
                  )}
                >
                  <span className='text-[9px] font-semibold'>
                    {slot.isChest ? '宝箱' : `D${slot.day}`}
                  </span>
                  <span className='mt-0.5 font-mono text-[11px] font-black tabular-nums'>
                    {done ? '✓' : `+${slot.points}`}
                  </span>
                </div>
              )
            })}
          </div>
        ) : (
          <div className='bg-muted/40 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs'>
            <span className='text-muted-foreground inline-flex items-center gap-1.5'>
              <Gift className='size-3.5 shrink-0 text-amber-600' />
              <span>充 ¥6 升白银，解锁 7 天连签 +80 分宝箱</span>
            </span>
            <Link
              to={'/wallet?sku=card_6' as never}
              className='text-foreground shrink-0 font-bold hover:underline'
            >
              去升级 →
            </Link>
          </div>
        )}

        {/* 三项汇总指标 */}
        <div className='grid grid-cols-3 gap-2 text-center'>
          <div className='bg-muted/35 rounded-lg border px-2 py-2'>
            <div className='font-mono text-base font-black tabular-nums'>
              {data?.totalCheckins ?? 0}
            </div>
            <div className='text-muted-foreground text-[10px]'>累计签到</div>
          </div>
          <div className='bg-muted/35 rounded-lg border px-2 py-2'>
            <div className='font-mono text-base font-black tabular-nums'>
              {(data?.monthlyPoints ?? 0).toLocaleString()}
            </div>
            <div className='text-muted-foreground text-[10px]'>本月积分</div>
          </div>
          <div className='bg-muted/35 rounded-lg border px-2 py-2'>
            <div className='font-mono text-base font-black tabular-nums'>
              {(data?.totalPoints ?? 0).toLocaleString()}
            </div>
            <div className='text-muted-foreground text-[10px]'>累计积分</div>
          </div>
        </div>

        {/* 月度日历网格 */}
        <div className='space-y-2'>
          <div className='flex items-center justify-between'>
            <span className='font-mono text-xs font-bold'>{month}</span>
            <div className='flex items-center gap-1'>
              <Button
                variant='ghost'
                size='icon'
                className='size-7'
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
              >
                <ChevronLeft className='size-3.5' />
              </Button>
              <Button
                variant='ghost'
                size='icon'
                className='size-7'
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
              >
                <ChevronRight className='size-3.5' />
              </Button>
            </div>
          </div>

          <div className='grid grid-cols-7 gap-1 text-center'>
            {WEEK_DAYS.map((w) => (
              <div
                key={w}
                className='text-muted-foreground py-0.5 text-[10px] font-medium'
              >
                {w}
              </div>
            ))}
            {calendarCells.map((cell, idx) => {
              if (!cell) return <div key={`e-${idx}`} className='h-8' />
              const rec = recordMap.get(cell.dateStr)
              const isToday = cell.dateStr === data?.today
              return (
                <div
                  key={cell.dateStr}
                  title={rec ? `已签 +${rec.points} 积分` : cell.dateStr}
                  className={cn(
                    'relative flex h-8 flex-col items-center justify-center rounded-md font-mono text-xs tabular-nums',
                    isToday
                      ? 'bg-neutral-900 font-bold text-amber-300 dark:bg-amber-300 dark:text-neutral-950'
                      : rec
                        ? 'bg-emerald-50 font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'text-muted-foreground',
                  )}
                >
                  <span>{cell.day}</span>
                  {rec ? (
                    <span
                      className={cn(
                        'absolute bottom-0.5 size-1 rounded-full',
                        isToday ? 'bg-amber-300 dark:bg-neutral-950' : 'bg-emerald-600',
                      )}
                    />
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
