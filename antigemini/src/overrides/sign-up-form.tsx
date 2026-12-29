import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from '@tanstack/react-router'
import { Gift, Loader2, Mail, Send, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

import { IconWeChat } from '@/assets/brand-icons'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'
import {
  PasswordConfirmationStatus,
  PasswordStrength,
} from '@/components/password-strength'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Turnstile } from '@/components/turnstile'
import {
  register,
  sendEmailVerification,
  wechatLoginByCode,
} from '@/features/auth/api'
import { LegalConsent } from '@/features/auth/components/legal-consent'
import { useAuthRedirect } from '@/features/auth/hooks/use-auth-redirect'
import { useTurnstile } from '@/features/auth/hooks/use-turnstile'
import {
  getAffiliateCode,
  saveAffiliateCode,
} from '@/features/auth/lib/storage'
import { SignUpForm as UpstreamSignUpForm } from '@/features/auth/sign-up/components/sign-up-form'
import { useCountdown } from '@/hooks/use-countdown'
import { useStatus } from '@/hooks/use-status'
import { handleServerError } from '@/lib/handle-server-error'
import { accountPasswordSchema } from '@/lib/password-policy'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

import { WeChatAutoLoginDialog } from '../components/wechat-auto-login-dialog'

const EMAIL_RESEND_COOLDOWN_SEC = 60

const emailSignUpSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, '请输入邮箱地址')
      .max(50, '邮箱地址不能超过 50 个字符')
      .email('请输入有效的邮箱地址'),
    verificationCode: z
      .string()
      .trim()
      .min(4, '请输入邮箱验证码')
      .max(12, '验证码格式不正确'),
    password: accountPasswordSchema,
    confirmPassword: z.string().min(1, '请再次确认密码'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: '两次输入的密码不一致',
    path: ['confirmPassword'],
  })

function randomAlphaNum(len = 4): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
  const buf = new Uint8Array(len)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf)
  } else {
    for (let i = 0; i < len; i++) {
      buf[i] = Math.floor(Math.random() * 256)
    }
  }
  let out = ''
  for (let i = 0; i < len; i++) {
    out += chars[buf[i] % chars.length]
  }
  return out
}

/**
 * Derives a clean internal username (<= 20 chars) from the user's email address
 * so users register purely with Email + Verification Code + Password without
 * having to choose a standalone username.
 */
function deriveInternalUsername(email: string): string {
  const local = String(email || '')
    .trim()
    .toLowerCase()
    .split('@')[0]
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 11)
  const prefix = local.length >= 2 ? local : 'user'
  return `m_${prefix}_${randomAlphaNum(4)}`.slice(0, 20)
}

/**
 * AntiGemini override for upstream SignUpForm (/sign-up):
 * 1. When `password_register_enabled && email_verification`:
 *    Disables standalone username signup UI and shows segmented tabs matching /sign-in:
 *      - 微信注册 (default): grants 300 welcome points via Scheme B 5-digit auto-signup
 *      - 邮箱注册: Email + Verification Code + Password (no username field, no welcome gift)
 * 2. When `!password_register_enabled`:
 *    Shows WeChat-only signup CTA.
 * 3. When `password_register_enabled && !email_verification`:
 *    Falls back to upstream SignUpForm verbatim.
 */
export function SignUpForm(props: React.HTMLAttributes<HTMLFormElement>) {
  const { t } = useTranslation()
  const { status, loading } = useStatus()
  const { handleLoginResult, redirectToLogin } = useAuthRedirect()
  const {
    isTurnstileEnabled,
    turnstileSiteKey,
    turnstileToken,
    setTurnstileToken,
    validateTurnstile,
  } = useTurnstile()
  const {
    secondsLeft,
    isActive: isCooldownActive,
    start: startCountdown,
  } = useCountdown({ initialSeconds: EMAIL_RESEND_COOLDOWN_SEC })

  const [agreedToLegal, setAgreedToLegal] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [isEmailSubmitting, setIsEmailSubmitting] = useState(false)
  const [isSendingCode, setIsSendingCode] = useState(false)
  const [turnstileWidgetKey, setTurnstileWidgetKey] = useState(0)

  const form = useForm<z.infer<typeof emailSignUpSchema>>({
    resolver: zodResolver(emailSignUpSchema),
    defaultValues: {
      email: '',
      verificationCode: '',
      password: '',
      confirmPassword: '',
    },
  })

  const emailValue = useWatch({ control: form.control, name: 'email' })
  const passwordValue = useWatch({ control: form.control, name: 'password' })
  const confirmationValue = useWatch({
    control: form.control,
    name: 'confirmPassword',
  })

  const passwordRegisterEnabled =
    (status?.password_register_enabled ??
      status?.data?.password_register_enabled ??
      true) !== false
  const emailVerificationEnabled = Boolean(status?.email_verification)
  const registerEnabled = status?.register_enabled !== false
  const hasWeChatLogin = Boolean(status?.wechat_login)
  const hasUserAgreement = Boolean(status?.user_agreement_enabled)
  const hasPrivacyPolicy = Boolean(status?.privacy_policy_enabled)
  const requiresLegalConsent = hasUserAgreement || hasPrivacyPolicy
  const turnstileReady = !isTurnstileEnabled || Boolean(turnstileToken)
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
    setAgreedToLegal(!requiresLegalConsent)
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

  // Legacy plain username registration mode (only when email verification is off)
  if (passwordRegisterEnabled && !emailVerificationEnabled) {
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
          toast.success('微信注册登录成功，300 积分欢迎礼已就绪！')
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

  const handleSendVerificationCode = async () => {
    const normalized = String(emailValue || '').trim().toLowerCase()
    const valid = await form.trigger('email')
    if (!valid || !normalized) return
    if (!validateTurnstile()) return

    setIsSendingCode(true)
    try {
      const res = await sendEmailVerification(normalized, turnstileToken)
      if (res?.success) {
        startCountdown()
        toast.success('验证码已发送至邮箱，请查收（如未收到请检查垃圾箱）')
        if (isTurnstileEnabled) {
          setTurnstileToken('')
          setTurnstileWidgetKey((current) => current + 1)
        }
      } else {
        handleServerError(
          createServerError(res, '验证码发送失败，请稍后重试'),
        )
      }
    } catch (error: unknown) {
      handleServerError(
        AuthOperationError.from(error, '验证码发送失败，请稍后重试'),
      )
    } finally {
      setIsSendingCode(false)
    }
  }

  const handleEmailSignUp = async (data: z.infer<typeof emailSignUpSchema>) => {
    if (requiresLegalConsent && !agreedToLegal) {
      toast.error(legalConsentErrorMessage)
      return
    }
    if (!validateTurnstile()) return

    const normalizedEmail = data.email.trim().toLowerCase()
    const code = data.verificationCode.trim()
    const submittedTurnstile = turnstileToken

    setIsEmailSubmitting(true)
    try {
      let lastRes = null
      for (let attempt = 0; attempt < 2; attempt++) {
        const username = deriveInternalUsername(normalizedEmail)
        const res = await register({
          username,
          password: data.password,
          email: normalizedEmail,
          verification_code: code,
          aff_code: getAffiliateCode(),
          turnstile: submittedTurnstile,
        })
        lastRes = res
        if (res?.success) {
          toast.success('邮箱注册成功！请使用邮箱和密码登录')
          redirectToLogin()
          return
        }
        const msg = String(res?.message || '')
        if (!/username already exists/i.test(msg)) {
          break
        }
      }
      handleServerError(
        createServerError(lastRes, '注册失败，请检查验证码或稍后重试'),
      )
    } catch (error: unknown) {
      handleServerError(
        AuthOperationError.from(error, '注册失败，请稍后重试'),
      )
    } finally {
      setIsEmailSubmitting(false)
    }
  }

  if (!registerEnabled) {
    return (
      <div className={cn('grid gap-4', props.className)}>
        <Alert>
          <ShieldCheck className='h-4 w-4' />
          <AlertTitle>新用户注册已暂停</AlertTitle>
          <AlertDescription>
            当前站点已暂停新用户注册，内测用户可直接前往登录页登录。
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

  const emailRegisterEnabled =
    passwordRegisterEnabled && emailVerificationEnabled

  if (!hasWeChatLogin && !emailRegisterEnabled) {
    return (
      <div className={cn('grid gap-4', props.className)}>
        <Alert>
          <ShieldCheck className='h-4 w-4' />
          <AlertTitle>已关闭用户名密码注册</AlertTitle>
          <AlertDescription>
            当前仅允许受支持的第三方方式注册；内测用户请直接前往登录页登录。
          </AlertDescription>
        </Alert>
        <Link
          to='/sign-in'
          className='hover:text-primary text-center text-sm font-medium underline underline-offset-4'
        >
          前往登录
        </Link>
      </div>
    )
  }

  let sendCodeLabel: ReactNode = (
    <>
      <Send className='h-3.5 w-3.5' />
      获取验证码
    </>
  )
  if (isCooldownActive) {
    sendCodeLabel = `${secondsLeft}s 后重发`
  } else if (isSendingCode) {
    sendCodeLabel = <Loader2 className='h-4 w-4 animate-spin' />
  }

  const wechatPanel = (
    <div className='space-y-4'>
      {emailRegisterEnabled && (
        <div className='rounded-xl border-2 border-[#111111] bg-[#FFD23F] px-3.5 py-2.5 text-[#111111] shadow-[3px_3px_0_#111111]'>
          <div className='flex items-start gap-2'>
            <Gift className='mt-0.5 h-4 w-4 shrink-0 stroke-[2.6]' />
            <div className='space-y-0.5 text-xs leading-relaxed'>
              <p className='font-black'>微信扫码注册即送 300 积分体验算力</p>
              <p className='font-semibold opacity-85'>
                扫码发 5 位数字即可注册登录，30 天免重登
              </p>
            </div>
          </div>
        </div>
      )}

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
        {emailRegisterEnabled ? '微信扫码一键注册（送 300 积分）' : '微信扫码一键注册'}
      </Button>

      {!emailRegisterEnabled && (
        <p className='text-muted-foreground text-center text-xs'>
          内测用户请点上方「登录」使用用户名和密码
        </p>
      )}
    </div>
  )

  const emailPanel = (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleEmailSignUp)}
        className='grid gap-3.5'
        {...props}
      >
        <div className='bg-muted/55 text-muted-foreground rounded-xl border px-3 py-2 text-xs leading-relaxed'>
          邮箱注册仅开通账号，<strong className='text-foreground'>不含 300 积分新人礼</strong>
          {hasWeChatLogin ? '；如需体验赠分请切换左侧「微信注册」。' : '。'}
        </div>

        <FormField
          control={form.control}
          name='email'
          render={({ field }) => (
            <FormItem>
              <FormLabel>邮箱地址</FormLabel>
              <FormControl>
                <Input
                  placeholder='name@example.com'
                  type='email'
                  autoComplete='email'
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name='verificationCode'
          render={({ field }) => (
            <FormItem>
              <FormLabel>邮箱验证码</FormLabel>
              <div className='flex items-start gap-2'>
                <FormControl>
                  <Input
                    placeholder='请输入 6 位邮箱验证码'
                    autoComplete='one-time-code'
                    className='flex-1'
                    {...field}
                  />
                </FormControl>
                <Button
                  variant='outline'
                  type='button'
                  className='shrink-0 gap-1.5'
                  disabled={
                    isEmailSubmitting ||
                    isSendingCode ||
                    isCooldownActive ||
                    !emailValue?.trim() ||
                    !turnstileReady
                  }
                  onClick={() => void handleSendVerificationCode()}
                >
                  {sendCodeLabel}
                </Button>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name='password'
          render={({ field }) => (
            <FormItem>
              <FormLabel>设置密码</FormLabel>
              <FormControl describedBy='sign-up-password-strength'>
                <PasswordInput
                  placeholder='请输入 8–128 位密码'
                  autoComplete='new-password'
                  {...field}
                />
              </FormControl>
              <PasswordStrength
                id='sign-up-password-strength'
                value={passwordValue}
              />
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name='confirmPassword'
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>确认密码</FormLabel>
              <FormControl describedBy='sign-up-password-confirmation-status'>
                <PasswordInput
                  placeholder='请再次输入密码'
                  autoComplete='new-password'
                  {...field}
                />
              </FormControl>
              <PasswordConfirmationStatus
                id='sign-up-password-confirmation-status'
                password={passwordValue}
                confirmation={confirmationValue}
                hasFieldError={!!fieldState.error}
              />
              <FormMessage />
            </FormItem>
          )}
        />

        {isTurnstileEnabled && (
          <div className='mt-1'>
            <Turnstile
              key={turnstileWidgetKey}
              siteKey={turnstileSiteKey}
              onVerify={setTurnstileToken}
            />
          </div>
        )}

        <LegalConsent
          status={status}
          checked={agreedToLegal}
          onCheckedChange={setAgreedToLegal}
          className='mt-0.5'
        />

        <Button
          type='submit'
          className='mt-1 h-11 w-full justify-center gap-2 rounded-lg text-sm font-semibold'
          disabled={
            isEmailSubmitting ||
            (requiresLegalConsent && !agreedToLegal) ||
            !turnstileReady
          }
        >
          {isEmailSubmitting ? (
            <Loader2 className='h-4 w-4 animate-spin' />
          ) : null}
          邮箱验证并注册
        </Button>
      </form>
    </Form>
  )

  return (
    <div className={cn('w-full', props.className)}>
      {hasWeChatLogin && emailRegisterEnabled ? (
        <Tabs defaultValue='wechat' className='w-full gap-4'>
          <TabsList className='ag-auth-tabs-list grid w-full grid-cols-2'>
            <TabsTrigger
              value='wechat'
              className='ag-auth-tabs-trigger gap-1.5 font-semibold'
            >
              <IconWeChat className='h-4 w-4 shrink-0' />
              <span className='whitespace-nowrap'>
                微信注册
                <span className='hidden min-[430px]:inline'>（送积分）</span>
                <span className='min-[430px]:hidden'>(送分)</span>
              </span>
            </TabsTrigger>
            <TabsTrigger
              value='email'
              className='ag-auth-tabs-trigger gap-1.5 font-semibold'
            >
              <Mail className='h-4 w-4 shrink-0' />
              <span className='whitespace-nowrap'>邮箱注册</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value='wechat'>{wechatPanel}</TabsContent>
          <TabsContent value='email'>{emailPanel}</TabsContent>
        </Tabs>
      ) : hasWeChatLogin ? (
        wechatPanel
      ) : (
        emailPanel
      )}

      {hasWeChatLogin && (
        <WeChatAutoLoginDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          qrCodeUrl={wechatQrCodeUrl}
          purpose='login'
          onApproved={handleApproved}
        />
      )}
    </div>
  )
}
