import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Copy,
  Download,
  LayoutDashboard,
  LogOut,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react'
import { toast } from 'sonner'

import { logout as logoutApi } from '@/features/auth/api'
import {
  getCheckinStatus,
  getUserProfile,
  performCheckin,
} from '@/features/profile/api'
import { getAffiliateCode, isApiSuccess, redeemTopupCode } from '@/features/wallet/api'
import { useStatus } from '@/hooks/use-status'
import { api } from '@/lib/api'
import { clearAuthenticatedClientState } from '@/lib/auth-session'
import { useAuthStore } from '@/stores/auth-store'

import {
  buildAcceleratedDownloadUrl,
  DEFAULT_RELEASE,
  fetchLatestRelease,
  getAlternateNodeInfo,
  quotaToPoints,
  setStartedInstaller,
  triggerFileDownload,
  type LatestReleaseInfo,
} from '../../memphis/assets'
import {
  notifyWelcomeBonusOnce,
  POINTS_PER_USD,
  redeemGrowthCode,
} from '../../memphis/membership'
import { BlockTower } from '../../memphis/BlockTower'
import { BrandLogo } from '../../memphis/BrandLogo'
import { Cat } from '../../memphis/Cat'
import { BurstLayer, ConfettiField } from '../../memphis/Confetti'
import { DownloadSlab } from '../../memphis/DownloadSlab'
import { Headline } from '../../memphis/Headline'
import {
  getInstaller,
  INSTALLER_LABEL,
  useInstaller,
  type InstallerKey,
} from '../../memphis/installer'
import { burst, clamp, pointer, useTick } from '../../memphis/rig'
import { StepsTheater } from '../../memphis/StepsTheater'
import '../../memphis/memphis.css'

const DAY_SHAPES = ['circle', 'square', 'tri', 'half', 'circle', 'square', 'tri']
const TICKER = [
  '首周特惠 · 微信注册 7 天免费用 Luna',
  '邀微信好友 +1 天 & 各得 88 积分',
  '不用 API Key',
  '不用配代理',
  '不用改配置',
  '登录就能用',
  '每天签到领积分',
]

type DayState = 'done' | 'today' | 'todo'

function formatYearMonth(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function formatLocalYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function computeStreak(dates: Set<string>, checkedInToday: boolean): number {
  const cursor = new Date()
  if (!checkedInToday) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (dates.has(formatLocalYmd(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function scrollToSection(id: string) {
  document
    .querySelector(`#${id}`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function Home() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { status } = useStatus()
  const user = useAuthStore((s) => s.auth.user)
  const setUser = useAuthStore((s) => s.auth.setUser)
  const bootstrapState = useAuthStore((s) => s.auth.bootstrapState)

  const [still, setStill] = useState(false)
  const [release, setRelease] = useState<LatestReleaseInfo>(DEFAULT_RELEASE)
  const [affCode, setAffCode] = useState('')
  const [checkedInToday, setCheckedInToday] = useState(false)
  const [streakDays, setStreakDays] = useState(0)
  const [nextDayReward, setNextDayReward] = useState<number | null>(null)
  const [monthlyCapReached, setMonthlyCapReached] = useState(false)
  const [busyCheckin, setBusyCheckin] = useState(false)
  const [redeemCode, setRedeemCode] = useState('')
  const [redeemError, setRedeemError] = useState('')
  const [busyRedeem, setBusyRedeem] = useState(false)

  const { device, key } = useInstaller()
  const altNode = getAlternateNodeInfo()
  const root = useRef<HTMLDivElement>(null)
  const redeemInputRef = useRef<HTMLInputElement>(null)
  const light = useRef({ x: 0, y: 0 })

  const quotaPerUnit = Number(status?.quota_per_unit || 500000)
  const checkinEnabled = status?.checkin_enabled !== false
  const registerEnabled = status?.register_enabled !== false
  const points = user ? quotaToPoints(Number(user.quota || 0), quotaPerUnit) : 0

  useEffect(() => {
    setStill(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    )
    let active = true
    void fetchLatestRelease()
      .then((rel) => {
        if (active) setRelease(rel)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const userId = user?.id ?? null
  const userAffCode = (user?.aff_code || '').trim()

  const loadUserExtras = useCallback(async () => {
    if (!userId) {
      setAffCode('')
      setCheckedInToday(false)
      setStreakDays(0)
      setNextDayReward(null)
      setMonthlyCapReached(false)
      return
    }
    if (userAffCode) {
      setAffCode(userAffCode)
    } else {
      getAffiliateCode()
        .then((res) => {
          if (res?.success && typeof res.data === 'string') {
            setAffCode(res.data.trim())
          }
        })
        .catch(() => {})
    }

    const cachedCheckin = queryClient.getQueryData<{
      checkedInToday?: boolean
      currentStreak?: number
      nextDayReward?: number
      monthlyCapReached?: boolean
    }>(['ag-checkin-status', userId, formatYearMonth(new Date())])
    if (cachedCheckin) {
      setCheckedInToday(Boolean(cachedCheckin.checkedInToday))
      setStreakDays(Number(cachedCheckin.currentStreak || 0))
      setNextDayReward(
        typeof cachedCheckin.nextDayReward === 'number'
          ? cachedCheckin.nextDayReward
          : null,
      )
      setMonthlyCapReached(Boolean(cachedCheckin.monthlyCapReached))
    }

    try {
      const agRes = await api.get('/api/ag/checkin/status', {
        skipErrorHandler: true,
      })
      const body = agRes?.data as
        | {
            success?: boolean
            data?: {
              checkedInToday?: boolean
              currentStreak?: number
              nextDayReward?: number
              monthlyCapReached?: boolean
              welcomeBonusAwarded?: number
            }
          }
        | undefined
      if (body?.success && body.data) {
        setCheckedInToday(Boolean(body.data.checkedInToday))
        setStreakDays(Number(body.data.currentStreak || 0))
        setNextDayReward(
          typeof body.data.nextDayReward === 'number'
            ? body.data.nextDayReward
            : null,
        )
        setMonthlyCapReached(Boolean(body.data.monthlyCapReached))
        queryClient.setQueryData(
          ['ag-checkin-status', userId, formatYearMonth(new Date())],
          body.data,
        )
        const awarded = Number(body.data.welcomeBonusAwarded || 0)
        if (awarded > 0) {
          void getUserProfile()
            .then((profileRes) => {
              if (profileRes?.success && profileRes.data) {
                const current = useAuthStore.getState().auth.user
                setUser({ ...(current ?? profileRes.data), ...profileRes.data })
              }
            })
            .catch(() => {})
          notifyWelcomeBonusOnce(userId, awarded)
        }
        return
      }
    } catch {
      // fallback to native New-API check-in if sidecar is unavailable
    }

    const now = new Date()
    const monthStr = formatYearMonth(now)
    getCheckinStatus(monthStr)
      .then(async (res) => {
        const stats = res?.data?.stats
        if (!res?.success || !stats) return
        const todayDone = Boolean(stats.checked_in_today)
        const dates = new Set<string>()
        for (const r of stats.records || []) {
          if (r?.checkin_date) dates.add(r.checkin_date)
        }
        if (now.getDate() <= 7 && dates.has(`${monthStr}-01`)) {
          const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
          const prevRes = await getCheckinStatus(formatYearMonth(prevDate)).catch(
            () => null,
          )
          for (const r of prevRes?.data?.stats?.records || []) {
            if (r?.checkin_date) dates.add(r.checkin_date)
          }
        }
        setCheckedInToday(todayDone)
        setStreakDays(computeStreak(dates, todayDone))
        setNextDayReward(null)
        setMonthlyCapReached(false)
      })
      .catch(() => {})
  }, [queryClient, setUser, userAffCode, userId])

  useEffect(() => {
    void loadUserExtras()
  }, [loadUserExtras])

  const refreshProfile = useCallback(async () => {
    try {
      const res = await getUserProfile()
      if (res?.success && res.data) {
        setUser({ ...(user ?? res.data), ...res.data })
      }
    } catch {
      // ignore transient error
    }
  }, [setUser, user])

  // 鼠标是光源：全页硬投影朝反方向偏
  useTick(
    root,
    (_, k) => {
      const l = light.current
      const tx = pointer.active ? clamp(1 - (pointer.x / innerWidth) * 2) * 6 : 0
      const ty = pointer.active ? clamp(1 - (pointer.y / innerHeight) * 2) * 4 : 0
      if (Math.abs(tx - l.x) + Math.abs(ty - l.y) < 0.15) return
      l.x += (tx - l.x) * 0.12 * k
      l.y += (ty - l.y) * 0.12 * k
      root.current?.style.setProperty('--lx', `${l.x.toFixed(1)}px`)
      root.current?.style.setProperty('--ly', `${l.y.toFixed(1)}px`)
    },
    !still,
  )

  // 滚到时落下来
  useEffect(() => {
    if (still || !root.current) return
    const els = root.current.querySelectorAll('[data-drop]')
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in')
            io.unobserve(e.target)
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    )
    els.forEach((el) => {
      el.classList.add('will-drop')
      io.observe(el)
    })
    return () => {
      io.disconnect()
      els.forEach((el) => el.classList.remove('will-drop', 'is-in'))
    }
  }, [still])

  const pop = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('input, label')) return
    if (e.clientX || e.clientY) burst(e.clientX, e.clientY, {})
  }

  const handleInstall = (targetKey: InstallerKey) => {
    const asset = getInstaller(release, targetKey)
    if (!asset) {
      toast.error(`${INSTALLER_LABEL[targetKey].os} 安装包正在更新，请稍后再试`)
      return
    }
    triggerFileDownload(buildAcceleratedDownloadUrl(asset.url), asset.name)
    setStartedInstaller(targetKey)
    void navigate({ to: '/download' as never })
  }

  const handleCopySite = () => {
    const link = window.location.origin
    const done = navigator.clipboard?.writeText(link)
    if (!done) {
      toast.info(`请手动复制：${link}`)
      return
    }
    void done
      .then(() => {
        toast.success('网址已复制，发到电脑上打开')
      })
      .catch(() => {
        toast.info(`请手动复制：${link}`)
      })
  }

  const handleCheckin = async () => {
    if (!user) {
      void navigate({ to: '/sign-in', search: { redirect: '/' } })
      return
    }
    if (!checkinEnabled) {
      toast.info('签到功能暂未开启')
      return
    }
    if (checkedInToday || monthlyCapReached) return
    setBusyCheckin(true)
    try {
      let sidecarHandled = false
      try {
        const agRes = await api.post(
          '/api/ag/checkin',
          {},
          { skipErrorHandler: true },
        )
        const body = agRes?.data as
          | {
              success?: boolean
              message?: string
              data?: {
                pointsAwarded?: number
                awardedPoints?: number
                streakDay?: number
                isChestDay?: boolean
                isChest?: boolean
                status?: {
                  checkedInToday?: boolean
                  currentStreak?: number
                  nextDayReward?: number
                  monthlyCapReached?: boolean
                }
              }
            }
          | undefined
        if (body?.success && body.data) {
          sidecarHandled = true
          const awardedPts = Number(
            body.data.pointsAwarded ?? body.data.awardedPoints ?? 0,
          )
          const isChest = Boolean(body.data.isChestDay ?? body.data.isChest)
          const quotaDelta = Math.round((awardedPts / POINTS_PER_USD) * quotaPerUnit)
          if (quotaDelta > 0) {
            setUser({ ...user, quota: Number(user.quota || 0) + quotaDelta })
          }
          setCheckedInToday(true)
          setStreakDays(
            Number(body.data.status?.currentStreak || body.data.streakDay || 1),
          )
          if (typeof body.data.status?.nextDayReward === 'number') {
            setNextDayReward(body.data.status.nextDayReward)
          }
          setMonthlyCapReached(Boolean(body.data.status?.monthlyCapReached))
          if (body.data.status) {
            queryClient.setQueryData(
              ['ag-checkin-status', user.id, formatYearMonth(new Date())],
              body.data.status,
            )
          }
          toast.success(
            body.message ||
              (isChest
                ? `第 7 天宝箱开启！获得 +${awardedPts} 积分`
                : `签到成功！获得 +${awardedPts} 积分`),
          )
          await Promise.all([
            refreshProfile(),
            queryClient.invalidateQueries({ queryKey: ['ag-checkin-status'] }),
          ])
        } else if (body && body.success === false) {
          sidecarHandled = true
          toast.error(body.message || '签到失败，请稍后再试')
        }
      } catch (err: unknown) {
        const errResp = (
          err as { response?: { status?: number; data?: { message?: string } } }
        )?.response
        if (errResp?.status === 403 || errResp?.status === 409) {
          sidecarHandled = true
          toast.error(errResp.data?.message || '今日已完成签到或已达本月上限')
          void loadUserExtras()
        }
      }

      if (!sidecarHandled) {
        const res = await performCheckin()
        if (res.success) {
          const awarded = Number(res.data?.quota_awarded || 0)
          const gained = awarded > 0 ? quotaToPoints(awarded, quotaPerUnit) : 0
          if (awarded > 0) {
            setUser({ ...user, quota: Number(user.quota || 0) + awarded })
          }
          setCheckedInToday(true)
          setStreakDays((s) => Math.max(1, s + 1))
          toast.success(
            gained > 0 ? `签到成功！获得 +${gained} 积分` : '签到成功！',
          )
          void refreshProfile()
        } else {
          toast.error(res.message || '签到失败，请稍后再试')
        }
      }
    } catch {
      toast.error('签到失败，请稍后再试')
    } finally {
      setBusyCheckin(false)
    }
  }

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = redeemCode.trim()
    if (!trimmed) {
      setRedeemError('请输入兑换码')
      toast.info('请输入兑换码')
      redeemInputRef.current?.focus()
      return
    }
    setRedeemError('')
    if (!user) {
      void navigate({ to: '/sign-in', search: { redirect: '/' } })
      return
    }
    setBusyRedeem(true)
    try {
      const growthRes = await redeemGrowthCode(trimmed)
      if (growthRes.status === 'redeemed') {
        setRedeemCode('')
        toast.success(growthRes.message)
        await Promise.all([
          refreshProfile(),
          queryClient.invalidateQueries({ queryKey: ['ag-membership'] }),
          queryClient.invalidateQueries({ queryKey: ['ag-checkin-status'] }),
        ])
        return
      }
      if (growthRes.status === 'error') {
        toast.error(growthRes.message)
        return
      }
      const res = await redeemTopupCode({ key: trimmed })
      if (isApiSuccess(res)) {
        setRedeemCode('')
        toast.success('兑换成功！积分已实时到账')
        await refreshProfile()
      } else {
        toast.error(res.message || '兑换码无效或已被使用')
      }
    } catch {
      toast.error('兑换码无效或已被使用')
    } finally {
      setBusyRedeem(false)
    }
  }

  const handleCopyInvite = () => {
    if (!user) {
      void navigate({ to: '/sign-in', search: { redirect: '/' } })
      return
    }
    if (!affCode) {
      toast.info('邀请码加载中，请稍后再试')
      return
    }
    const link = `${window.location.origin}/?aff=${affCode}`
    const done = navigator.clipboard?.writeText(link)
    if (!done) {
      toast.info(`请手动复制：${link}`)
      return
    }
    void done
      .then(() => {
        toast.success('已复制专属邀请链接，快发给好友吧')
      })
      .catch(() => {
        toast.info(`请手动复制：${link}`)
      })
  }

  const handleLogout = async () => {
    try {
      await logoutApi()
    } catch {
      // still clear client state
    } finally {
      clearAuthenticatedClientState(queryClient, true)
      toast.success('已退出当前账号')
    }
  }

  const filled = checkedInToday
    ? ((Math.max(1, streakDays) - 1) % 7) + 1
    : streakDays % 7
  const week: DayState[] = Array.from({ length: 7 }, (_, i) => {
    if (i < filled) return 'done'
    if (i === filled && !checkedInToday) return 'today'
    return 'todo'
  })

  const host = typeof window !== 'undefined' ? window.location.host : 'ai.antigemini.com'
  let inviteLink = '登录后生成你的专属链接'
  if (user) {
    inviteLink = affCode ? `${host}/?aff=${affCode}` : '邀请码加载中…'
  }

  let checkinLabel = '登录后签到'
  if (!checkinEnabled) {
    checkinLabel = '签到暂未开启'
  } else if (checkedInToday) {
    checkinLabel = '今天已签到'
  } else if (monthlyCapReached) {
    checkinLabel = '本月签到积分已领满'
  } else if (busyCheckin) {
    checkinLabel = '签到中…'
  } else if (user) {
    checkinLabel = nextDayReward ? `签到领 +${nextDayReward} 积分` : '签到领积分'
  }

  const desktop = device === 'mac' || device === 'windows'

  let navActions = (
    <>
      <Link to="/sign-in" className="mp-text-btn">
        登录
      </Link>
      {registerEnabled && (
        <Link to="/sign-up" className="mp-btn mp-sm mp-pink">
          免费注册
        </Link>
      )}
    </>
  )
  if (user) {
    navActions = (
      <>
        <Link to="/dashboard" className="mp-btn mp-sm mp-pink">
          <LayoutDashboard size={15} strokeWidth={2.6} />
          控制台
        </Link>
        <span className="mp-chip mp-white mp-user-chip" title={user.username}>
          {user.display_name || user.username}
        </span>
        <span className="mp-chip mp-yellow">{points.toLocaleString()} 积分</span>
        <button
          type="button"
          className="mp-btn mp-sm mp-white"
          onClick={() => void handleLogout()}
          aria-label="退出登录"
          title="退出登录"
        >
          <LogOut size={15} />
        </button>
      </>
    )
  } else if (bootstrapState === 'checking') {
    navActions = <span className="mp-chip mp-white">检查登录中…</span>
  }

  return (
    <div ref={root} className={`mp ${still ? 'mp-still' : ''}`} onClick={pop}>
      <ConfettiField still={still} />
      <BurstLayer still={still} />
      <header className="mp-nav">
        <div className="mp-nav-in">
          <Link to="/" aria-label="反基米首页">
            <BrandLogo tone="light" className="h-9 w-auto" />
          </Link>
          <nav className="mp-links" aria-label="页面导航">
            <button type="button" onClick={() => scrollToSection('mp-steps')}>
              三步上手
            </button>
            <button type="button" onClick={() => scrollToSection('mp-apps')}>
              下载
            </button>
            <button type="button" onClick={() => scrollToSection('mp-points')}>
              签到与积分
            </button>
            <Link to="/pricing" className="mp-nav-link">
              模型价格
            </Link>
            <Link to={'/contact' as never} className="mp-nav-link">
              联系我们
            </Link>
          </nav>
          <div className="mp-row">{navActions}</div>
        </div>
      </header>

      <main>
        <section className="mp-wrap mp-hero">
          <div>
            <div className="mp-offer-badge">
              <span className="mp-chip mp-teal">
                <Sparkles size={14} strokeWidth={2.6} />
                开业首周特惠 · 微信注册 7 天免费用 Luna 体验模型
              </span>
            </div>
            <Headline still={still} />
            <p>
              不用懂 API Key，也不用折腾代理。装好启动器，微信登录即享 7 天免费体验模型，不扣正常积分。
            </p>
            <div className="mp-row mp-cta">
              <button
                type="button"
                className="mp-btn mp-yellow mp-lg"
                onClick={() =>
                  desktop ? handleInstall(key) : scrollToSection('mp-apps')
                }
              >
                <Download size={22} strokeWidth={2.8} className="mp-dl-icon" />
                {desktop ? `下载 ${INSTALLER_LABEL[key].os} 版` : '下载启动器'}
              </button>
              {user ? (
                <Link to="/dashboard" className="mp-btn mp-pink mp-lg">
                  <LayoutDashboard size={20} strokeWidth={2.6} />
                  进入控制台
                </Link>
              ) : (
                <Link to="/sign-in" className="mp-btn mp-pink mp-lg">
                  <Sparkles size={20} strokeWidth={2.6} />
                  微信注册领 7 天免费
                </Link>
              )}
            </div>
          </div>
          <BlockTower still={still} />
        </section>

        <div className="mp-ticker" aria-hidden="true">
          <div>
            {[0, 1, 2, 3].map((n) => (
              <span key={n}>
                {TICKER.map((w, i) => (
                  <span key={w}>
                    {w}
                    <i className={`mp-shape mp-shape-${DAY_SHAPES[i]}`} />
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>

        <section id="mp-steps" className="mp-band">
          <div className="mp-wrap">
            <h2>三步，从下载到开写</h2>
            <StepsTheater still={still} />
          </div>
        </section>

        <section id="mp-apps" className="mp-wrap mp-sec">
          <div data-drop>
            <DownloadSlab
              still={still}
              release={release}
              device={device}
              installer={key}
              onDownload={handleInstall}
              onCopySite={handleCopySite}
            />
          </div>
        </section>

        <section id="mp-points" className="mp-wrap mp-sec">
          <h2>首周特惠 &amp; 积分福利</h2>
          <div className="mp-card mp-teal mp-pad mp-trial-banner" data-drop>
            <div className="mp-trial-copy">
              <div className="mp-trial-tags">
                <span className="mp-chip mp-yellow">开业首周特惠</span>
                <span className="mp-chip mp-white">独立免费号池 · 0 积分</span>
              </div>
              <h3>新用户微信注册，免费用 7 天 Luna 体验模型</h3>
              <p>
                专属免费模型 <code>gpt-6-luna-free</code> 与 <code>gpt-5.6-luna-free</code>{' '}
                走独立免费体验池，不扣正常积分；正价版 <code>gpt-6-luna</code> 及主力旗舰模型照常走标准付费池，两套完全分开互不打扰。每邀 1 位微信好友注册，额外 +1 天免费，且双方立得 88 积分。
              </p>
            </div>
            <div className="mp-trial-actions">
              <Link
                to={user ? '/dashboard' : '/sign-in'}
                className="mp-btn mp-yellow"
              >
                <Sparkles size={18} strokeWidth={2.6} />
                {user ? '查看我的 7 天免费体验' : '微信注册立领 7 天免费'}
                <ArrowRight size={17} strokeWidth={2.6} />
              </Link>
              <Link
                to={(user ? '/invite' : '/sign-in') as never}
                className="mp-btn mp-white"
              >
                <UserPlus size={18} strokeWidth={2.6} />
                邀微信好友 +1 天 &amp; 各得 88 分
              </Link>
            </div>
          </div>
          <div className="mp-points">
            <div className="mp-card mp-yellow mp-pad" data-drop>
              <h3>连签 7 天，集满一排积木</h3>
              <ol className="mp-days">
                {week.map((state, i) => (
                  <li
                    key={`day-${i + 1}`}
                    data-state={state}
                    aria-label={`第 ${i + 1} 天，${{ done: '已签', today: '今天', todo: '未到' }[state]}`}
                  >
                    <span className={`mp-shape mp-shape-${DAY_SHAPES[i]}`} />
                    <small>{state === 'today' ? '今天' : `第${i + 1}天`}</small>
                  </li>
                ))}
              </ol>
              <button
                type="button"
                className="mp-btn mp-ink-btn"
                disabled={!checkinEnabled || busyCheckin || checkedInToday || monthlyCapReached}
                onClick={() => void handleCheckin()}
              >
                {checkinLabel}
              </button>
            </div>
            <div className="mp-card mp-lilac mp-pad" data-drop>
              <h3>拉微信好友，双方各得 88 积分 + 送 1 天免费</h3>
              <p className="mp-link">{inviteLink}</p>
              <p className="mp-invite-sub">
                双方均为微信注册额外加赠 1 天免费 Luna，启动器余额实时可见 +88 积分，原有首充返利照常叠加。
              </p>
              <div className="mp-row" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="mp-btn mp-yellow"
                  onClick={handleCopyInvite}
                >
                  <Copy size={17} strokeWidth={2.6} />
                  {user ? '复制邀请链接' : '登录拿邀请链接'}
                </button>
                {user ? (
                  <Link to={'/invite' as never} className="mp-btn mp-white mp-sm">
                    邀请详情
                    <ArrowRight size={15} strokeWidth={2.6} />
                  </Link>
                ) : null}
              </div>
            </div>
            <form
              className="mp-card mp-pad"
              onSubmit={(e) => void handleRedeem(e)}
              data-drop
            >
              <h3>
                <label htmlFor="mp-code">有兑换码？</label>
              </h3>
              <div className="mp-redeem">
                <input
                  id="mp-code"
                  ref={redeemInputRef}
                  value={redeemCode}
                  onChange={(e) => {
                    setRedeemCode(e.target.value)
                    if (redeemError) setRedeemError('')
                  }}
                  placeholder="输入兑换码"
                  autoComplete="off"
                  aria-invalid={redeemError ? true : undefined}
                  aria-describedby={redeemError ? 'mp-code-error' : undefined}
                />
                <button
                  type="submit"
                  className="mp-btn mp-pink"
                  disabled={busyRedeem}
                >
                  {busyRedeem ? '兑换中…' : '兑换'}
                </button>
              </div>
              {redeemError ? (
                <p
                  id="mp-code-error"
                  role="alert"
                  className="mt-2 text-xs font-semibold text-[#b91c1c]"
                >
                  {redeemError}
                </p>
              ) : null}
            </form>
          </div>
        </section>
      </main>
      <footer className="mp-foot mp-foot-has-cat">
        <div className="mp-wrap mp-foot-in">
          <span>反基米 AntiGemini</span>
          <Link
            to={'/contact' as never}
            style={{ textDecoration: 'underline', fontWeight: 700 }}
          >
            联系与技术支持
          </Link>
          {altNode && (
            <a
              href={altNode.href}
              rel="noopener noreferrer"
              style={{ textDecoration: 'underline', fontWeight: 700 }}
            >
              打不开/卡顿？{altNode.label}
            </a>
          )}
        </div>
        <svg viewBox="20 40 510 300" className="mp-foot-cat" aria-hidden="true">
          <Cat still={still} cycle paws={false} />
        </svg>
      </footer>
    </div>
  )
}
