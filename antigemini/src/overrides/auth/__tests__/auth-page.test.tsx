import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getAffiliateCode, saveAffiliateCode } from '@/features/auth/lib/storage'
import * as statusHook from '@/hooks/use-status'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

import { AuthPage } from '../auth-page'

const navigateMock = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to?: string; children?: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useNavigate: () => navigateMock,
  useRouter: () => ({ history: { push: navigateMock, replace: navigateMock } }),
}))
vi.mock('../../../memphis/Cat', () => ({ Cat: () => null }))
vi.mock('../../../memphis/Confetti', () => ({
  BurstLayer: () => null,
  ConfettiField: () => null,
}))

const SITE = {
  register_enabled: true,
  password_register_enabled: true,
  password_login_enabled: true,
  email_verification: true,
  wechat_login: true,
  wechat_qrcode: 'https://ai.antigemini.com/media/wechat-qr.jpg',
}
const now = Math.floor(Date.now() / 1000)
const BUNDLE = {
  access_token: 'token',
  token_type: 'Bearer',
  access_expires_at: now + 3600,
  user: { id: 9, username: 'wechat_9', role: 1, status: 1, group: 'default', quota: 0 },
  session: {
    sid: 's1',
    current: true,
    created_at: now,
    last_active_at: now,
    expires_at: now + 99999,
    ip: '',
    user_agent: '',
    login_method: 'password',
  },
}

const post = vi.fn()
const get = vi.fn()
let registered: boolean | undefined

function open(site: Record<string, unknown> = {}) {
  vi.spyOn(statusHook, 'useStatus').mockReturnValue({
    status: { ...SITE, ...site },
    loading: false,
    error: null,
  } as never)
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthPage />
    </QueryClientProvider>,
  )
}

const press = (name: RegExp | string) =>
  userEvent.click(screen.getByRole('button', { name }))

async function giveAccount(account: string) {
  await userEvent.type(screen.getByLabelText('邮箱或用户名'), account)
  await press('继续')
}

const sentTo = (url: string) => post.mock.calls.filter(([to]) => String(to).startsWith(url))

beforeEach(() => {
  registered = undefined
  localStorage.clear()
  useAuthStore.getState().auth.reset('complete')
  post.mockImplementation(async (url: string, body?: { password?: string }) => {
    if (url === '/api/ag/account/check') {
      if (registered === undefined) throw new Error('502')
      return { data: { success: true, data: { registered } } }
    }
    if (url.startsWith('/api/user/login')) {
      return body?.password === 'wrong-password'
        ? { data: { success: false, message: '用户名或密码错误' } }
        : { data: { success: true, data: BUNDLE } }
    }
    if (url === '/api/ag/invite/bind') return { data: { success: true, data: { bound: true } } }
    return { data: { success: true, message: '' } }
  })
  get.mockImplementation(async (url: string) => ({
    data: url.startsWith('/api/oauth/wechat')
      ? { success: true, data: BUNDLE }
      : { success: true, message: '', data: BUNDLE.user },
  }))
  vi.spyOn(api, 'post').mockImplementation(post as never)
  vi.spyOn(api, 'get').mockImplementation(get as never)
})

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState({}, '', '/')
})

describe('the merged sign-in and sign-up page', () => {
  it('leads with WeChat, offers the account second, and has no separate sign-up', () => {
    window.history.replaceState({}, '', '/sign-up?aff=INVITE77')
    open()
    const [first, second, ...rest] = screen.getAllByRole('button')
    expect(first).toHaveAccessibleName('微信一键进入')
    expect(second).toHaveAccessibleName('用邮箱 / 账号继续')
    expect(rest).toHaveLength(0)
    expect(screen.getByRole('heading', { name: '登录 / 注册' })).toBeInTheDocument()
    expect(getAffiliateCode()).toBe('INVITE77')
  })

  it('signs in through WeChat and then credits the inviter', async () => {
    saveAffiliateCode('INVITE77')
    let approved = false
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => ({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data:
          init?.method === 'POST'
            ? { ticket: 't1', code: '58294', expiresAt: new Date(Date.now() + 300_000).toISOString() }
            : approved
              ? { status: 'approved', handoffCode: 'HANDOFF' }
              : { status: 'pending' },
      }),
    }))
    vi.stubGlobal('fetch', fetchMock)
    open()
    await press('微信一键进入')
    expect(await screen.findByLabelText('5 位登录数字 58294')).toBeInTheDocument()
    expect(sentTo('/api/ag/invite/bind')).toHaveLength(0)

    approved = true
    await waitFor(() => expect(sentTo('/api/ag/invite/bind')).toHaveLength(1), { timeout: 8000 })
    expect(sentTo('/api/ag/invite/bind')[0][1]).toEqual({ affCode: 'INVITE77' })
    expect(useAuthStore.getState().auth.user?.id).toBe(9)
    await waitFor(() => expect(getAffiliateCode()).toBe(''))
  })

  it('asks an email that has an account for its password, and says when it is wrong', async () => {
    registered = true
    open()
    await press('用邮箱 / 账号继续')
    await giveAccount('old@example.com')
    expect(await screen.findByRole('heading', { name: '欢迎回来' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '没有账号，用邮箱注册' })).toBeNull()
    await userEvent.type(screen.getByLabelText('密码'), 'wrong-password')
    await press('登录')
    expect(await screen.findByRole('alert')).toHaveTextContent('用户名或密码错误')
    expect(useAuthStore.getState().auth.user).toBeNull()
  })

  it('opens an account for a new email with a code, and signs it in', async () => {
    registered = false
    saveAffiliateCode('INVITE77')
    open()
    await press('用邮箱 / 账号继续')
    await giveAccount('New@example.com')
    expect(await screen.findByRole('heading', { name: '开个新账号' })).toBeInTheDocument()
    await waitFor(() =>
      expect(get.mock.calls.some(([url]) => String(url).startsWith('/api/verification'))).toBe(true),
    )
    await userEvent.type(screen.getByLabelText('6 位验证码'), '123456')
    await userEvent.type(screen.getByLabelText('设个密码，至少 8 位'), 'long-password')
    await waitFor(() => expect(screen.getByRole('button', { name: '完成并进入' })).toBeEnabled())
    await press('完成并进入')
    await waitFor(() => expect(sentTo('/api/user/login')).toHaveLength(1))
    expect(sentTo('/api/user/register')[0][1]).toMatchObject({
      email: 'new@example.com',
      verification_code: '123456',
      aff_code: 'INVITE77',
      username: expect.stringMatching(/^m_new_[a-z0-9]{4}$/),
    })
  })

  it('lets people choose when the site cannot say whether an email is registered', async () => {
    open()
    await press('用邮箱 / 账号继续')
    await giveAccount('who@example.com')
    expect(await screen.findByRole('heading', { name: '欢迎回来' })).toBeInTheDocument()
    await press('没有账号，用邮箱注册')
    expect(await screen.findByRole('heading', { name: '开个新账号' })).toBeInTheDocument()
  })

  it('takes a username straight to the password, without asking about it', async () => {
    open()
    await press('用邮箱 / 账号继续')
    await giveAccount('nolan')
    expect(await screen.findByRole('heading', { name: '欢迎回来' })).toBeInTheDocument()
    expect(sentTo('/api/ag/account/check')).toHaveLength(0)
  })

  it('opens no accounts while registration is closed', async () => {
    registered = false
    open({ register_enabled: false })
    expect(screen.getByRole('heading', { name: '登录' })).toBeInTheDocument()
    expect(screen.queryByText(/300 积分/)).toBeNull()
    await press('用邮箱 / 账号继续')
    await giveAccount('new@example.com')
    expect(await screen.findByRole('alert')).toHaveTextContent('暂停注册')
    expect(get.mock.calls.some(([url]) => String(url).startsWith('/api/verification'))).toBe(false)
  })

  it('starts at the account while WeChat is off', () => {
    open({ wechat_login: false })
    expect(screen.getByLabelText('邮箱或用户名')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /微信/ })).toBeNull()
  })

  it('keeps the username sign-up while the site verifies no emails', async () => {
    open({ email_verification: false })
    await press('用邮箱 / 账号继续')
    await press('注册一个')
    expect(await screen.findByPlaceholderText(/Enter your username/i)).toBeInTheDocument()
  })
})
