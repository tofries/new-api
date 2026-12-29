import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
import { cn } from '@/lib/utils'

import { WeChatGuideLoop } from './wechat-guide-loop'

type SessionPhase =
  | 'loading'
  | 'pending'
  | 'approved'
  | 'completing'
  | 'expired'
  | 'error'

type CreateSessionResponse = {
  success?: boolean
  message?: string
  data?: {
    ticket: string
    code: string
    purpose: 'login' | 'bind'
    expiresAt: string
    expiresInSeconds: number
  }
}

type PollSessionResponse = {
  success?: boolean
  message?: string
  data?: {
    status: 'pending' | 'approved' | 'consumed' | 'expired'
    code?: string
    handoffCode?: string
    expiresAt?: string
    remainingSeconds?: number
  }
}

export type WeChatAutoLoginDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  qrCodeUrl: string
  purpose?: 'login' | 'bind'
  /**
   * Called exactly once when the user sends the 5-digit code to WeChat and the
   * backend issues a single-use `handoffCode`.
   * Return `{ error }` if final login/bind failed so the dialog displays the error cleanly.
   */
  onApproved: (handoffCode: string) => Promise<{ error?: string } | void>
}

function formatCountdown(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

export function WeChatAutoLoginDialog({
  open,
  onOpenChange,
  qrCodeUrl,
  purpose = 'login',
  onApproved,
}: WeChatAutoLoginDialogProps) {
  const [still, setStill] = useState(false)
  const [phase, setPhase] = useState<SessionPhase>('loading')
  const [ticket, setTicket] = useState('')
  const [code, setCode] = useState('')
  const [expiresAtMs, setExpiresAtMs] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [errorMessage, setErrorMessage] = useState('')
  const [copied, setCopied] = useState(false)

  const approvedRef = useRef(false)
  const onApprovedRef = useRef(onApproved)
  onApprovedRef.current = onApproved

  useEffect(() => {
    setStill(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    )
  }, [])

  const createSession = useCallback(
    async (signal?: AbortSignal) => {
      approvedRef.current = false
      setPhase('loading')
      setErrorMessage('')
      setTicket('')
      setCode('')
      setCopied(false)

      try {
        const res = await fetch('/api/ag/wechat-login/session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ purpose }),
          signal,
        })
        const json = (await res.json().catch(() => null)) as CreateSessionResponse | null
        if (!res.ok || !json?.success || !json.data?.ticket || !json.data?.code) {
          setPhase('error')
          setErrorMessage(
            json?.message || '无法获取 5 位登录数字，请稍后重试。',
          )
          return
        }
        const expMs = new Date(json.data.expiresAt).getTime()
        setTicket(json.data.ticket)
        setCode(json.data.code)
        setExpiresAtMs(expMs)
        setSecondsLeft(
          Math.max(1, Math.ceil((expMs - Date.now()) / 1000)),
        )
        setPhase('pending')
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return
        setPhase('error')
        setErrorMessage('网络连接异常，请检查网络后重试。')
      }
    },
    [purpose],
  )

  // Start fresh 5-digit session each time the dialog opens
  useEffect(() => {
    if (!open) {
      approvedRef.current = false
      setTicket('')
      setCode('')
      setPhase('loading')
      setErrorMessage('')
      setCopied(false)
      return
    }
    const controller = new AbortController()
    void createSession(controller.signal)
    return () => controller.abort()
  }, [open, createSession])

  // Smooth 1-second local countdown
  useEffect(() => {
    if (!open || phase !== 'pending' || !expiresAtMs) return
    const tick = () => {
      const rem = Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000))
      setSecondsLeft(rem)
      if (rem <= 0) {
        setPhase('expired')
      }
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [open, phase, expiresAtMs])

  // Poll backend every 1.5s while waiting for WeChat confirmation
  useEffect(() => {
    if (!open || phase !== 'pending' || !ticket) return

    let active = true
    const controller = new AbortController()

    const pollOnce = async () => {
      if (!active || approvedRef.current) return
      try {
        const res = await fetch(
          `/api/ag/wechat-login/session?ticket=${encodeURIComponent(ticket)}`,
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
            cache: 'no-store',
            signal: controller.signal,
          },
        )
        const json = (await res.json().catch(() => null)) as PollSessionResponse | null
        if (!active || approvedRef.current) return

        const state = json?.data?.status
        if (state === 'approved' && json?.data?.handoffCode) {
          approvedRef.current = true
          setPhase('completing')
          const outcome = await onApprovedRef.current(json.data.handoffCode)
          if (!active) return
          if (outcome && outcome.error) {
            setPhase('error')
            setErrorMessage(outcome.error)
          }
          return
        }

        if (state === 'expired' || res.status === 404) {
          setPhase('expired')
          setSecondsLeft(0)
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return
        // Transient network hiccup — keep polling until expiry
      }
    }

    const timer = window.setInterval(() => {
      void pollOnce()
    }, 1500)
    void pollOnce()

    return () => {
      active = false
      controller.abort()
      window.clearInterval(timer)
    }
  }, [open, phase, ticket])

  const digits = useMemo(
    () => (code.length === 5 ? code.split('') : ['', '', '', '', '']),
    [code],
  )

  const handleCopy = async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      toast.success(`已复制 5 位数字 ${code}，去微信服务号粘贴发送即可`)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      toast.info(`请在微信服务号发送数字：${code}`)
    }
  }

  const isBind = purpose === 'bind'
  const isBusy = phase === 'loading' || phase === 'completing'
  const isConfirmed = phase === 'approved' || phase === 'completing'

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (phase === 'completing') return
        onOpenChange(nextOpen)
      }}
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span className="ag-wx-badge">
            <Sparkles className="h-3.5 w-3.5" />
            {isBind ? '微信绑定' : '微信一键登录'}
          </span>
          <span className="text-lg font-black tracking-tight">
            {isBind ? '发送 5 位数字完成绑定' : '发送 5 位数字，网页自动登录'}
          </span>
        </span>
      }
      description={
        isBind
          ? '已关注服务号可直接发送下方 5 位数字，未关注请先扫右侧二维码，网页将自动弹出绑定确认。'
          : '新用户扫码关注；已关注用户无需重复扫码，直接在微信服务号发送下方 5 位数字即可秒登（网页 30 天免重登）。'
      }
      contentClassName="ag-wx-dialog sm:max-w-[780px]"
      headerClassName="text-left"
      contentHeight="auto"
      bodyClassName="space-y-4"
      initialFocus={false}
    >
      <div className="ag-wx-grid">
        {/* Left: Memphis animated 3-step guide (inspired by /download) */}
        <div className="ag-wx-guide-col">
          <WeChatGuideLoop
            code={code}
            still={still}
            confirmed={isConfirmed}
            purpose={purpose}
          />
          <p className="text-muted-foreground mt-2.5 flex items-center gap-1.5 text-xs font-medium">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#22C3B5]" />
            一微信号对应一个账号 · 5 位数字单次有效且不重复 · 无需在网页输密码
          </p>
        </div>

        {/* Right: Real QR + Live 5-digit non-repeating code + polling status */}
        <div className="ag-wx-action-card">
          <div className="ag-wx-qr-wrap">
            {qrCodeUrl ? (
              <div className="ag-wx-qr-frame">
                <img
                  src={qrCodeUrl}
                  alt="反基米微信服务号二维码"
                  className="h-40 w-40 object-contain sm:h-44 sm:w-44"
                />
              </div>
            ) : (
              <div className="ag-wx-qr-empty">
                <p className="text-xs font-semibold">暂未配置服务号二维码</p>
                <p className="text-muted-foreground mt-1 text-[11px]">
                  请联系管理员在后台设置微信二维码地址
                </p>
              </div>
            )}
          </div>

          <div className="mt-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span>在服务号发送这 5 位数字</span>
              {phase === 'pending' && (
                <span className="text-muted-foreground inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="h-3 w-3" />
                  {formatCountdown(secondsLeft)}
                </span>
              )}
            </div>

            <div
              className={cn(
                'ag-wx-digits',
                phase === 'expired' && 'opacity-45',
              )}
              aria-label={code ? `5 位登录数字 ${code}` : '正在生成 5 位登录数字'}
            >
              {digits.map((digit, idx) => (
                <span
                  key={idx}
                  className={cn(
                    'ag-wx-digit-tile',
                    !digit && 'animate-pulse',
                  )}
                >
                  {digit || '·'}
                </span>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                className="ag-wx-btn ag-wx-btn-primary"
                disabled={!code || phase !== 'pending'}
                onClick={() => void handleCopy()}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 stroke-[2.8]" />
                    已复制数字
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 stroke-[2.5]" />
                    复制数字
                  </>
                )}
              </button>
              <button
                type="button"
                className="ag-wx-btn ag-wx-btn-ghost"
                disabled={isBusy}
                onClick={() => void createSession()}
              >
                <RefreshCw
                  className={cn('h-3.5 w-3.5 stroke-[2.6]', isBusy && 'animate-spin')}
                />
                {phase === 'expired' ? '重新生成' : '换一组'}
              </button>
            </div>
          </div>

          {/* Live reactive status bar */}
          <div className="mt-3">
            {phase === 'loading' && (
              <div className="ag-wx-status ag-wx-status-wait">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span>正在生成专属 5 位不重复数字…</span>
              </div>
            )}

            {phase === 'pending' && (
              <div className="ag-wx-status ag-wx-status-wait">
                <span className="ag-wx-pulse-dot" aria-hidden="true" />
                <span>
                  等待微信收到 <strong className="font-mono">{code}</strong>，发出后自动{isBind ? '继续绑定' : '登录'}…
                </span>
              </div>
            )}

            {isConfirmed && (
              <div className="ag-wx-status ag-wx-status-ok">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  微信已确认！正在自动{isBind ? '提交绑定…' : '登录控制台…'}
                </span>
              </div>
            )}

            {phase === 'expired' && (
              <div className="ag-wx-status ag-wx-status-warn">
                <span>当前 5 位数字已过期，点「重新生成」获取新数字。</span>
              </div>
            )}

            {phase === 'error' && (
              <div className="ag-wx-status ag-wx-status-err">
                <span>{errorMessage || '登录过程出现异常，请点击「换一组」重试。'}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
