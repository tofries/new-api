import type { ComponentProps } from 'react'

import { AffiliateRewardsCard as UpstreamAffiliateRewardsCard } from '@/features/wallet/components/affiliate-rewards-card'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

/**
 * For regular users, invitation / referral has its own dedicated `/invite` sidebar page,
 * so hide the duplicate referral block inside `/wallet` while keeping admin `/wallet` untouched.
 */
export function AffiliateRewardsCard(
  props: ComponentProps<typeof UpstreamAffiliateRewardsCard>,
) {
  const role = useAuthStore((s) => s.auth.user?.role ?? ROLE.GUEST)
  if (role < ROLE.ADMIN) {
    return null
  }
  return <UpstreamAffiliateRewardsCard {...props} />
}
