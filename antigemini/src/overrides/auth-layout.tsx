import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'

import { saveAffiliateCode } from '@/features/auth/lib/storage'
import { useStatus } from '@/hooks/use-status'

import { getAlternateNodeInfo } from '../memphis/assets'
import { BrandLogo } from '../memphis/BrandLogo'
import { Cat } from '../memphis/Cat'
import { BurstLayer, ConfettiField } from '../memphis/Confetti'
import { burst } from '../memphis/rig'
import '../memphis/memphis.css'

type AuthLayoutProps = {
  children: React.ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const [still, setStill] = useState(false)
  const { status } = useStatus()
  const altNode = getAlternateNodeInfo()
  const wechatLoginEnabled = Boolean(status?.wechat_login)
  const emailVerificationEnabled = Boolean(status?.email_verification)
  const passwordRegisterEnabled =
    (status?.password_register_enabled ??
      status?.data?.password_register_enabled ??
      true) !== false

  useEffect(() => {
    setStill(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    )
    const aff = new URLSearchParams(window.location.search).get('aff')?.trim()
    if (aff) {
      saveAffiliateCode(aff)
    }
  }, [])

  const onBackdropClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('input, button, a, label, form')) return
    if (e.clientX || e.clientY) burst(e.clientX, e.clientY, {})
  }

  const authCapabilities =
    (!passwordRegisterEnabled || emailVerificationEnabled) && wechatLoginEnabled
      ? []
      : [
          '支持账号密码登录',
          wechatLoginEnabled ? '可选微信扫码登录 / 一键注册（一微信号一号防刷分）' : null,
        ].filter(Boolean)

  return (
    <div
      className={`ag-auth-shell ${still ? 'mp-still' : ''}`}
      onClick={onBackdropClick}
    >
      <ConfettiField still={still} />
      <BurstLayer still={still} />

      <header className="ag-auth-nav">
        <div className="ag-auth-nav-in">
          <Link to="/" aria-label="反基米首页" className="ag-auth-brand">
            <BrandLogo tone="light" className="ag-logo-light h-9 w-auto" />
            <BrandLogo tone="dark" className="ag-logo-dark h-9 w-auto" />
          </Link>
          <Link to="/" className="mp-btn mp-sm mp-white">
            <ArrowLeft size={16} strokeWidth={2.8} />
            回首页
          </Link>
        </div>
      </header>

      <main className="ag-auth-main">
        <div className="ag-auth-wrap">
          <svg
            viewBox="20 40 500 410"
            className="ag-auth-cat"
            aria-hidden="true"
          >
            <Cat still={still} cycle paws />
          </svg>
          <div className="ag-auth-card">{children}</div>
          {authCapabilities.length > 0 && (
            <p className="text-muted-foreground mt-4 text-center text-xs font-medium tracking-wide">
              {authCapabilities.join(' · ')}
            </p>
          )}
          <div
            className={`text-muted-foreground ${authCapabilities.length > 0 ? 'mt-2' : 'mt-4'} space-y-1 text-center text-xs font-medium tracking-wide`}
          >
            <p>
              {emailVerificationEnabled
                ? '微信注册即送 300 积分 · 邮箱注册不含赠分 · 官方 API 1:1 透明扣费'
                : '新用户注册即送 300 积分 · 老号越用越省 · 官方 API 1:1 透明扣费'}
            </p>
            {altNode && (
              <p>
                <a
                  href={altNode.href}
                  rel="noopener noreferrer"
                  className="text-foreground underline underline-offset-4"
                >
                  打不开/慢？{altNode.shortLabel}
                </a>
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
