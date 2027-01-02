import { toast } from 'sonner'

import {
  getAffiliateCode,
  saveAffiliateCode,
} from '@/features/auth/lib/storage'
import type { SystemStatus } from '@/features/auth/types'
import { api, getSelf } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

const quiet = { skipAuthRefresh: true, skipErrorHandler: true } as const

/** Whether an email has an account; null when the answer can't be had. */
export async function isEmailRegistered(email: string): Promise<boolean | null> {
  try {
    const res = await api.post('/api/ag/account/check', { email }, quiet)
    const registered = res.data?.data?.registered
    return typeof registered === 'boolean' ? registered : null
  } catch {
    return null
  }
}

/**
 * Credits the inviter of someone who has just come in through WeChat, whose
 * sign-up can't carry the invite code. The server ignores accounts that aren't new.
 */
export async function bindInviter(): Promise<void> {
  const affCode = getAffiliateCode()
  if (!affCode) return
  try {
    const res = await api.post('/api/ag/invite/bind', { affCode }, quiet)
    const data = res.data?.data as
      | {
          bound?: boolean
          inviteePointsCredited?: number
          dualBonusPoints?: number
        }
      | undefined
    if (data?.bound) {
      saveAffiliateCode('')
      const bonus = Number(data.inviteePointsCredited || data.dualBonusPoints || 0)
      if (bonus > 0) {
        toast.success(`已绑定好友邀请：你与好友各获赠 +${bonus} 积分，已实时到账！`)
        void getSelf()
          .then((selfRes) => {
            if (selfRes?.success && selfRes.data) {
              const store = useAuthStore.getState().auth
              store.setUser({ ...(store.user ?? selfRes.data), ...selfRes.data })
            }
          })
          .catch(() => {})
      }
    }
  } catch {
    // Signing in matters more than the invite.
  }
}

/** New-API wants a username; people who sign up by email never see this one. */
export function deriveUsername(email: string): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
  const local = email
    .split('@')[0]
    .toLowerCase()
    .replaceAll(/[^a-z0-9]/g, '')
    .slice(0, 11)
  const tail = Array.from(
    crypto.getRandomValues(new Uint8Array(4)),
    (n) => chars[n % chars.length],
  ).join('')
  return `m_${local.length >= 2 ? local : 'user'}_${tail}`
}

/** The ways in that the site has switched on. */
export function readSignInWays(status: SystemStatus | null | undefined) {
  const on = (key: string, fallback: boolean) => {
    const value = status?.[key] ?? status?.data?.[key]
    return value == null ? fallback : Boolean(value)
  }
  const open = on('register_enabled', true) && !on('self_use_mode_enabled', false)
  const passwordSignUp = open && on('password_register_enabled', true)
  const verifiesEmail = on('email_verification', false)
  return {
    open,
    wechat: on('wechat_login', false),
    password: on('password_login_enabled', true),
    encryptPassword: on('password_login_encryption_enabled', false),
    emailSignUp: passwordSignUp && verifiesEmail,
    usernameSignUp: passwordSignUp && !verifiesEmail,
    /** Only WeChat sign-ups get the welcome points once emails are verified. */
    giftIsWeChatOnly: verifiesEmail,
    others:
      on('passkey_login', false) ||
      on('github_oauth', false) ||
      on('discord_oauth', false) ||
      on('oidc_enabled', false) ||
      on('linuxdo_oauth', false) ||
      on('telegram_oauth', false) ||
      (status?.custom_oauth_providers?.length ?? 0) > 0,
    consent: on('user_agreement_enabled', false) || on('privacy_policy_enabled', false),
    qrCode: String(
      status?.wechat_qrcode ||
        status?.wechat_qr_code ||
        status?.wechat_qrcode_image_url ||
        status?.wechat_qr_code_image_url ||
        status?.wechat_account_qrcode_image_url ||
        status?.WeChatAccountQRCodeImageURL ||
        status?.data?.wechat_qrcode ||
        status?.data?.WeChatAccountQRCodeImageURL ||
        '',
    ),
  }
}
