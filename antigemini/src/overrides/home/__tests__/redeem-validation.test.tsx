import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

import { Home } from '../index'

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
})
