import { useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { AuthenticatedLayout as UpstreamAuthenticatedLayout } from '@/components/layout/components/authenticated-layout'
import { useAuthStore } from '@/stores/auth-store'

import { getRestrictedAuthenticatedRedirect } from '../lib/route-access'

type AuthenticatedLayoutProps = {
  children?: React.ReactNode
}

/**
 * Reactive safety-net wrapper around upstream `AuthenticatedLayout`:
 * Works alongside the router `beforeLoad` guard in `main.tsx` so non-admin
 * users can never mount or flash any disabled console route.
 */
export function AuthenticatedLayout(props: AuthenticatedLayoutProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.auth.user)
  const redirectTarget = user
    ? getRestrictedAuthenticatedRedirect(location.pathname, user.role)
    : null

  useEffect(() => {
    if (redirectTarget) {
      void navigate({ to: redirectTarget, replace: true })
    }
  }, [navigate, redirectTarget])

  if (redirectTarget) {
    return null
  }

  return <UpstreamAuthenticatedLayout {...props} />
}
