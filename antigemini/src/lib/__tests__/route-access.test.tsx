import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { AuthenticatedLayout } from '../../overrides/authenticated-layout'
import { OverviewDashboard } from '../../overrides/overview'
import { ProfileDropdown } from '../../overrides/profile-dropdown'
import {
  getRestrictedAuthenticatedRedirect,
  getRestrictedPublicRedirect,
  isAdminOnlyPublicPath,
  isAdminRole,
  isRegularUserAllowedAuthenticatedPath,
  isRegularUserAllowedPublicOrAuthPath,
  normalizePathname,
} from '../route-access'

const navigateMock = vi.fn()
let currentMockPathname = '/dashboard/overview'

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({
      to,
      children,
      ...rest
    }: {
      to?: string
      children?: ReactNode
      [key: string]: unknown
    }) => (
      <a href={typeof to === 'string' ? to : '#'} {...rest}>
        {children}
      </a>
    ),
    useNavigate: () => navigateMock,
    useLocation: () => ({ pathname: currentMockPathname, href: currentMockPathname }),
  }
})

vi.mock('@/components/layout/components/authenticated-layout', () => ({
  AuthenticatedLayout: ({ children }: { children?: ReactNode }) => (
    <div data-testid='upstream-auth-layout'>{children}</div>
  ),
}))

vi.mock('@/hooks/use-status', () => ({
  useStatus: () => ({
    status: {
      checkin_enabled: false,
      announcements_enabled: false,
      api_info_enabled: false,
      faq_enabled: false,
    },
    loading: false,
    error: null,
  }),
}))

vi.mock('@/features/profile/hooks', () => ({
  useProfile: () => ({
    profile: {
      id: 27,
      username: 'wechat_27',
      display_name: 'WeChat User',
      role: ROLE.COMMON,
      quota: 150000,
      used_quota: 0,
      request_count: 0,
      aff_count: 0,
      aff_quota: 0,
    },
    loading: false,
    refreshProfile: vi.fn(),
  }),
}))

vi.mock('@/features/dashboard/hooks/use-status-data', () => ({
  useAnnouncements: () => ({ items: [] }),
  useApiInfo: () => ({ items: [] }),
  useFAQ: () => ({ items: [] }),
  useDashboardContentVisibility: () => ({
    apiInfo: false,
    announcements: false,
    faq: false,
  }),
}))

vi.mock('@/features/dashboard/components/overview/summary-cards', () => ({
  SummaryCards: () => <div data-testid='summary-cards' />,
}))

vi.mock('@/components/layout', () => ({
  SectionPageLayout: Object.assign(
    ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    {
      Title: ({ children }: { children?: ReactNode }) => <h1>{children}</h1>,
      Content: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    },
  ),
}))

vi.mock('@/components/page-transition', () => ({
  CardStaggerContainer: ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  ),
  CardStaggerItem: ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  ),
}))

vi.mock('../../components/member-badge', () => ({
  MemberBadge: ({ tier }: { tier: { name: string } }) => (
    <span>{tier.name}</span>
  ),
}))

vi.mock('../../memphis/membership', () => ({
  useMemberState: () => ({
    tier: {
      code: 'normal',
      name: '普通会员',
      shortName: '普通',
      memberBonusPct: 0,
      bonusPct: 42,
    },
    nextTier: {
      code: 'silver',
      name: '白银会员',
    },
    pointsToNext: 6,
    memberNo: 'NO.0027',
    welcomeBonusAwarded: 0,
    isPreviewing: false,
  }),
}))

afterEach(() => {
  vi.clearAllMocks()
  currentMockPathname = '/dashboard/overview'
  useAuthStore.getState().auth.reset()
})

describe('route-access policy for regular users vs admins', () => {
  it('normalizes trailing slashes, queries, and hashes', () => {
    expect(normalizePathname('/')).toBe('/')
    expect(normalizePathname('/profile/')).toBe('/profile')
    expect(normalizePathname('/dashboard/overview/?tab=1#top')).toBe(
      '/dashboard/overview',
    )
  })

  it('allows only the 6 visible console pages (and redirect roots) for regular users', () => {
    const allowed = [
      '/dashboard',
      '/dashboard/',
      '/dashboard/overview',
      '/dashboard/overview/',
      '/keys',
      '/keys/',
      '/usage-logs',
      '/usage-logs/common',
      '/wallet',
      '/membership',
      '/invite',
    ]

    for (const path of allowed) {
      expect(isRegularUserAllowedAuthenticatedPath(path)).toBe(true)
      expect(getRestrictedAuthenticatedRedirect(path, ROLE.COMMON)).toBeNull()
    }
  })

  it('blocks all hidden/non-visible console routes for regular users and redirects to /dashboard/overview', () => {
    const blocked = [
      '/profile',
      '/profile/',
      '/security',
      '/security/',
      '/playground',
      '/chat/1',
      '/chat2link',
      '/dashboard/models',
      '/dashboard/flow',
      '/dashboard/users',
      '/usage-logs/audit',
      '/usage-logs/task',
      '/usage-logs/drawing',
      '/channels',
      '/models',
      '/models/metadata',
      '/users',
      '/redemption-codes',
      '/subscriptions',
      '/admin-growth',
      '/system-info',
      '/task-plugins',
      '/request-processing',
      '/system-settings',
      '/system-settings/site',
      '/oauth/plugin/demo/callback',
      '/errors/403',
    ]

    for (const path of blocked) {
      expect(isRegularUserAllowedAuthenticatedPath(path)).toBe(false)
      expect(getRestrictedAuthenticatedRedirect(path, ROLE.COMMON)).toBe(
        '/dashboard/overview',
      )
      expect(getRestrictedAuthenticatedRedirect(path, ROLE.GUEST)).toBe(
        '/dashboard/overview',
      )
      // Admins keep full access to every route
      expect(getRestrictedAuthenticatedRedirect(path, ROLE.ADMIN)).toBeNull()
      expect(
        getRestrictedAuthenticatedRedirect(path, ROLE.SUPER_ADMIN),
      ).toBeNull()
    }
  })

  it('blocks /about and /rankings for guests and regular users while allowing admins', () => {
    expect(isAdminRole(ROLE.COMMON)).toBe(false)
    expect(isAdminRole(ROLE.ADMIN)).toBe(true)
    expect(isAdminRole(ROLE.SUPER_ADMIN)).toBe(true)

    for (const path of ['/about', '/about/', '/rankings', '/rankings/top']) {
      expect(isAdminOnlyPublicPath(path)).toBe(true)
      expect(getRestrictedPublicRedirect(path, ROLE.GUEST, false)).toBe('/')
      expect(getRestrictedPublicRedirect(path, ROLE.COMMON, true)).toBe(
        '/dashboard/overview',
      )
      expect(getRestrictedPublicRedirect(path, ROLE.ADMIN, true)).toBeNull()
      expect(
        getRestrictedPublicRedirect(path, ROLE.SUPER_ADMIN, true),
      ).toBeNull()
    }

    for (const publicPath of [
      '/',
      '/download',
      '/pricing',
      '/pricing/gpt-6-sol',
      '/contact',
      '/r',
      '/launcher-auth',
      '/sign-in',
      '/sign-up',
      '/forgot-password',
    ]) {
      expect(isAdminOnlyPublicPath(publicPath)).toBe(false)
      expect(isRegularUserAllowedPublicOrAuthPath(publicPath)).toBe(true)
      expect(
        getRestrictedPublicRedirect(publicPath, ROLE.COMMON, true),
      ).toBeNull()
      // Transitioning from console to any allowed public/auth page must never be yanked back
      expect(
        getRestrictedAuthenticatedRedirect(publicPath, ROLE.COMMON),
      ).toBeNull()
    }
  })

  it('does not redirect away when AuthenticatedLayout transitions to /, /pricing, /download, or /contact', () => {
    useAuthStore.getState().auth.setUser({
      id: 27,
      username: 'wechat_27',
      display_name: 'WeChat User',
      role: ROLE.COMMON,
    } as never)

    for (const publicPath of ['/', '/pricing', '/download', '/contact']) {
      navigateMock.mockClear()
      currentMockPathname = publicPath
      const { unmount } = render(<AuthenticatedLayout />)
      expect(navigateMock).not.toHaveBeenCalled()
      expect(screen.getByTestId('upstream-auth-layout')).toBeInTheDocument()
      unmount()
    }

    // Still blocks restricted console paths like /profile and /security
    for (const blockedPath of ['/profile', '/security', '/playground']) {
      navigateMock.mockClear()
      currentMockPathname = blockedPath
      const { unmount } = render(<AuthenticatedLayout />)
      expect(navigateMock).toHaveBeenCalledWith({
        to: '/dashboard/overview',
        replace: true,
      })
      expect(screen.queryByTestId('upstream-auth-layout')).toBeNull()
      unmount()
    }
  })
})

describe('Regular user UI removes 账号偏好 & 安全设置 entries', () => {
  it('omits 账号偏好 and 安全设置 buttons from regular user Overview banner while keeping 充能升级', () => {
    useAuthStore.getState().auth.setUser({
      id: 27,
      username: 'wechat_27',
      display_name: 'WeChat User',
      role: ROLE.COMMON,
    } as never)

    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <OverviewDashboard />
      </QueryClientProvider>,
    )

    expect(
      screen.getByRole('button', { name: /充能升级/ }),
    ).toHaveAttribute('href', '/wallet')
    expect(screen.queryByText(/账号偏好/)).toBeNull()
    expect(screen.queryByText(/安全设置/)).toBeNull()
    expect(document.querySelector('a[href="/profile"]')).toBeNull()
    expect(document.querySelector('a[href="/security"]')).toBeNull()
  })

  it('hides Profile and Security & Access in ProfileDropdown for regular users', async () => {
    useAuthStore.getState().auth.setUser({
      id: 27,
      username: 'wechat_27',
      display_name: 'WeChat User',
      role: ROLE.COMMON,
    } as never)

    const user = userEvent.setup()
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <ProfileDropdown />
      </QueryClientProvider>,
    )

    await user.click(screen.getByRole('button'))
    expect(await screen.findByText('概览')).toBeInTheDocument()
    expect(screen.getByText('钱包与充值')).toBeInTheDocument()
    expect(screen.getByText('会员中心')).toBeInTheDocument()
    expect(screen.queryByText(/Profile|个人资料|账号偏好/)).toBeNull()
    expect(screen.queryByText(/Security|安全设置/)).toBeNull()
  })
})
