import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { toast } from 'sonner'

import * as copyUtil from '@/lib/copy-to-clipboard'
import * as statusHook from '@/hooks/use-status'
import * as apiModule from '@/lib/api'
import { api } from '@/lib/api'
import { getAffiliateCode } from '@/features/auth/lib/storage'
import { useAuthStore } from '@/stores/auth-store'

import {
  buildAcceleratedDownloadUrl,
  buildAlternateDownloadUrl,
  DEFAULT_RELEASE,
  getAlternateNodeInfo,
  OFFICIAL_QQ_GROUP,
  OFFICIAL_SUPPORT_WECHAT,
} from '../../../memphis/assets'
import { fetchGrowthMembership } from '../../../memphis/membership'
import { WeChatGuideLoop } from '../../../components/wechat-guide-loop'
import { AuthLayout } from '../../auth-layout'
import { ContactPageRoute } from '../../contact'
import { GeneralError } from '../../errors/general-error'
import { handleServerError } from '../../handle-server-error'
import { OAuthProviders } from '../../oauth-providers'
import { SignUpForm } from '../../sign-up-form'
import { UserAuthForm } from '../../user-auth-form'
import { Home } from '../index'

const navigateMock = vi.fn()
const historyGoMock = vi.fn()

vi.mock('@tanstack/react-router', () => ({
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
  useRouter: () => ({ history: { go: historyGoMock } }),
}))

vi.mock('../../../memphis/BlockTower', () => ({ BlockTower: () => null }))
vi.mock('../../../memphis/Cat', () => ({ Cat: () => null }))
vi.mock('../../../memphis/Confetti', () => ({
  BurstLayer: () => null,
  ConfettiField: () => null,
}))
vi.mock('../../../memphis/DownloadSlab', () => ({ DownloadSlab: () => null }))
vi.mock('../../../memphis/Headline', () => ({ Headline: () => <h1>反基米</h1> }))
vi.mock('../../../memphis/StepsTheater', () => ({ StepsTheater: () => null }))
vi.mock('../../../memphis/assets', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../memphis/assets')>()
  return {
    ...actual,
    fetchLatestRelease: vi.fn().mockResolvedValue(actual.DEFAULT_RELEASE),
  }
})

function renderHome() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <Home />
    </QueryClientProvider>,
  )
}

class MockIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  navigateMock.mockReset()
  useAuthStore.getState().auth.reset('complete')
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Home redemption form empty input feedback', () => {
  it('shows a visible alert and sends no redemption request when submitted empty or with spaces', async () => {
    const postSpy = vi.spyOn(api, 'post')
    const user = userEvent.setup()

    renderHome()

    const input = screen.getByLabelText('有兑换码？')
    const submitButton = screen.getByRole('button', { name: '兑换' })

    await user.click(submitButton)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('请输入兑换码')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveFocus()
    expect(postSpy).not.toHaveBeenCalled()
    expect(navigateMock).not.toHaveBeenCalled()

    await user.type(input, '   ')
    expect(screen.queryByRole('alert')).toBeNull()

    await user.click(submitButton)
    expect(await screen.findByRole('alert')).toHaveTextContent('请输入兑换码')
    expect(postSpy).not.toHaveBeenCalled()
  })

  it('links cleanly to /contact from homepage navigation without tacked-on QQ banners', () => {
    renderHome()

    const navLink = screen.getByRole('link', { name: '联系我们' })
    expect(navLink).toHaveAttribute('href', '/contact')
    expect(
      screen.queryByRole('button', { name: /复制官方 QQ 群号/ }),
    ).toBeNull()
  })

  it('renders dedicated /contact page with copyable QQ group 369594750 and WeChat cs2ch9', async () => {
    const copySpy = vi
      .spyOn(copyUtil, 'copyToClipboard')
      .mockResolvedValue(true)
    const user = userEvent.setup()

    render(<ContactPageRoute />)

    expect(screen.getByRole('heading', { name: '联系与技术支持' })).toBeInTheDocument()
    expect(screen.getAllByText(OFFICIAL_QQ_GROUP).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(OFFICIAL_SUPPORT_WECHAT)).toBeInTheDocument()
    expect(
      screen.getByAltText(`反基米官方 QQ 群 ${OFFICIAL_QQ_GROUP} 二维码`),
    ).toBeInTheDocument()
    expect(
      screen.getByAltText(`反基米客服微信 ${OFFICIAL_SUPPORT_WECHAT} 二维码`),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: `复制官方 QQ 群号 ${OFFICIAL_QQ_GROUP}`,
      }),
    )
    expect(copySpy).toHaveBeenCalledWith('369594750')

    await user.click(
      screen.getByRole('button', {
        name: `复制客服微信号 ${OFFICIAL_SUPPORT_WECHAT}`,
      }),
    )
    expect(copySpy).toHaveBeenCalledWith('cs2ch9')
  })

  it('shows QQ group feedback guidance on GeneralError and network/5xx toasts only', async () => {
    const copySpy = vi.spyOn(copyUtil, 'copyToClipboard').mockResolvedValueOnce(true)
    const toastErrSpy = vi.spyOn(toast, 'error').mockImplementation(() => '' as never)
    const user = userEvent.setup()

    render(<GeneralError error={{ response: { status: 502 } }} />)
    expect(screen.getByText('502')).toBeInTheDocument()
    expect(screen.getByText(OFFICIAL_QQ_GROUP)).toBeInTheDocument()
    expect(screen.queryByText(/GitHub Issues/i)).toBeNull()

    await user.click(
      screen.getByRole('button', { name: `复制 QQ 群 ${OFFICIAL_QQ_GROUP}` }),
    )
    expect(copySpy).toHaveBeenCalledWith('369594750')

    handleServerError({
      isAxiosError: true,
      code: 'ERR_NETWORK',
      message: 'Network Error',
    })
    expect(toastErrSpy).toHaveBeenLastCalledWith('Network Error', {
      description: expect.stringContaining('369594750'),
    })

    handleServerError({
      isAxiosError: true,
      response: { status: 400, data: { message: '兑换码无效' } },
    })
    expect(toastErrSpy).toHaveBeenLastCalledWith('兑换码无效')

    // Excessively long backend error strings are clamped so top toasts never overflow
    const longMsg = '服务器返回超长错误信息：' + '详细排查信息'.repeat(40)
    handleServerError({
      isAxiosError: true,
      response: { status: 400, data: { message: longMsg } },
    })
    const lastCallMsg = toastErrSpy.mock.calls.at(-1)?.[0] as string
    expect(lastCallMsg.length).toBeLessThanOrEqual(140)
    expect(lastCallMsg.endsWith('…')).toBe(true)
  })

  it('omits overflowing Act 2 subtitle in WeChatGuideLoop SVG', () => {
    render(<WeChatGuideLoop code='58294' still={true} />)
    expect(screen.getByText('反基米服务号')).toBeInTheDocument()
    expect(screen.queryByText(/新用户点关注/)).toBeNull()
  })
})

describe('Beta fixes: direct download assets, alternate node switch, and welcome bonus refresh', () => {
  it('points DEFAULT_RELEASE directly to /downloads/latest/* and preserves query params across ai <-> ai2', () => {
    expect(DEFAULT_RELEASE.platforms.windows?.url).toBe(
      '/downloads/latest/antigemini-windows-amd64-setup.exe',
    )
    expect(DEFAULT_RELEASE.platforms['macos-arm']?.url).toBe(
      '/downloads/latest/antigemini-darwin-arm64.dmg',
    )

    const toBackup = getAlternateNodeInfo({
      hostname: 'ai.antigemini.com',
      pathname: '/register',
      search: '?aff=ABCD',
    })
    expect(toBackup?.origin).toBe('https://ai2.antigemini.com')
    expect(toBackup?.href).toBe('https://ai2.antigemini.com/register?aff=ABCD')

    const toPrimary = getAlternateNodeInfo({
      hostname: 'ai2.antigemini.com',
      pathname: '/download',
      search: '',
    })
    expect(toPrimary?.origin).toBe('https://ai.antigemini.com')
    expect(toPrimary?.href).toBe('https://ai.antigemini.com/download')

    expect(
      buildAcceleratedDownloadUrl(
        '/downloads/latest/antigemini-windows-amd64-setup.exe',
        'ai.antigemini.com',
      ),
    ).toBe('https://dl.antigemini.com/downloads/latest/antigemini-windows-amd64-setup.exe')
    expect(
      buildAcceleratedDownloadUrl(
        '/downloads/latest/antigemini-windows-amd64-setup.exe',
        '127.0.0.1',
      ),
    ).toBe('/downloads/latest/antigemini-windows-amd64-setup.exe')

    expect(
      buildAlternateDownloadUrl(
        '/downloads/latest/antigemini-windows-amd64-setup.exe',
        'ai.antigemini.com',
      ),
    ).toBe('https://ai2.antigemini.com/downloads/latest/antigemini-windows-amd64-setup.exe')
  })

  it('refreshes user balance via getSelf when /api/ag/membership grants welcomeBonusAwarded', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          userId: 999,
          username: 'newbie',
          displayName: 'Newbie',
          memberNo: 'NO.0999',
          tierCode: 'normal',
          growthPoints: 0,
          totalPaidCny: 0,
          inviteGrowthPoints: 0,
          progressPct: 0,
          pointsToNext: 6,
          claimedGiftTiers: [],
          oto: { active: false, used: false, expiresAt: null, remainingHours: 0 },
          recommendedUpgrade: null,
          recentLedger: [],
          welcomeBonusAwarded: 300,
        },
      },
    } as never)
    const getSelfSpy = vi.spyOn(apiModule, 'getSelf').mockResolvedValueOnce({
      success: true,
      data: { id: 999, username: 'newbie', quota: 1034483, role: 1 } as never,
    })

    const snap = await fetchGrowthMembership()
    expect(snap?.welcomeBonusAwarded).toBe(300)
    expect(getSelfSpy).toHaveBeenCalledTimes(1)
    expect(useAuthStore.getState().auth.user?.quota).toBe(1034483)
  })
})

describe('AuthLayout WeChat login/registration hints and ?aff= persistence', () => {
  it('renders live WeChat login/registration hint from /api/status and persists ?aff= from URL', () => {
    window.history.replaceState({}, '', '/sign-in?aff=INVITE77')
    vi.spyOn(statusHook, 'useStatus').mockReturnValue({
      status: {
        wechat_login: true,
      },
      isLoading: false,
      refresh: vi.fn(),
    } as never)

    render(
      <AuthLayout>
        <div>auth-form</div>
      </AuthLayout>,
    )

    expect(screen.getByText(/支持账号密码登录/)).toBeInTheDocument()
    expect(screen.getByText(/可选微信扫码登录 \/ 一键注册（一微信号一号防刷分）/)).toBeInTheDocument()
    expect(screen.queryByText(/邮箱验证码/)).toBeNull()
    expect(getAffiliateCode()).toBe('INVITE77')
    expect(screen.queryByRole('link', { name: /ai2/ })).toBeNull()
    window.history.replaceState({}, '', '/')
  })

  it('hides the redundant capability caption in AuthLayout when password_register_enabled is false', () => {
    vi.spyOn(statusHook, 'useStatus').mockReturnValue({
      status: {
        wechat_login: true,
        password_register_enabled: false,
      },
      loading: false,
      error: null,
    } as never)

    render(
      <AuthLayout>
        <div>auth-form</div>
      </AuthLayout>,
    )

    expect(screen.queryByText(/老用户支持账号密码登录/)).toBeNull()
    expect(screen.queryByText(/新用户仅支持微信扫码一键注册/)).toBeNull()
  })
})

describe('SignUpForm WeChat-only registration override', () => {
  it('hides username/password form when password_register_enabled is false, keeps WeChat registration and sign-in link, and persists ?aff=', async () => {
    window.history.replaceState({}, '', '/sign-up?aff=WXONLY99')
    vi.spyOn(statusHook, 'useStatus').mockReturnValue({
      status: {
        register_enabled: true,
        password_register_enabled: false,
        password_login_enabled: true,
        wechat_login: true,
        wechat_qrcode: 'https://test.antigemini.com/media/wechat-qr.jpg',
      },
      loading: false,
      error: null,
    } as never)

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          ticket: 'a'.repeat(48),
          code: '58294',
          purpose: 'login',
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
          expiresInSeconds: 300,
        },
      }),
    } as never)

    const user = userEvent.setup()
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <SignUpForm />
      </QueryClientProvider>,
    )

    // Username/password registration controls, verbose alert copy, and duplicate sign-in link must not be rendered
    expect(screen.queryByLabelText(/Username/i)).toBeNull()
    expect(screen.queryByLabelText(/Password/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /Create account/i })).toBeNull()
    expect(screen.queryByText(/当前已关闭用户名密码注册，微信扫码进入服务号/)).toBeNull()
    expect(screen.queryByRole('link', { name: /立即前往登录/ })).toBeNull()
    expect(getAffiliateCode()).toBe('WXONLY99')

    // Beta-user note and WeChat registration CTA must be present
    expect(screen.getByText(/内测用户请点上方「登录」使用用户名和密码/)).toBeInTheDocument()
    const wxBtn = screen.getByRole('button', { name: /微信扫码一键注册/ })
    await user.click(wxBtn)

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/ag/wechat-login/session',
      expect.objectContaining({ method: 'POST' }),
    )
    window.history.replaceState({}, '', '/')
  })

  it('promotes primary WeChat login above beta-user password divider on /sign-in when password_register_enabled is false', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          ticket: 'b'.repeat(48),
          code: '73915',
          purpose: 'login',
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
          expiresInSeconds: 300,
        },
      }),
    } as never)

    const user = userEvent.setup()
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <OAuthProviders
          status={{
            wechat_login: true,
            wechat_qrcode: 'https://test.antigemini.com/media/wechat-qr.jpg',
            password_register_enabled: false,
            password_login_enabled: true,
          }}
          onWeChatLogin={vi.fn()}
        />
      </QueryClientProvider>,
    )

    const wxLoginBtn = screen.getByRole('button', { name: /微信一键登录/ })
    expect(wxLoginBtn).toBeInTheDocument()
    expect(screen.getByText(/或内测用户账号密码登录/)).toBeInTheDocument()

    await user.click(wxLoginBtn)
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/ag/wechat-login/session',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(await screen.findByText(/无需重复扫码/)).toBeInTheDocument()
  })

  it('delegates to upstream username/password registration form when password_register_enabled is true', () => {
    vi.spyOn(statusHook, 'useStatus').mockReturnValue({
      status: {
        register_enabled: true,
        password_register_enabled: true,
        password_login_enabled: true,
        wechat_login: true,
      },
      loading: false,
      error: null,
    } as never)

    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <SignUpForm />
      </QueryClientProvider>,
    )

    expect(screen.getByPlaceholderText(/Enter your username/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Create account/i })).toBeInTheDocument()
  })

  it('shows tabbed WeChat login guide by default on /sign-in and switches cleanly to beta password login tab', async () => {
    vi.spyOn(statusHook, 'useStatus').mockReturnValue({
      status: {
        register_enabled: true,
        password_register_enabled: false,
        password_login_enabled: true,
        wechat_login: true,
        wechat_qrcode: 'https://test.antigemini.com/media/wechat-qr.jpg',
      },
      loading: false,
      error: null,
    } as never)

    const user = userEvent.setup()
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <UserAuthForm />
      </QueryClientProvider>,
    )

    // Default tab is WeChat login with clear 3-step guide for WeChat-registered users
    expect(
      screen.getByText(/微信扫码注册过的用户直接点此登录（无需密码）/),
    ).toBeInTheDocument()
    expect(
      screen.getByText('打开「反基米」微信服务号发送该数字'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/已关注无需重复扫码/)).toBeNull()
    expect(screen.getByRole('button', { name: /微信一键登录/ })).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/Enter your username or email/i)).toBeNull()

    // Clicking the beta password login tab reveals the genuine upstream username/password form
    const passwordTab = screen.getByRole('tab', { name: /内测账号密码登录/ })
    await user.click(passwordTab)
    expect(
      await screen.findByPlaceholderText(/Enter your username or email/i),
    ).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/Enter password/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sign in/i })).toBeInTheDocument()
  })

  it('shows WeChat (300pt gift) and Email-only (no username field, no gift) tabs on /sign-up when email_verification is enabled', async () => {
    vi.spyOn(statusHook, 'useStatus').mockReturnValue({
      status: {
        register_enabled: true,
        password_register_enabled: true,
        password_login_enabled: true,
        email_verification: true,
        wechat_login: true,
        wechat_qrcode: 'https://ai.antigemini.com/media/wechat-qr.jpg',
      },
      loading: false,
      error: null,
    } as never)

    const user = userEvent.setup()
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <SignUpForm />
      </QueryClientProvider>,
    )

    // Default tab is WeChat signup with 300pt welcome gift callout
    expect(screen.getByText(/微信扫码注册即送 300 积分体验算力/)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /微信扫码一键注册（送 300 积分）/ }),
    ).toBeInTheDocument()

    // Switch to Email registration tab: no Username field, explicit no-gift notice, Email + Code + Password
    const emailTab = screen.getByRole('tab', { name: /邮箱注册/ })
    await user.click(emailTab)

    expect(await screen.findByText(/不含 300 积分新人礼/)).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/Enter your username/i)).toBeNull()
    expect(screen.getByPlaceholderText('name@example.com')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('请输入 6 位邮箱验证码')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /获取验证码/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /邮箱验证并注册/ })).toBeInTheDocument()
  })

  it('keeps tabbed WeChat and Email/Password login on /sign-in when email_verification is enabled', async () => {
    vi.spyOn(statusHook, 'useStatus').mockReturnValue({
      status: {
        register_enabled: true,
        password_register_enabled: true,
        password_login_enabled: true,
        email_verification: true,
        wechat_login: true,
        wechat_qrcode: 'https://ai.antigemini.com/media/wechat-qr.jpg',
      },
      loading: false,
      error: null,
    } as never)

    const user = userEvent.setup()
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <UserAuthForm />
      </QueryClientProvider>,
    )

    expect(screen.getByRole('tab', { name: /微信登录/ })).toBeInTheDocument()
    const emailLoginTab = screen.getByRole('tab', { name: /邮箱 \/ 密码登录/ })
    await user.click(emailLoginTab)
    expect(
      await screen.findByPlaceholderText(/Enter your username or email/i),
    ).toBeInTheDocument()
  })
})
