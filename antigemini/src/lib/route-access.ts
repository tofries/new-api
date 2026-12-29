import { ROLE } from '@/lib/roles'

/**
 * Exact whitelist of authenticated console paths that regular (non-admin) users
 * are permitted to visit. Every other route under `/_authenticated` (including
 * `/profile`, `/security`, `/playground`, `/chat/*`, `/dashboard/models`,
 * `/usage-logs/audit`, `/usage-logs/task`, `/usage-logs/drawing`, and all
 * admin routes) is disabled for non-admin accounts and redirected back to
 * `/dashboard/overview`.
 */
const REGULAR_USER_ALLOWED_AUTHENTICATED_PATHS = new Set<string>([
  '/dashboard',
  '/dashboard/overview',
  '/keys',
  '/usage-logs',
  '/usage-logs/common',
  '/wallet',
  '/membership',
  '/invite',
])

const ADMIN_ONLY_PUBLIC_PREFIXES = ['/about', '/rankings'] as const

export function normalizePathname(rawPathname: string): string {
  const withoutHash = rawPathname.split('#')[0] ?? ''
  const withoutQuery = withoutHash.split('?')[0] ?? ''
  const trimmed = withoutQuery.trim()
  if (!trimmed || trimmed === '/') return '/'
  return trimmed.replace(/\/+$/, '') || '/'
}

export function isAdminRole(role?: number | null): boolean {
  return (role ?? ROLE.GUEST) >= ROLE.ADMIN
}

export function isRegularUserAllowedAuthenticatedPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname)
  return REGULAR_USER_ALLOWED_AUTHENTICATED_PATHS.has(normalized)
}

export function isAdminOnlyPublicPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname)
  return ADMIN_ONLY_PUBLIC_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  )
}

/**
 * Returns the redirect target if the user should be blocked from `pathname`,
 * or `null` if access is allowed.
 */
export function getRestrictedAuthenticatedRedirect(
  pathname: string,
  role?: number | null,
): '/dashboard/overview' | null {
  if (isAdminRole(role)) return null
  if (isRegularUserAllowedAuthenticatedPath(pathname)) return null
  return '/dashboard/overview'
}

export function getRestrictedPublicRedirect(
  pathname: string,
  role?: number | null,
  isAuthenticated = false,
): '/dashboard/overview' | '/' | null {
  if (isAdminRole(role)) return null
  if (!isAdminOnlyPublicPath(pathname)) return null
  return isAuthenticated ? '/dashboard/overview' : '/'
}
