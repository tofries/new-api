import { Award, Crown, Gem, Shield, Sparkles, Star } from 'lucide-react'

import { cn } from '@/lib/utils'

import type { MemberTierSpec } from '../memphis/membership'

const TIER_ICONS = {
  neutral: Shield,
  silver: Star,
  gold: Award,
  platinum: Sparkles,
  diamond: Gem,
  blackgold: Crown,
  blackdiamond: Crown,
} as const

interface MemberBadgeProps {
  tier: MemberTierSpec
  showDiscount?: boolean
  size?: 'sm' | 'md'
  className?: string
}

/**
 * Restrained, high-craft membership tier badge.
 * Uses subtle muted palettes for lower tiers and understated obsidian-gold / ink-violet
 * contrast for Black Gold & Black Diamond — never gaudy gradients or loud animations.
 */
export function MemberBadge({
  tier,
  showDiscount = false,
  size = 'sm',
  className,
}: MemberBadgeProps) {
  const Icon = TIER_ICONS[tier.tone]

  return (
    <span
      data-member-tier={tier.code}
      className={cn(
        'ag-tier-badge inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold tracking-tight whitespace-nowrap',
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs sm:text-sm',
        className,
      )}
    >
      <Icon className={size === 'sm' ? 'size-3.5 shrink-0' : 'size-4 shrink-0'} />
      <span>{tier.name}</span>
      {showDiscount && tier.consumeRatio < 1 ? (
        <span className='opacity-80'>· {tier.consumeDiscountLabel}</span>
      ) : null}
    </span>
  )
}
