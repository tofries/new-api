import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useStatus } from '@/hooks/use-status'
import { parseHeaderNavModulesFromStatus } from '@/lib/nav-modules'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

export type TopNavLink = {
  title: string
  href: string
  disabled?: boolean
  requiresAuth?: boolean
  external?: boolean
}

export function useTopNavLinks(): TopNavLink[] {
  const { t } = useTranslation()
  const { status } = useStatus()
  const { auth } = useAuthStore()

  const modules = useMemo(
    () => parseHeaderNavModulesFromStatus(status as Record<string, unknown> | null),
    [status],
  )

  const docsLink = status?.docs_link as string | undefined
  const isAuthed = !!auth?.user
  const isAdmin = (auth?.user?.role ?? ROLE.GUEST) >= ROLE.ADMIN
  const links: TopNavLink[] = []

  if (modules?.home !== false) {
    links.push({ title: t('Home'), href: '/' })
  }

  if (isAdmin && modules?.console !== false) {
    links.push({ title: t('Console'), href: '/dashboard' })
  }

  const pricing = modules?.pricing
  if (pricing && typeof pricing === 'object' && pricing.enabled) {
    const requiresAuth = pricing.requireAuth && !isAuthed
    links.push({ title: t('Model Square'), href: '/pricing', requiresAuth })
  }

  links.push({ title: t('Download Launcher'), href: '/download' })
  links.push({ title: t('Contact Us'), href: '/contact' })

  if (isAdmin) {
    const rankings = modules?.rankings
    if (rankings && typeof rankings === 'object' && rankings.enabled) {
      const requiresAuth = rankings.requireAuth && !isAuthed
      links.push({ title: t('Rankings'), href: '/rankings', requiresAuth })
    }

    if (modules?.docs !== false && docsLink && !docsLink.includes('docs.newapi.pro')) {
      links.push({ title: t('Docs'), href: docsLink, external: true })
    }

    if (modules?.about !== false) {
      links.push({ title: t('About'), href: '/about' })
    }
  }

  return links
}
