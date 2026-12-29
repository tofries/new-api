import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

import { redeemGrowthCode } from '../../../memphis/membership'
import { Wallet } from '../index'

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
}))

vi.mock('@/features/wallet/components/subscription-plans-card', () => ({
  SubscriptionPlansCard: () => null,
}))

vi.mock('@/features/wallet/components/dialogs/billing-history-dialog', () => ({
  BillingHistoryDialog: () => null,
}))

function setupWalletApiMocks(options?: {
  enableRedemption?: boolean
  topupLink?: string
  enableOnlineMethods?: boolean
  redeemPostImpl?: (url: string, data?: unknown) => Promise<{ data: unknown }>
}) {
  const enableRedemption = options?.enableRedemption ?? true
  const topupLink =
    options?.topupLink ?? 'https://example.invalid/old-generic-topup-link'
  const enableOnlineMethods = options?.enableOnlineMethods ?? false

  const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url === '/api/user/self') {
      return {
        data: {
          success: true,
          data: {
            id: 42,
            username: 'student_qa',
            role: 1,
            quota: 2500000,
            used_quota: 500000,
            request_count: 12,
            group: 'default',
            aff_quota: 0,
            aff_history_quota: 0,
            aff_count: 0,
          },
        },
      }
    }
    if (url === '/api/user/topup/info') {
      return {
        data: {
          success: true,
          data: {
            enable_online_topup: enableOnlineMethods,
            enable_stripe_topup: false,
            enable_waffo_topup: enableOnlineMethods,
            enable_creem_topup: enableOnlineMethods,
            enable_redemption: enableRedemption,
            pay_methods: enableOnlineMethods
              ? [{ name: '支付宝', type: 'alipay' }]
              : [],
            waffo_pay_methods: enableOnlineMethods
              ? [{ name: 'Waffo Card', payMethodType: 'CARD' }]
              : [],
            creem_products: enableOnlineMethods
              ? [
                  {
                    name: 'Creem Pack',
                    productId: 'prod_mock_1',
                    price: 10,
                    quota: 10,
                    currency: 'USD',
                  },
                ]
              : [],
            min_topup: 1,
            stripe_min_topup: 1,
            amount_options: [6, 18, 38, 68, 98],
            discount: {},
            topup_link: topupLink,
          },
        },
      }
    }
    if (url === '/api/ag/membership') {
      return {
        data: {
          success: true,
          data: {
            userId: 42,
            username: 'student_qa',
            displayName: 'Test Student',
            memberNo: 'NO.0042',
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
          },
        },
      }
    }
    return { data: { success: true, data: {} } }
  })

  const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url, data) => {
    if (options?.redeemPostImpl) {
      return options.redeemPostImpl(url, data)
    }
    return { data: { success: true, data: {} } }
  })

  return { getSpy, postSpy }
}

function renderWallet() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <Wallet />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  window.history.replaceState({}, '', '/wallet')
  useAuthStore.getState().auth.setUser({
    id: 42,
    username: 'student_qa',
    role: 1,
    status: 1,
    group: 'default',
    quota: 2500000,
    used_quota: 500000,
    request_count: 12,
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.getState().auth.reset('complete')
})

describe('AntiGemini Wallet purchase links and redemption flow', () => {
  it.each([
    {
      skuCode: 'card_6',
      priceCny: 6,
      expectedUrl: 'https://wzyp.cn/item/vb52ff',
    },
    {
      skuCode: 'card_18',
      priceCny: 18,
      expectedUrl: 'https://wzyp.cn/item/plbkxz',
    },
    {
      skuCode: 'card_38',
      priceCny: 38,
      expectedUrl: 'https://wzyp.cn/item/djl6nj',
    },
    {
      skuCode: 'card_68',
      priceCny: 68,
      expectedUrl: 'https://wzyp.cn/item/ynbk8w',
    },
  ])(
    'shows exact wzyp.cn link and hides legacy claim instructions for ¥$priceCny tier',
    async ({ skuCode, priceCny, expectedUrl }) => {
      setupWalletApiMocks()
      const user = userEvent.setup()
      renderWallet()

      const card = document.querySelector<HTMLButtonElement>(
        `[data-sku-card="${skuCode}"]`,
      )
      if (!card) {
        throw new Error(`Expected SKU card ${skuCode} to be rendered`)
      }
      await user.click(card)

      await user.click(
        screen.getByRole('button', { name: `立即充能 ¥${priceCny}` }),
      )

      const productLink = await screen.findByRole('link', {
        name: `打开 ¥${priceCny} 商品链接`,
      })
      expect(productLink).toHaveAttribute('href', expectedUrl)
      expect(productLink).toHaveAttribute('target', '_blank')
      expect(productLink).toHaveAttribute('rel', 'noopener noreferrer')
      expect(
        screen.getByText(
          '请先打开对应价格档位的链接，付款后返回此页面，在下方输入兑换码兑换。',
        ),
      ).toBeVisible()
      expect(screen.queryByRole('link', { name: '去领卡密' })).toBeNull()
      expect(screen.queryByText(/通过官方发卡或群内获取/)).toBeNull()
    },
  )

  it('shows WeChat payment guidance with cs2ch9 and hides legacy links for the ¥98 tier', async () => {
    setupWalletApiMocks()
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    renderWallet()

    const card98 = document.querySelector<HTMLButtonElement>(
      '[data-sku-card="card_98"]',
    )
    if (!card98) {
      throw new Error('Expected SKU card card_98 to be rendered')
    }
    await user.click(card98)

    await user.click(screen.getByRole('button', { name: '立即充能 ¥98' }))

    expect(await screen.findByText('cs2ch9')).toBeVisible()
    expect(
      screen.getByText(
        '请先添加下方微信好友完成 ¥98 支付，获取兑换码后返回此页面，在下方输入兑换码兑换。',
      ),
    ).toBeVisible()
    expect(screen.queryByRole('link', { name: /商品链接/ })).toBeNull()
    expect(screen.queryByRole('link', { name: '去领卡密' })).toBeNull()
    expect(screen.queryByText(/通过官方发卡或群内获取/)).toBeNull()

    await user.click(screen.getByRole('button', { name: '复制微信号' }))
    expect(writeText).toHaveBeenCalledWith('cs2ch9')
  })

  it('disables modal redemption controls and blocks double-submit while growth redemption is in flight', async () => {
    let resolveRedeem!: (value: { data: unknown }) => void
    const pendingRedeem = new Promise<{ data: unknown }>((resolve) => {
      resolveRedeem = resolve
    })

    const { postSpy } = setupWalletApiMocks({
      redeemPostImpl: (url) => {
        if (url === '/api/ag/recharge/redeem') {
          return pendingRedeem
        }
        return Promise.resolve({ data: { success: true, data: {} } })
      },
    })

    const user = userEvent.setup()
    renderWallet()

    await user.click(screen.getByRole('button', { name: '立即充能 ¥38' }))
    const modalInput = await screen.findByPlaceholderText('粘贴充能卡密 / 兑换码')
    const submitBtn = screen.getByRole('button', { name: '立即核销' })

    await user.type(modalInput, 'AG38-INFLIGHT-CODE')
    await user.click(submitBtn)

    await waitFor(() => {
      expect(modalInput).toBeDisabled()
      expect(submitBtn).toBeDisabled()
    })

    await user.click(submitBtn)
    expect(
      postSpy.mock.calls.filter(([url]) => url === '/api/ag/recharge/redeem'),
    ).toHaveLength(1)

    resolveRedeem({
      data: {
        success: true,
        message: '充能成功！',
        data: {
          grandTotalPoints: 5746,
          resultingTierCode: 'gold',
          upgradeGiftTotal: 350,
        },
      },
    })

    await waitFor(() => {
      expect(
        screen.queryByPlaceholderText('粘贴充能卡密 / 兑换码'),
      ).toBeNull()
    })
  })

  it('falls back to native New-API topup when growth redeem endpoint returns HTTP 200 HTML', async () => {
    vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: '<!doctype html><html><body>SPA</body></html>',
    })

    const result = await redeemGrowthCode('NATIVE-CARD-001')
    expect(result).toEqual({ status: 'fallback' })
  })

  it('shows disabled explanation inside checkout dialog when redemption is turned off', async () => {
    setupWalletApiMocks({ enableRedemption: false })
    const user = userEvent.setup()
    renderWallet()

    await waitFor(() => {
      expect(
        screen.getByText('管理员尚未开启兑换码功能，开启后可直接在此核销'),
      ).toBeVisible()
    })

    await user.click(screen.getByRole('button', { name: '立即充能 ¥38' }))
    const modalInput = await screen.findByPlaceholderText('粘贴充能卡密 / 兑换码')
    expect(modalInput).toBeDisabled()
    expect(screen.getByRole('button', { name: '立即核销' })).toBeDisabled()
    expect(
      screen.getAllByText('管理员尚未开启兑换码功能，开启后可直接在此核销')
        .length,
    ).toBeGreaterThanOrEqual(2)
  })

  it('hides online/Waffo/Creem payment channels for the 4 wzyp.cn tiers and the ¥98 WeChat tier', async () => {
    const { postSpy } = setupWalletApiMocks({ enableOnlineMethods: true })
    const user = userEvent.setup()
    renderWallet()

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: '立即充能 ¥38' }),
      ).toBeVisible()
    })

    // ¥38 tier has wzyp.cn link -> must hide online/Waffo/Creem buttons and skip amount pre-calculation
    await user.click(screen.getByRole('button', { name: '立即充能 ¥38' }))
    await screen.findByRole('link', { name: '打开 ¥38 商品链接' })
    expect(screen.queryByText('在线支付')).toBeNull()
    expect(screen.queryByText('Waffo 支付')).toBeNull()
    expect(screen.queryByText('Creem 支付')).toBeNull()
    expect(screen.queryByRole('button', { name: '支付宝' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Waffo Card' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Creem Pack' })).toBeNull()
    expect(
      postSpy.mock.calls.filter(([url]) => url === '/api/user/amount'),
    ).toHaveLength(0)

    // Close dialog and switch to ¥98 -> WeChat payment tier also hides conflicting online channels
    await user.keyboard('{Escape}')
    const card98 = document.querySelector<HTMLButtonElement>(
      '[data-sku-card="card_98"]',
    )
    if (!card98) {
      throw new Error('Expected SKU card card_98 to be rendered')
    }
    await user.click(card98)
    await user.click(screen.getByRole('button', { name: '立即充能 ¥98' }))

    expect(await screen.findByText('cs2ch9')).toBeVisible()
    expect(screen.queryByText('在线支付')).toBeNull()
    expect(screen.queryByText('Waffo 支付')).toBeNull()
    expect(screen.queryByText('Creem 支付')).toBeNull()
    expect(screen.queryByRole('link', { name: '去领卡密' })).toBeNull()
    expect(
      postSpy.mock.calls.filter(([url]) => url === '/api/user/amount'),
    ).toHaveLength(0)
  })

  it('shows flat +10% opening-offer copy on ¥38+ tiers only and USD/CNY official equivalents on every tier card', async () => {
    setupWalletApiMocks()
    renderWallet()

    await waitFor(() => {
      expect(
        document.querySelector('[data-sku-equivalent="card_38"]'),
      ).not.toBeNull()
    })

    // Every SKU card renders its USD and CNY official equivalence
    for (const skuCode of ['card_6', 'card_18', 'card_38', 'card_68', 'card_98']) {
      const eq = document.querySelector(`[data-sku-equivalent="${skuCode}"]`)
      expect(eq).not.toBeNull()
      expect(eq?.textContent).toMatch(/\$\d+\.\d{2}/)
      expect(eq?.textContent).toMatch(/¥\d+(\.\d)?/)
    }

    // ¥38 tier for Normal user (0 growth -> Gold): 3800 + 76 (2%) + 380 (10% opening) + 350 (gift) = 4606 pts = $31.77 / ¥230.3
    const eq38 = document.querySelector('[data-sku-equivalent="card_38"]')
    expect(eq38?.textContent).toContain('$31.77')
    expect(eq38?.textContent).toContain('¥230.3')

    // Uses "开业优惠" wording instead of "主力档额外加赠" / "档位额外加赠"
    expect(screen.queryByText(/主力档额外加赠/)).toBeNull()
    expect(screen.queryByText(/档位额外加赠/)).toBeNull()

    // Flat +10% opening offer applies strictly to ¥38 / ¥68 / ¥98 (no ladder, none on ¥6 / ¥18)
    expect(screen.getAllByText('开业优惠 · 额外多赠')).toHaveLength(3)
    expect(document.querySelector('[data-corner-extra="card_6"]')).toBeNull()
    expect(document.querySelector('[data-corner-extra="card_18"]')).toBeNull()
    expect(document.querySelector('[data-opening-row="card_6"]')).toBeNull()
    expect(document.querySelector('[data-opening-row="card_18"]')).toBeNull()
    for (const skuCode of ['card_38', 'card_68', 'card_98']) {
      expect(
        document.querySelector(`[data-corner-extra="${skuCode}"]`)?.textContent,
      ).toBe('开业优惠 +10%')
      const openingRow = document.querySelector(`[data-opening-row="${skuCode}"]`)
      expect(openingRow).not.toBeNull()
      expect(openingRow?.className).toContain('ag-opening-row')
      expect(openingRow?.textContent).toContain('+10%')
    }
  })
})
