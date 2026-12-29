import { Loader2 } from 'lucide-react'
import { createContext, useContext, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { IconWeChat } from '@/assets/brand-icons'
import { Button } from '@/components/ui/button'
import { wechatLoginByCode } from '@/features/auth/api'
import { OAuthProviders as UpstreamOAuthProviders } from '@/features/auth/components/oauth-providers'
import { useAuthRedirect } from '@/features/auth/hooks/use-auth-redirect'
import type { SystemStatus } from '@/features/auth/types'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

import { WeChatAutoLoginDialog } from '../components/wechat-auto-login-dialog'

export const SuppressWeChatOAuthContext = createContext(false)

type OAuthProvidersProps = {
  status: SystemStatus | null
  disabled?: boolean
  className?: string
  onWeChatLogin?: () => void
  isWeChatLoading?: boolean
  redirectTo?: string
}

/**
 * AntiGemini override for upstream OAuthProviders:
 * Intercepts WeChat sign-in / sign-up clicks on both /sign-in and /sign-up to
 * launch our Scheme B animated 5-digit auto-login modal, then exchanges the
 * single-use handoff code through New-API's native GET /api/oauth/wechat.
 * When password self-registration is disabled and WeChat is the sole OAuth
 * provider, promotes WeChat sign-in as the primary top action above a clean
 * beta-user password login divider.
 */
export function OAuthProviders(props: OAuthProvidersProps) {
  const { t } = useTranslation()
  const { handleLoginResult } = useAuthRedirect()
  const suppressWeChatOAuth = useContext(SuppressWeChatOAuthContext)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [completing, setCompleting] = useState(false)

  const status = props.status
  const onWeChatLogin = props.onWeChatLogin
  const redirectTo = props.redirectTo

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

  const shouldUseAutoWeChat = Boolean(status?.wechat_login && onWeChatLogin)
  const passwordRegisterEnabled =
    (status?.password_register_enabled ??
      status?.data?.password_register_enabled ??
      true) !== false
  const passwordLoginEnabled =
    (status?.password_login_enabled ??
      status?.data?.password_login_enabled ??
      true) !== false
  const hasOtherOAuthProviders = Boolean(
    status?.github_oauth ||
      status?.discord_oauth ||
      status?.oidc_enabled ||
      status?.linuxdo_oauth ||
      status?.telegram_oauth ||
      (status?.custom_oauth_providers?.length ?? 0) > 0,
  )
  const useWeChatPrimaryLayout =
    shouldUseAutoWeChat && !passwordRegisterEnabled && !hasOtherOAuthProviders

  const handleApproved = async (handoffCode: string) => {
    const loginFailedMessage = t('Login failed')
    setCompleting(true)
    try {
      const res = await wechatLoginByCode(handoffCode)
      if (res?.success) {
        setDialogOpen(false)
        if (await handleLoginResult(res.data, redirectTo)) {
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

  if (suppressWeChatOAuth) {
    return null
  }

  return (
    <>
      {useWeChatPrimaryLayout ? (
        <div className={cn('space-y-4', props.className)}>
          <Button
            type='button'
            disabled={props.disabled || props.isWeChatLoading || completing}
            onClick={() => setDialogOpen(true)}
            className='h-11 w-full justify-center gap-2 rounded-lg text-sm font-semibold'
          >
            {props.isWeChatLoading || completing ? (
              <Loader2 className='h-4 w-4 animate-spin' />
            ) : (
              <IconWeChat className='h-4 w-4' />
            )}
            微信一键登录
          </Button>

          {passwordLoginEnabled && (
            <div className='relative'>
              <div className='absolute inset-0 flex items-center'>
                <span className='w-full border-t' />
              </div>
              <div className='relative flex justify-center text-xs'>
                <span className='bg-card text-muted-foreground px-2'>
                  或内测用户账号密码登录
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <UpstreamOAuthProviders
          {...props}
          isWeChatLoading={props.isWeChatLoading || completing}
          onWeChatLogin={
            shouldUseAutoWeChat ? () => setDialogOpen(true) : onWeChatLogin
          }
        />
      )}

      {shouldUseAutoWeChat && (
        <WeChatAutoLoginDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          qrCodeUrl={wechatQrCodeUrl}
          purpose='login'
          onApproved={handleApproved}
        />
      )}
    </>
  )
}
