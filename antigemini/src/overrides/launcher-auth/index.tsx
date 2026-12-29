import { Link, useNavigate } from '@tanstack/react-router'
import axios from 'axios'
import {
  CheckCircle2,
  Laptop,
  Loader2,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { logout } from '@/features/auth/api'
import { toIntlLocale } from '@/i18n/languages'
import {
  api,
  clearAuthentication,
  getSelf,
  resolveAuthentication,
} from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'
import { useAuthStore, type AuthUser } from '@/stores/auth-store'

import { AuthLayout } from '../auth-layout'
import { formatQuotaWithCurrency } from '../currency'

type PagePhase =
  | 'checking'
  | 'ready'
  | 'approving'
  | 'approved'
  | 'expired'
  | 'invalid'
  | 'error'

type LauncherAuthParams = {
  code: string
  state: string
  port: number | null
  valid: boolean
  returnPath: string
}

const AUTHORIZE_CODE_RE = /^[A-Za-z0-9_-]{24,96}$/
const STATE_RE = /^[A-Za-z0-9_-]{16,128}$/

export function parseLauncherAuthSearch(search: string): LauncherAuthParams {
  const qs = new URLSearchParams(search)
  const code = (qs.get('code') || '').trim()
  const state = (qs.get('state') || '').trim()
  const rawPort = (qs.get('port') || '').trim()

  let port: number | null = null
  if (/^\d{4,5}$/.test(rawPort)) {
    const parsed = Number(rawPort)
    if (Number.isInteger(parsed) && parsed >= 1024 && parsed <= 65535) {
      port = parsed
    }
  }

  const valid = AUTHORIZE_CODE_RE.test(code) && STATE_RE.test(state)
  const cleanQs = new URLSearchParams()
  if (code) cleanQs.set('code', code)
  if (state) cleanQs.set('state', state)
  if (port !== null) cleanQs.set('port', String(port))
  const returnPath = `/launcher-auth?${cleanQs.toString()}`

  return { code, state, port, valid, returnPath }
}

function getSignInRedirectHref(returnPath: string): string {
  return `/sign-in?redirect=${encodeURIComponent(returnPath)}`
}

export function LauncherAuthPageRoute() {
  const navigate = useNavigate()
  const { i18n } = useTranslation()
  const storeUser = useAuthStore((s) => s.auth.user)
  const [phase, setPhase] = useState<PagePhase>('checking')
  const [account, setAccount] = useState<AuthUser | null>(storeUser)
  const [errorMessage, setErrorMessage] = useState('')
  const [switchingAccount, setSwitchingAccount] = useState(false)

  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const params = useMemo(
    () =>
      parseLauncherAuthSearch(
        typeof window !== 'undefined' ? window.location.search : '',
      ),
    [],
  )

  useEffect(() => {
    const prevTitle = document.title
    document.title = '连接启动器 · 反基米 AntiGemini'
    return () => {
      document.title = prevTitle
    }
  }, [])

  useEffect(() => {
    if (!params.valid) {
      setPhase('invalid')
      return
    }

    let active = true
    const controller = new AbortController()

    const init = async () => {
      setPhase('checking')
      setErrorMessage('')

      try {
        const infoRes = await fetch(
          `/api/ag/launcher-auth/info?code=${encodeURIComponent(params.code)}&state=${encodeURIComponent(params.state)}`,
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
            cache: 'no-store',
            signal: controller.signal,
          },
        )
        const infoJson = (await infoRes.json().catch(() => null)) as {
          success?: boolean
          data?: { status?: string }
        } | null

        if (!active) return

        const linkStatus = infoJson?.data?.status
        if (infoRes.status === 404 || linkStatus === 'expired') {
          setPhase('expired')
          return
        }
        if (linkStatus === 'approved' || linkStatus === 'consumed') {
          setPhase('approved')
          return
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return
        if (!active) return
        setPhase('error')
        setErrorMessage('无法连接官网认证服务，请刷新页面重试。')
        return
      }

      const outcome = await resolveAuthentication()
      if (!active) return

      if (outcome.kind === 'anonymous' || outcome.kind === 'out_of_sync') {
        await navigate({
          href: getSignInRedirectHref(params.returnPath),
          replace: true,
        })
        return
      }

      if (outcome.kind === 'transient_error') {
        setPhase('error')
        setErrorMessage('检查登录状态时网络异常，请刷新页面重试。')
        return
      }

      let currentUser: AuthUser = outcome.bundle.user
      try {
        const selfRes = await getSelf()
        if (active && selfRes?.success && selfRes?.data?.id) {
          currentUser = selfRes.data as AuthUser
        }
      } catch {
        // Fallback to the already-verified auth bundle user
      }

      if (!active) return
      setAccount(currentUser)
      setPhase('ready')
    }

    void init()
    return () => {
      active = false
      controller.abort()
    }
  }, [navigate, params])

  const handleConfirmConnect = async () => {
    if (!params.valid || phase === 'approving') return
    setPhase('approving')
    setErrorMessage('')

    try {
      const res = await api.post<{
        success?: boolean
        message?: string
        data?: { approved?: boolean; mode?: string }
      }>(
        '/api/ag/launcher-auth/approve',
        {
          authorizeCode: params.code,
          state: params.state,
        },
        { skipErrorHandler: true },
      )

      if (!res.data?.success || !res.data?.data?.approved) {
        setPhase('ready')
        const msg = res.data?.message || '连接启动器失败，请重试。'
        setErrorMessage(msg)
        toast.error(msg)
        return
      }

      // Best-effort loopback wakeup so the local launcher exchanges immediately and comes to front.
      // Even if the browser blocks localhost, the launcher's 1.5s polling fallback still finishes seamlessly.
      if (params.port !== null) {
        const callbackUrl = `http://127.0.0.1:${params.port}/callback?state=${encodeURIComponent(params.state)}`
        void fetch(callbackUrl, { mode: 'no-cors', cache: 'no-store' }).catch(
          () => {},
        )
      }

      setPhase('approved')
      toast.success('已授权连接反基米启动器')
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status
        const serverMsg =
          typeof error.response?.data?.message === 'string'
            ? error.response.data.message
            : ''
        if (status === 401) {
          await navigate({
            href: getSignInRedirectHref(params.returnPath),
            replace: true,
          })
          return
        }
        if (status === 404 || status === 410) {
          setPhase('expired')
          setErrorMessage(serverMsg || '授权链接已过期，请回到启动器重新点击连接。')
          return
        }
        setPhase('ready')
        const msg = serverMsg || '授权连接失败，请重试。'
        setErrorMessage(msg)
        toast.error(msg)
        return
      }
      setPhase('ready')
      handleServerError(error, '授权连接失败，请重试。')
    }
  }

  const handleSwitchAccount = async () => {
    if (switchingAccount) return
    setSwitchingAccount(true)
    try {
      await logout().catch(() => {})
    } finally {
      clearAuthentication(true)
      setSwitchingAccount(false)
      await navigate({
        href: getSignInRedirectHref(params.returnPath),
        replace: true,
      })
    }
  }

  const activeUser = account || storeUser
  const displayName =
    activeUser?.display_name?.trim() || activeUser?.username || '已登录用户'
  const username = activeUser?.username || ''
  const avatarInitial = displayName.slice(0, 1).toUpperCase()
  const balanceText =
    typeof activeUser?.quota === 'number'
      ? formatQuotaWithCurrency(activeUser.quota, { locale })
      : null

  return (
    <AuthLayout say={['登录一次', '马上开写']}>
      <div className='w-full space-y-6'>
        <div className='space-y-2 text-center sm:text-left'>
          <div className='inline-flex items-center gap-1.5 rounded-full border bg-muted/60 px-3 py-1 text-xs font-semibold'>
            <Laptop className='h-3.5 w-3.5' aria-hidden='true' />
            <span>桌面启动器授权</span>
          </div>
          <h2 className='text-2xl font-semibold tracking-tight'>
            连接反基米启动器
          </h2>
          <p className='text-muted-foreground text-sm'>
            将当前官网登录账号安全同步至本机启动器，自动完成本地网关与 Codex 配置。
          </p>
        </div>

        {phase === 'checking' && (
          <div className='flex flex-col items-center justify-center gap-3 py-8'>
            <Loader2 className='text-primary h-6 w-6 animate-spin' />
            <p className='text-muted-foreground text-sm'>
              正在核对官网登录状态与授权请求…
            </p>
          </div>
        )}

        {(phase === 'ready' || phase === 'approving') && (
          <div className='space-y-4'>
            <div className='bg-muted/40 flex items-center gap-3.5 rounded-xl border p-4'>
              <div className='bg-foreground text-background flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold'>
                {avatarInitial}
              </div>
              <div className='min-w-0 flex-1'>
                <div className='truncate text-base font-semibold'>
                  {displayName}
                </div>
                <div className='text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 text-xs'>
                  {username && <span>@{username}</span>}
                  {balanceText && (
                    <span className='text-foreground font-medium'>
                      剩余 {balanceText}
                    </span>
                  )}
                </div>
              </div>
              <ShieldCheck
                className='h-5 w-5 shrink-0 text-emerald-600'
                aria-hidden='true'
              />
            </div>

            {errorMessage && (
              <Alert variant='destructive'>
                <ShieldAlert className='h-4 w-4' />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}

            <Button
              type='button'
              className='h-11 w-full justify-center gap-2 rounded-lg text-sm font-semibold'
              disabled={phase === 'approving' || switchingAccount}
              onClick={() => void handleConfirmConnect()}
            >
              {phase === 'approving' && (
                <Loader2 className='h-4 w-4 animate-spin' />
              )}
              {phase === 'approving'
                ? '正在连接启动器…'
                : '确认连接并打开启动器'}
            </Button>

            <Button
              type='button'
              variant='outline'
              className='h-10 w-full justify-center gap-2 rounded-lg text-sm'
              disabled={phase === 'approving' || switchingAccount}
              onClick={() => void handleSwitchAccount()}
            >
              {switchingAccount ? (
                <Loader2 className='h-4 w-4 animate-spin' />
              ) : (
                <LogOut className='h-4 w-4' />
              )}
              切换其他账号
            </Button>
          </div>
        )}

        {phase === 'approved' && (
          <div className='space-y-4'>
            <Alert>
              <CheckCircle2 className='h-4 w-4 text-emerald-600' />
              <AlertTitle>已连接反基米启动器</AlertTitle>
              <AlertDescription>
                账号已同步至本机启动器，现在可以回到启动器继续使用，或直接关闭此页面。
              </AlertDescription>
            </Alert>

            <div className='flex flex-col gap-2 sm:flex-row'>
              <Button
                type='button'
                className='h-10 flex-1'
                onClick={() => void navigate({ to: '/dashboard' })}
              >
                进入官网控制台
              </Button>
              <Button
                type='button'
                variant='outline'
                className='h-10 flex-1'
                onClick={() => window.close()}
              >
                关闭此页面
              </Button>
            </div>
          </div>
        )}

        {phase === 'expired' && (
          <div className='space-y-4'>
            <Alert variant='destructive'>
              <ShieldAlert className='h-4 w-4' />
              <AlertTitle>授权链接已过期</AlertTitle>
              <AlertDescription>
                {errorMessage ||
                  '为了保障账号安全，启动器连接链接仅 5 分钟内有效。请回到反基米启动器，再点一次官网登录。'}
              </AlertDescription>
            </Alert>

            <Button
              type='button'
              variant='outline'
              className='h-10 w-full'
              onClick={() => void navigate({ to: '/dashboard' })}
            >
              前往官网控制台
            </Button>
          </div>
        )}

        {(phase === 'invalid' || phase === 'error') && (
          <div className='space-y-4'>
            <Alert variant='destructive'>
              <ShieldAlert className='h-4 w-4' />
              <AlertTitle>
                {phase === 'invalid' ? '授权链接无效' : '连接检查失败'}
              </AlertTitle>
              <AlertDescription>
                {errorMessage ||
                  '请回到反基米启动器，点官网登录重新打开此页面。'}
              </AlertDescription>
            </Alert>

            <div className='flex flex-col gap-2 sm:flex-row'>
              <Link
                to={'/download' as never}
                className='hover:text-primary inline-flex h-10 flex-1 items-center justify-center rounded-lg border px-4 text-sm font-medium'
              >
                下载最新启动器
              </Link>
              <Link
                to='/'
                className='hover:text-primary inline-flex h-10 flex-1 items-center justify-center rounded-lg border px-4 text-sm font-medium'
              >
                返回首页
              </Link>
            </div>
          </div>
        )}
      </div>
    </AuthLayout>
  )
}
