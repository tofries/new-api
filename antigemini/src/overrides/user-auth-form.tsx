import { Link } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { IconWeChat } from '@/assets/brand-icons'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { wechatLoginByCode } from '@/features/auth/api'
import { LegalConsent } from '@/features/auth/components/legal-consent'
import { useAuthRedirect } from '@/features/auth/hooks/use-auth-redirect'
import { UserAuthForm as UpstreamUserAuthForm } from '@/features/auth/sign-in/components/user-auth-form'
import type { AuthFormProps } from '@/features/auth/types'
import { useStatus } from '@/hooks/use-status'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

import { WeChatAutoLoginDialog } from '../components/wechat-auto-login-dialog'
import { SuppressWeChatOAuthContext } from './oauth-providers'

const WECHAT_LOGIN_STEPS = [
  '点击下方「微信一键登录」获取 5 位数字',
  '打开「反基米」微信服务号发送该数字',
  '网页自动完成登录，30 天内免重登',
] as const

/**
 * AntiGemini override for upstream UserAuthForm (/sign-in):
 * When username self-registration is disabled and WeChat is the sole OAuth
 * provider, splits /sign-in into two clear tabs:
 *   1. 微信登录 (default): explicit 3-step guide for WeChat-registered users + CTA
 *   2. 内测账号密码登录: genuine upstream UserAuthForm with password login intact
 * Falls back to upstream UserAuthForm verbatim whenever password registration is enabled.
 */
export function UserAuthForm(props: AuthFormProps) {
  const { t } = useTranslation()
  const { status, loading } = useStatus()
  const { handleLoginResult } = useAuthRedirect()
  const [agreedToLegal, setAgreedToLegal] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [completing, setCompleting] = useState(false)

  const passwordRegisterEnabled =
    (status?.password_register_enabled ??
      status?.data?.password_register_enabled ??
      true) !== false
  const emailVerificationEnabled = Boolean(status?.email_verification)
  const passwordLoginEnabled =
    (status?.password_login_enabled ??
      status?.data?.password_login_enabled ??
      true) !== false
  const passkeyLoginEnabled = Boolean(
    status?.passkey_login ?? status?.data?.passkey_login,
  )
  const hasWeChatLogin = Boolean(status?.wechat_login)
  const hasOtherOAuthProviders = Boolean(
    status?.github_oauth ||
      status?.discord_oauth ||
      status?.oidc_enabled ||
      status?.linuxdo_oauth ||
      status?.telegram_oauth ||
      (status?.custom_oauth_providers?.length ?? 0) > 0,
  )
  const hasUserAgreement = Boolean(status?.user_agreement_enabled)
  const hasPrivacyPolicy = Boolean(status?.privacy_policy_enabled)
  const requiresLegalConsent = hasUserAgreement || hasPrivacyPolicy
  const legalConsentErrorMessage = t('Please agree to the legal terms first')

  const wechatQrCodeUrl = useMemo(() => {
    return (
      status?.wechat_qrcode ||
      status?.wechat_qr_code ||
      status?.wechat_qrcode_image_url ||
      status?.wechat_qr_code_image_url ||
      status?.wechat_account_qrcode_image_url ||
      status?.WeChatAccountQRCodeImageURL ||
      status?.data?.wechat_qrcode ||
      status?.data?.WeChatAccountQRCodeImageURL ||
      ''
    )
  }, [status])

  useEffect(() => {
    if (requiresLegalConsent) {
      setAgreedToLegal(false)
    } else {
      setAgreedToLegal(true)
    }
  }, [requiresLegalConsent])

  if (!status && loading) {
    return (
      <div className={cn('flex items-center justify-center py-8', props.className)}>
        <Loader2 className='text-muted-foreground h-5 w-5 animate-spin' />
      </div>
    )
  }

  const useTabbedWeChatGuide =
    (!passwordRegisterEnabled || emailVerificationEnabled) &&
    hasWeChatLogin &&
    !hasOtherOAuthProviders &&
    !passkeyLoginEnabled

  if (!useTabbedWeChatGuide) {
    return <UpstreamUserAuthForm {...props} />
  }

  const handleOpenWeChat = () => {
    if (requiresLegalConsent && !agreedToLegal) {
      toast.error(legalConsentErrorMessage)
      return
    }
    setDialogOpen(true)
  }

  const handleApproved = async (handoffCode: string) => {
    const loginFailedMessage = t('Login failed')
    setCompleting(true)
    try {
      const res = await wechatLoginByCode(handoffCode)
      if (res?.success) {
        setDialogOpen(false)
        if (await handleLoginResult(res.data, props.redirectTo)) {
          toast.success('微信登录成功，欢迎回来！')
        }
        return
      }
      const err = createServerError(res, loginFailedMessage)
      handleServerError(err)
      return { error: res?.message || loginFailedMessage }
    } catch (error: unknown) {
      handleServerError(
        new AuthOperationError(loginFailedMessage, undefined, { cause: error }),
      )
      return { error: '微信自动登录失败，请换一组 5 位数字重试。' }
    } finally {
      setCompleting(false)
    }
  }

  const wechatPanel = (
    <div className='space-y-4'>
      <div className='bg-muted/45 space-y-2.5 rounded-xl border p-3.5'>
        <div className='text-foreground text-xs font-semibold'>
          微信扫码注册过的用户直接点此登录（无需密码）
        </div>
        <ol className='text-muted-foreground space-y-1.5 text-xs leading-relaxed'>
          {WECHAT_LOGIN_STEPS.map((step, index) => (
            <li key={step} className='flex items-start gap-2'>
              <span className='bg-foreground text-background mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold'>
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <LegalConsent
        status={status}
        checked={agreedToLegal}
        onCheckedChange={setAgreedToLegal}
      />

      <Button
        type='button'
        className='h-11 w-full justify-center gap-2 rounded-lg text-sm font-semibold'
        disabled={completing || (requiresLegalConsent && !agreedToLegal)}
        onClick={handleOpenWeChat}
      >
        {completing ? (
          <Loader2 className='h-4 w-4 animate-spin' />
        ) : (
          <IconWeChat className='h-4 w-4' />
        )}
        微信一键登录
      </Button>
    </div>
  )

  return (
    <div className={cn('w-full', props.className)}>
      {passwordLoginEnabled ? (
        <Tabs defaultValue='wechat' className='w-full gap-4'>
          <TabsList className='ag-auth-tabs-list grid w-full grid-cols-2'>
            <TabsTrigger
              value='wechat'
              className='ag-auth-tabs-trigger gap-1.5 font-semibold'
            >
              <IconWeChat className='h-4 w-4' />
              微信登录
            </TabsTrigger>
            <TabsTrigger
              value='password'
              className='ag-auth-tabs-trigger font-semibold'
            >
              {emailVerificationEnabled ? '邮箱 / 密码登录' : '内测账号密码登录'}
            </TabsTrigger>
          </TabsList>

          <TabsContent value='wechat'>{wechatPanel}</TabsContent>

          <TabsContent value='password'>
            <SuppressWeChatOAuthContext.Provider value={true}>
              <UpstreamUserAuthForm {...props} className='' />
            </SuppressWeChatOAuthContext.Provider>
          </TabsContent>
        </Tabs>
      ) : (
        wechatPanel
      )}

      {!passwordLoginEnabled && status?.register_enabled !== false && (
        <p className='text-muted-foreground mt-3 text-center text-xs'>
          首次使用也可直接点上方按钮完成微信注册，或前往{' '}
          <Link
            to='/sign-up'
            className='text-foreground underline underline-offset-4'
          >
            注册页
          </Link>
        </p>
      )}

      <WeChatAutoLoginDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        qrCodeUrl={wechatQrCodeUrl}
        purpose='login'
        onApproved={handleApproved}
      />
    </div>
  )
}
