import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as authApi from '@/features/auth/api'
import * as statusHook from '@/hooks/use-status'
import * as apiModule from '@/lib/api'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

import { LauncherAuthPageRoute, parseLauncherAuthSearch } from '../index'

const navigateMock = vi.fn()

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
}))

vi.mock('../../../memphis/Cat', () => ({ Cat: () => null }))
vi.mock('../../../memphis/Confetti', () => ({
  BurstLayer: () => null,
  ConfettiField: () => null,
}))

const VALID_CODE = 'agla_abcdefghijklmnopqrstuvwxyz123456'
const VALID_STATE = '0123456789abcdef0123456789abcdef'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <LauncherAuthPageRoute />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  navigateMock.mockReset()
  useAuthStore.getState().auth.reset('complete')
  vi.spyOn(statusHook, 'useStatus').mockReturnValue({
    status: { wechat_login: true, password_register_enabled: false },
    loading: false,
    error: null,
  } as never)
})

afterEach(() => {
  window.history.replaceState({}, '', '/')
  vi.restoreAllMocks()
})

describe('LauncherAuthPageRoute', () => {
  it('validates authorize code, state, and safe ephemeral port bounds', () => {
    const ok = parseLauncherAuthSearch(
      `?code=${VALID_CODE}&state=${VALID_STATE}&port=54321`,
    )
    expect(ok.valid).toBe(true)
    expect(ok.port).toBe(54321)

    const lowPort = parseLauncherAuthSearch(
      `?code=${VALID_CODE}&state=${VALID_STATE}&port=80`,
    )
    expect(lowPort.valid).toBe(true)
    expect(lowPort.port).toBeNull()

    const badCode = parseLauncherAuthSearch(`?code=short&state=${VALID_STATE}`)
    expect(badCode.valid).toBe(false)
  })

  it('redirects unauthenticated visitors to /sign-in preserving the /launcher-auth return URL', async () => {
    window.history.replaceState(
      {},
      '',
      `/launcher-auth?code=${VALID_CODE}&state=${VALID_STATE}&port=55123`,
    )

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: { status: 'pending' } }),
    } as never)
    vi.spyOn(apiModule, 'resolveAuthentication').mockResolvedValueOnce({
      kind: 'anonymous',
    })

    renderPage()

    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith({
        href: `/sign-in?redirect=${encodeURIComponent(
          `/launcher-auth?code=${VALID_CODE}&state=${VALID_STATE}&port=55123`,
        )}`,
        replace: true,
      })
    })
  })

  it('shows logged-in user confirmation, approves on explicit click, and triggers loopback wakeup', async () => {
    window.history.replaceState(
      {},
      '',
      `/launcher-auth?code=${VALID_CODE}&state=${VALID_STATE}&port=55123`,
    )

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { status: 'pending' } }),
      } as never)
      .mockResolvedValueOnce({ ok: true, status: 204 } as never)

    vi.spyOn(apiModule, 'resolveAuthentication').mockResolvedValueOnce({
      kind: 'authenticated',
      bundle: {
        access_token: 'web-jwt',
        token_type: 'Bearer',
        access_expires_at: Math.floor(Date.now() / 1000) + 3600,
        session: {
          sid: 'sid-1',
          current: true,
          login_method: 'wechat',
          ip: '127.0.0.1',
          user_agent: 'test',
          created_at: 1,
          last_active_at: 1,
          expires_at: 9999999999,
        },
        user: {
          id: 88,
          username: 'wx_student',
          display_name: '反基米同学',
          role: 1,
          quota: 1034483,
        } as never,
      },
    })
    vi.spyOn(apiModule, 'getSelf').mockResolvedValueOnce({
      success: true,
      data: {
        id: 88,
        username: 'wx_student',
        display_name: '反基米同学',
        role: 1,
        quota: 1034483,
      },
    })
    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: { success: true, data: { approved: true, mode: 'wechat_handoff' } },
    } as never)

    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('反基米同学')).toBeInTheDocument()
    expect(screen.getByText('@wx_student')).toBeInTheDocument()

    // No auto-approve before explicit user click (OWASP Device Flow / Login CSRF defense)
    expect(postSpy).not.toHaveBeenCalled()

    await user.click(
      screen.getByRole('button', { name: '确认连接并打开启动器' }),
    )

    expect(postSpy).toHaveBeenCalledWith(
      '/api/ag/launcher-auth/approve',
      { authorizeCode: VALID_CODE, state: VALID_STATE },
      { skipErrorHandler: true },
    )
    expect(await screen.findByText('已连接反基米启动器')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledWith(
      `http://127.0.0.1:55123/callback?state=${encodeURIComponent(VALID_STATE)}`,
      { mode: 'no-cors', cache: 'no-store' },
    )
  })

  it('allows switching accounts by logging out and returning to /sign-in with redirect intact', async () => {
    window.history.replaceState(
      {},
      '',
      `/launcher-auth?code=${VALID_CODE}&state=${VALID_STATE}`,
    )

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: { status: 'pending' } }),
    } as never)
    vi.spyOn(apiModule, 'resolveAuthentication').mockResolvedValueOnce({
      kind: 'authenticated',
      bundle: {
        access_token: 'web-jwt',
        token_type: 'Bearer',
        access_expires_at: Math.floor(Date.now() / 1000) + 3600,
        session: {
          sid: 'sid-2',
          current: true,
          login_method: 'wechat',
          ip: '127.0.0.1',
          user_agent: 'test',
          created_at: 1,
          last_active_at: 1,
          expires_at: 9999999999,
        },
        user: { id: 88, username: 'wx_old', role: 1 } as never,
      },
    })
    vi.spyOn(apiModule, 'getSelf').mockRejectedValueOnce(new Error('offline'))
    const logoutSpy = vi
      .spyOn(authApi, 'logout')
      .mockResolvedValueOnce({ success: true, message: '' })

    const user = userEvent.setup()
    renderPage()

    const switchBtn = await screen.findByRole('button', {
      name: '切换其他账号',
    })
    await user.click(switchBtn)

    expect(logoutSpy).toHaveBeenCalledTimes(1)
    expect(navigateMock).toHaveBeenCalledWith({
      href: `/sign-in?redirect=${encodeURIComponent(
        `/launcher-auth?code=${VALID_CODE}&state=${VALID_STATE}`,
      )}`,
      replace: true,
    })
  })

  it('shows expired notice when authorize link has expired', async () => {
    window.history.replaceState(
      {},
      '',
      `/launcher-auth?code=${VALID_CODE}&state=${VALID_STATE}`,
    )
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ success: false, data: { status: 'expired' } }),
    } as never)

    renderPage()

    expect(await screen.findByText('授权链接已过期')).toBeInTheDocument()
  })
})
