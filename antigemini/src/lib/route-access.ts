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

/**
 * Public, auth, and error routes that regular users are always allowed to visit
 * (including when navigating directly out of the authenticated console header).
 */
const REGULAR_USER_ALLOWED_PUBLIC_PATHS = new Set<string>([
  '/',
  '/pricing',
  '/download',
  '/contact',
  '/r',
  '/launcher-auth',
  '/privacy-policy',
  '/user-agreement',
  '/sign-in',
  '/sign-up',
  '/register',
  '/forgot-password',
  '/reset',
  '/user/reset',
  '/otp',
  '/oauth',
  '/401',
  '/403',
  '/404',
  '/500',
  '/503',
  '/setup',
])

const REGULAR_USER_ALLOWED_PUBLIC_PREFIXES = ['/pricing/', '/r/'] as const

const REGULAR_USER_ALLOWED_PUBLIC_PATTERNS = [/^\/oauth\/[^/]+$/] as const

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

export function isRegularUserAllowedPublicOrAuthPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname)
  if (REGULAR_USER_ALLOWED_PUBLIC_PATHS.has(normalized)) return true
  if (
    REGULAR_USER_ALLOWED_PUBLIC_PREFIXES.some((prefix) =>
      normalized.startsWith(prefix),
    )
  ) {
    return true
  }
  return REGULAR_USER_ALLOWED_PUBLIC_PATTERNS.some((re) => re.test(normalized))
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
 * Note: Public/auth paths return `null` so transitioning out of `AuthenticatedLayout`
 * via top-nav links (`/`, `/pricing`, `/download`, `/contact`, etc.) is never yanked back.
 */
export function getRestrictedAuthenticatedRedirect(
  pathname: string,
  role?: number | null,
): '/dashboard/overview' | null {
  if (isAdminRole(role)) return null
  if (isRegularUserAllowedAuthenticatedPath(pathname)) return null
  if (isRegularUserAllowedPublicOrAuthPath(pathname)) return null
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
