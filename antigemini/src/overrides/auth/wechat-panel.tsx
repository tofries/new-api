import { useEffect, useState } from 'react'

import {
  formatCountdown,
  useWeChatSession,
} from '../../components/use-wechat-session'

type WeChatPanelProps = {
  qrCode: string
  onApproved: (handoffCode: string) => Promise<{ error?: string } | void>
  onBack: () => void
  /** Tells the stage what its guide should show. */
  onProgress: (code: string, confirmed: boolean) => void
}

/**
 * Scan, send 5 digits, in. Phones get the digits to copy instead of the QR code,
 * since nobody can scan their own screen (auth.css picks between the two).
 */
export function WeChatPanel({ qrCode, onApproved, onBack, onProgress }: WeChatPanelProps) {
  const { phase, code, secondsLeft, errorMessage, refresh } = useWeChatSession({
    open: true,
    purpose: 'login',
    onApproved,
  })
  const [copiedCode, setCopiedCode] = useState('')
  const [showPhoneQr, setShowPhoneQr] = useState(false)
  const copied = Boolean(code) && copiedCode === code
  const confirmed = phase === 'completing'
  const stale = phase === 'expired' || phase === 'error'

  useEffect(() => onProgress(code, confirmed), [code, confirmed, onProgress])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
    } catch {
      // The digits stay on the page to be typed by hand.
    }
  }

  return (
    <>
      {!confirmed && (
        <button type='button' className='ag-link ag-auth-back' onClick={onBack}>
          返回
        </button>
      )}
      <h2>
        <span className='ag-on-desktop'>微信扫一扫</span>
        <span className='ag-on-phone'>去微信发数字</span>
      </h2>
      <p className='ag-on-desktop'>关注后发送这 5 位数字；关注过的直接发</p>
      <p className='ag-on-phone'>发给「反基米」服务号就能进来</p>

      {qrCode ? (
        <img src={qrCode} alt='反基米微信服务号二维码' className='ag-auth-qr ag-on-desktop' />
      ) : (
        <p className='ag-auth-error ag-on-desktop'>
          二维码暂时没有配置，请在微信里搜索「反基米」服务号
        </p>
      )}

      <div
        className='ag-auth-digits'
        data-stale={stale || undefined}
        role='img'
        aria-label={code ? `5 位登录数字 ${code}` : '正在生成 5 位登录数字'}
      >
        {(code || '·····').split('').map((digit, i) => (
          <span key={`${code}${i}`} style={{ animationDelay: `${i * 80}ms` }}>
            {digit}
          </span>
        ))}
      </div>

      <div className='ag-on-phone'>
        <button type='button' className='ag-btn ag-btn-go' disabled={phase !== 'pending'} onClick={() => void copy()}>
          {copied ? '已复制，去微信粘贴' : '复制这 5 位数字'}
        </button>
        {qrCode && (
          <div className='ag-auth-center'>
            没关注过？
            <button
              type='button'
              className='ag-link'
              onClick={() => setShowPhoneQr((open) => !open)}
            >
              {showPhoneQr ? '收起二维码' : '展开长按识别二维码'}
            </button>
            {showPhoneQr && (
              <div className='ag-auth-qr-phone-wrap'>
                <img
                  src={qrCode}
                  alt='反基米微信服务号二维码'
                  className='ag-auth-qr-phone'
                />
                <span>
                  微信内可直接长按识别，或
                  <a className='ag-link' href={qrCode} target='_blank' rel='noreferrer'>
                    打开原图保存
                  </a>
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className='ag-auth-status' data-phase={phase} role='status'>
        {phase === 'loading' && '正在生成数字…'}
        {phase === 'pending' && '等你发数字，收到就自动进入'}
        {phase === 'completing' && '收到了，正在进入…'}
        {phase === 'expired' && '这组数字过期了'}
        {phase === 'error' && errorMessage}
      </div>
      <p className='ag-auth-center'>
        {phase === 'pending' && <span className='tabular-nums'>{formatCountdown(secondsLeft)} 后过期 </span>}
        {!confirmed && phase !== 'loading' && (
          <button type='button' className='ag-link' onClick={refresh}>
            换一组数字
          </button>
        )}
      </p>
    </>
  )
}
