import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { wechatLoginByCode } from '@/features/auth/api'
import { OAuthProviders as UpstreamOAuthProviders } from '@/features/auth/components/oauth-providers'
import { useAuthRedirect } from '@/features/auth/hooks/use-auth-redirect'
import type { SystemStatus } from '@/features/auth/types'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'

import { WeChatAutoLoginDialog } from '../components/wechat-auto-login-dialog'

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
 */
export function OAuthProviders(props: OAuthProvidersProps) {
  const { t } = useTranslation()
  const { handleLoginResult } = useAuthRedirect()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [completing, setCompleting] = useState(false)

  const { status, onWeChatLogin, redirectTo } = props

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

  return (
    <>
      <UpstreamOAuthProviders
        {...props}
        isWeChatLoading={props.isWeChatLoading || completing}
        onWeChatLogin={
          shouldUseAutoWeChat ? () => setDialogOpen(true) : onWeChatLogin
        }
      />

      {shouldUseAutoWeChat && (
        <WeChatAutoLoginDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          qrCodeUrl={wechatQrCodeUrl}
          purpose="login"
          onApproved={handleApproved}
        />
      )}
    </>
  )
}
