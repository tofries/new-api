import type { ToasterProps } from 'sonner'

import { Toaster as UpstreamToaster } from '@/components/ui/sonner'

/**
 * AntiGemini override for upstream Sonner `<Toaster>`:
 * - Enables `expand` by default so Sonner uses `--initial-height: auto` instead
 *   of locking multi-line or updated toasts to a stale pixel height (which causes
 *   long messages to clip or overflow vertically).
 * - Limits simultaneous stacked toasts to 3 so top notifications stay uncluttered.
 */
export function Toaster({
  expand = true,
  visibleToasts = 3,
  ...props
}: ToasterProps) {
  return (
    <UpstreamToaster
      expand={expand}
      visibleToasts={visibleToasts}
      {...props}
    />
  )
}
