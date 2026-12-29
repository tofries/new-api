import { Link } from '@tanstack/react-router'
import { Loader2, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { IconWeChat } from '@/assets/brand-icons'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { wechatLoginByCode } from '@/features/auth/api'
import { LegalConsent } from '@/features/auth/components/legal-consent'
import { useAuthRedirect } from '@/features/auth/hooks/use-auth-redirect'
import { saveAffiliateCode } from '@/features/auth/lib/storage'
import { SignUpForm as UpstreamSignUpForm } from '@/features/auth/sign-up/components/sign-up-form'
import { useStatus } from '@/hooks/use-status'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

import { WeChatAutoLoginDialog } from '../components/wechat-auto-login-dialog'

/**
 * AntiGemini override for upstream SignUpForm:
 * Respects server-enforced `password_register_enabled: false` from `/api/status`.
 * When username/password self-registration is disabled, hides the username/password
 * form and guides new users directly into Scheme B WeChat auto-registration while
 * keeping existing users' password login on /sign-in completely intact.
 */
export function SignUpForm(props: React.HTMLAttributes<HTMLFormElement>) {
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
  const registerEnabled = status?.register_enabled !== false
  const hasWeChatLogin = Boolean(status?.wechat_login)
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

  useEffect(() => {
    const aff = new URLSearchParams(window.location.search).get('aff')?.trim()
    if (aff) {
      saveAffiliateCode(aff)
    }
  }, [])

  if (!status && loading) {
    return (
      <div className={cn('flex items-center justify-center py-8', props.className)}>
        <Loader2 className='text-muted-foreground h-5 w-5 animate-spin' />
      </div>
    )
  }

  if (passwordRegisterEnabled) {
    return <UpstreamSignUpForm {...props} />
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
        if (await handleLoginResult(res.data)) {
          toast.success('微信注册登录成功，欢迎加入反基米！')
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
      return { error: '微信自动注册登录失败，请换一组 5 位数字重试。' }
    } finally {
      setCompleting(false)
    }
  }

  if (!registerEnabled) {
    return (
      <div className={cn('grid gap-4', props.className)}>
        <Alert>
          <ShieldCheck className='h-4 w-4' />
          <AlertTitle>新用户注册已暂停</AlertTitle>
          <AlertDescription>
            当前站点已暂停新用户注册，已注册老用户可直接前往登录页登录。
          </AlertDescription>
        </Alert>
        <Link
          to='/sign-in'
          className='hover:text-primary text-center text-sm font-medium underline underline-offset-4'
        >
          返回登录页
        </Link>
      </div>
    )
  }

  if (!hasWeChatLogin) {
    return (
      <div className={cn('grid gap-4', props.className)}>
        <Alert>
          <ShieldCheck className='h-4 w-4' />
          <AlertTitle>已关闭用户名密码注册</AlertTitle>
          <AlertDescription>
            当前仅允许受支持的第三方方式注册；已注册老用户请直接前往登录页登录。
          </AlertDescription>
        </Alert>
        <Link
          to='/sign-in'
          className='hover:text-primary text-center text-sm font-medium underline underline-offset-4'
        >
          前往老用户登录
        </Link>
      </div>
    )
  }

  return (
    <div className={cn('grid gap-4', props.className)}>
      <Alert>
        <ShieldCheck className='h-4 w-4 text-[#22C3B5]' />
        <AlertTitle>新用户请使用微信扫码注册</AlertTitle>
        <AlertDescription>
          当前已关闭用户名密码注册，微信扫码进入服务号发送 5 位数字即可一键注册并自动登录（一微信号对应一个账号）。
        </AlertDescription>
      </Alert>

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
        微信扫码一键注册
      </Button>

      <p className='text-muted-foreground text-center text-xs'>
        已注册老用户仍可正常使用用户名和密码登录，
        <Link
          to='/sign-in'
          className='text-foreground hover:text-primary font-medium underline underline-offset-4'
        >
          立即前往登录
        </Link>
      </p>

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
