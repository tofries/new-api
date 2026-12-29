import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { SecureVerificationDialog } from '@/features/auth/secure-verification'
import { bindWeChat } from '@/features/profile/api'
import { useAccountSecurity } from '@/features/security/hooks/use-account-security'

import { WeChatAutoLoginDialog } from '../components/wechat-auto-login-dialog'

interface WeChatBindDialogProps {
  open: boolean
  qrCodeUrl: string
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

/**
 * AntiGemini override for upstream WeChatBindDialog:
 * Uses the same Memphis animated 5-digit auto-confirm modal for binding WeChat
 * inside Account Security settings, preserving New-API's step-up verification.
 */
export function WeChatBindDialog(props: WeChatBindDialogProps) {
  const { t } = useTranslation()
  const security = useAccountSecurity()
  const cancel = security.cancel

  useEffect(() => {
    if (!props.open) {
      cancel()
    }
  }, [props.open, cancel])

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      security.cancel()
    }
    props.onOpenChange(open)
  }

  const handleApproved = async (handoffCode: string) => {
    const result = await security.run(async (signal) => {
      const proof = await security.verify(
        {
          scope: 'account.binding.bind',
          context: { provider: 'wechat', code: handoffCode },
        },
        signal,
      )
      return bindWeChat(handoffCode, proof, signal)
    })
    if (!result) {
      return { error: '未完成安全验证或该微信号已绑定其他账号，请重试。' }
    }
    toast.success(t('Binding successful!'))
    handleOpenChange(false)
    props.onSuccess()
  }

  return (
    <>
      <WeChatAutoLoginDialog
        open={props.open && !security.showVerification}
        onOpenChange={handleOpenChange}
        qrCodeUrl={props.qrCodeUrl}
        purpose="bind"
        onApproved={handleApproved}
      />
      {security.showVerification && (
        <SecureVerificationDialog {...security.verificationDialogProps} />
      )}
    </>
  )
}
