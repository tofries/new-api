import type { ComponentProps } from 'react'

import { OAuthProviders as UpstreamOAuthProviders } from '@/features/auth/components/oauth-providers'

/**
 * AntiGemini override for upstream OAuthProviders: leaves WeChat out, which has
 * its own 5-digit flow on the login page.
 */
export function OAuthProviders(props: ComponentProps<typeof UpstreamOAuthProviders>) {
  return (
    <UpstreamOAuthProviders
      {...props}
      status={props.status && { ...props.status, wechat_login: false }}
      onWeChatLogin={undefined}
    />
  )
}
