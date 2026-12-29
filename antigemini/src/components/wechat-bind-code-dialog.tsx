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
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
import { cn } from '@/lib/utils'

import { formatCountdown, useWeChatSession } from './use-wechat-session'
import { WeChatGuideLoop } from './wechat-guide-loop'

export type WeChatBindCodeDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  qrCodeUrl: string
  /**
   * Called exactly once when the user sends the 5-digit code to WeChat and the
   * backend issues a single-use `handoffCode`.
   * Return `{ error }` if the binding failed so the dialog displays the error cleanly.
   */
  onApproved: (handoffCode: string) => Promise<{ error?: string } | void>
}

export function WeChatBindCodeDialog({
  open,
  onOpenChange,
  qrCodeUrl,
  onApproved,
}: WeChatBindCodeDialogProps) {
  const [still, setStill] = useState(false)
  const [copied, setCopied] = useState(false)
  const { phase, code, secondsLeft, errorMessage, refresh } = useWeChatSession({
    open,
    purpose: 'bind',
    onApproved,
  })

  useEffect(() => {
    setStill(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    )
  }, [])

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

  const isBusy = phase === 'loading' || phase === 'completing'
  const isConfirmed = phase === 'completing'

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
            微信绑定
          </span>
          <span className="text-lg font-black tracking-tight">
            发送 5 位数字完成绑定
          </span>
        </span>
      }
      description="已关注服务号可直接发送下方 5 位数字，未关注请先扫右侧二维码，网页将自动弹出绑定确认。"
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
            purpose="bind"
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
                onClick={refresh}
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
                  等待微信收到 <strong className="font-mono">{code}</strong>，发出后自动继续绑定…
                </span>
              </div>
            )}

            {isConfirmed && (
              <div className="ag-wx-status ag-wx-status-ok">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  微信已确认！正在自动提交绑定…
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
                <span>{errorMessage || '绑定过程出现异常，请点击「换一组」重试。'}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
