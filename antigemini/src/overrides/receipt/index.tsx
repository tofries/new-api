import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Gift,
  Home,
  LayoutDashboard,
  ReceiptText,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { saveAffiliateCode } from '@/features/auth/lib/storage'
import { useStatus } from '@/hooks/use-status'
import { useAuthStore } from '@/stores/auth-store'

import { MemberBadge } from '../../components/member-badge'
import { BrandLogo } from '../../memphis/BrandLogo'
import { BurstLayer, ConfettiField } from '../../memphis/Confetti'
import { TIER_MAP } from '../../memphis/membership'
import '../../memphis/memphis.css'
import {
  fmtReceiptCNY,
  fmtReceiptPoints,
  fmtReceiptTokens,
  fmtReceiptUSD,
  hashBarcodeBars,
  parseSharedReceiptFromSearch,
  receiptFunEquivalent,
  TIER_RECEIPT_THEME,
} from './codec'

export function ReceiptShareRoute() {
  const navigate = useNavigate()
  const location = useLocation()
  const { status } = useStatus()
  const user = useAuthStore((s) => s.auth.user)
  const [still, setStill] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)

  const searchStr =
    location.searchStr ||
    (typeof window !== 'undefined' ? window.location.search : '')

  const receipt = useMemo(
    () => parseSharedReceiptFromSearch(searchStr),
    [searchStr],
  )

  const registerEnabled = status?.register_enabled !== false

  useEffect(() => {
    setStill(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    )
    const prevTitle = document.title
    document.title = receipt
      ? `${receipt.customerName} 的反基米算力小票 · ${receipt.orderNo}`
      : '反基米算力小票核验页'

    if (receipt?.affCode) {
      saveAffiliateCode(receipt.affCode)
    }
    return () => {
      document.title = prevTitle
    }
  }, [receipt])

  const tierSpec = TIER_MAP[receipt?.tierId || 'gold']
  const theme = TIER_RECEIPT_THEME[receipt?.tierId || 'gold']

  const bars = useMemo(
    () =>
      hashBarcodeBars(
        receipt
          ? `${receipt.orderNo}|${receipt.totalTokens}|${receipt.tierId}`
          : 'antigemini',
      ),
    [receipt],
  )
  const totalBarUnits = bars.reduce((s, n) => s + n, 0)

  const signUpHref = receipt?.affCode
    ? `/sign-up?aff=${encodeURIComponent(receipt.affCode)}`
    : '/sign-up'

  const handleCopyAffCode = () => {
    if (!receipt?.affCode) return
    const done = navigator.clipboard?.writeText(receipt.affCode)
    if (!done) {
      toast.info(`邀请码：${receipt.affCode}`)
      return
    }
    done.then(
      () => {
        setCopiedCode(true)
        toast.success(`已复制好友邀请码 ${receipt.affCode}`)
        window.setTimeout(() => setCopiedCode(false), 1800)
      },
      () => toast.info(`邀请码：${receipt.affCode}`),
    )
  }

  return (
    <div className={`mp ${still ? 'mp-still' : ''}`}>
      <ConfettiField still={still} />
      <BurstLayer still={still} />

      <header className="mp-nav">
        <div className="mp-nav-in">
          <Link to="/" aria-label="反基米首页">
            <BrandLogo tone="light" className="h-9 w-auto" />
          </Link>
          <div className="mp-row">
            <Link to={'/download' as never} className="mp-btn mp-sm mp-white">
              <Download size={15} strokeWidth={2.6} />
              下载启动器
            </Link>
            {user ? (
              <Link to="/dashboard" className="mp-btn mp-sm mp-pink">
                <LayoutDashboard size={15} strokeWidth={2.6} />
                控制台
              </Link>
            ) : (
              <>
                <Link to="/sign-in" className="mp-text-btn">
                  登录
                </Link>
                {registerEnabled && (
                  <a href={signUpHref} className="mp-btn mp-sm mp-pink">
                    免费注册
                  </a>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-5xl px-4 py-8 sm:py-12">
        {!receipt ? (
          <div className="mx-auto max-w-md">
            <div className="mp-card mp-pad space-y-4 p-7 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border-[3px] border-[#111] bg-[#ffd23f]">
                <ReceiptText size={26} strokeWidth={2.5} />
              </div>
              <h1 className="text-2xl font-black">反基米算力小票核验页</h1>
              <p className="text-sm leading-relaxed text-neutral-600">
                当前链接缺少小票数据或已被截断，请重新扫描小票底部的二维码，或直接进入反基米官网主页体验免梯子直连。
              </p>
              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  className="mp-btn mp-yellow mp-wide"
                  onClick={() => void navigate({ to: '/' })}
                >
                  进入反基米官网主页
                  <ArrowRight size={18} strokeWidth={2.8} />
                </button>
                <button
                  type="button"
                  className="mp-btn mp-white mp-wide"
                  onClick={() => void navigate({ to: '/download' as never })}
                >
                  <Download size={18} strokeWidth={2.6} />
                  下载桌面启动器
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] lg:justify-center">
            {/* 左：已核验的热敏算力小票详情（对应小票纸面条形码信息） */}
            <div className="mx-auto w-full max-w-[430px] space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-2xl border-[3px] border-[#111] bg-white px-4 py-2.5 text-xs font-bold shadow-[4px_4px_0_#111]">
                <span className="inline-flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
                  <span>已核验 · 反基米算力小票</span>
                </span>
                <code className="font-mono text-[11px] text-neutral-600">
                  {receipt.orderNo}
                </code>
              </div>

              <article
                className="relative overflow-hidden rounded-2xl border-[3px] p-5 shadow-[8px_8px_0_#111]"
                style={{
                  background: theme.cardBg,
                  borderColor: theme.cardBorder,
                  color: theme.ink,
                }}
              >
                {/* 抬头：用户与会员等级 */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h1
                      className="truncate text-lg font-black tracking-tight"
                      style={{ color: theme.ink }}
                    >
                      {receipt.customerName === '匿名反基米玩家'
                        ? '反基米玩家的小票'
                        : `${receipt.customerName} 的算力小票`}
                    </h1>
                    <p
                      className="mt-0.5 truncate text-xs font-medium"
                      style={{ color: theme.muted }}
                    >
                      {receipt.scope}
                      {receipt.terminal ? ` · ${receipt.terminal}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap"
                      style={{ background: theme.pillBg, color: theme.pillFg }}
                    >
                      {theme.badge}
                    </span>
                    {receipt.serialNo ? (
                      <span
                        className="font-mono text-[10px] font-bold"
                        style={{ color: theme.muted }}
                      >
                        {receipt.serialNo}
                      </span>
                    ) : null}
                  </div>
                </div>

                {receipt.filter ? (
                  <div
                    className="mt-2 text-[11px] font-medium"
                    style={{ color: theme.muted }}
                  >
                    筛选条件：{receipt.filter}
                  </div>
                ) : null}

                {/* 合计总额：人民币 + 积分 + USD + 趣味等价 */}
                <div
                  className="my-4 flex items-baseline justify-between gap-2 border-y border-dashed py-3.5"
                  style={{ borderColor: theme.ruleColor }}
                >
                  <div className="space-y-0.5">
                    <div
                      className="text-xs font-bold"
                      style={{ color: theme.muted }}
                    >
                      本期消耗合计
                    </div>
                    {receipt.usdCost > 0 ? (
                      <div
                        className="font-mono text-xs font-semibold"
                        style={{ color: theme.accent }}
                      >
                        ≈ {fmtReceiptPoints(receipt.usdCost)}
                      </div>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <div
                      className="font-mono text-3xl font-black tracking-tight"
                      style={{ color: theme.ink }}
                    >
                      {receipt.usdCost > 0
                        ? fmtReceiptCNY(receipt.usdCost)
                        : receipt.totalTokens > 0
                          ? `${fmtReceiptTokens(receipt.totalTokens)} tok`
                          : '¥0.00'}
                    </div>
                    <div
                      className="mt-0.5 font-mono text-xs font-semibold"
                      style={{ color: theme.muted }}
                    >
                      {receipt.usdCost > 0 ? `${fmtReceiptUSD(receipt.usdCost)} · ` : ''}
                      {receiptFunEquivalent(receipt.usdCost, receipt.calls)}
                    </div>
                  </div>
                </div>

                {/* 三列核心指标 */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      val: `${receipt.calls} ${receipt.callsUnit}`,
                      label: '请求次数',
                    },
                    {
                      val: fmtReceiptTokens(receipt.totalTokens),
                      label: '总计 Token',
                    },
                    {
                      val: `${receipt.cacheHitPct}%`,
                      label: '缓存命中',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border px-2 py-2.5 text-center"
                      style={{
                        background: theme.quoteBg,
                        borderColor: theme.ruleColor,
                      }}
                    >
                      <div
                        className="font-mono text-sm font-black"
                        style={{ color: theme.ink }}
                      >
                        {item.val}
                      </div>
                      <div
                        className="mt-0.5 text-[10.5px] font-medium"
                        style={{ color: theme.muted }}
                      >
                        {item.label}
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  className="mt-3 flex flex-wrap justify-between gap-x-3 gap-y-1 font-mono text-[11px]"
                  style={{ color: theme.muted }}
                >
                  <span>
                    输入 {fmtReceiptTokens(receipt.input)} / 输出{' '}
                    {fmtReceiptTokens(receipt.output)}
                  </span>
                  {receipt.reasoning > 0 ? (
                    <span>深度思考 {fmtReceiptTokens(receipt.reasoning)}</span>
                  ) : null}
                </div>

                {/* 模型消费明细 */}
                {receipt.models.length > 0 ? (
                  <div
                    className="mt-3.5 space-y-1.5 border-t border-dashed pt-3"
                    style={{ borderColor: theme.ruleColor }}
                  >
                    <div
                      className="flex justify-between font-mono text-[10.5px]"
                      style={{ color: theme.muted }}
                    >
                      <span>主力模型</span>
                      <span>次数 · 费用</span>
                    </div>
                    {receipt.models.map((m) => (
                      <div
                        key={m.name}
                        className="flex items-center justify-between gap-2 font-mono text-xs"
                      >
                        <span
                          className="truncate font-bold"
                          style={{ color: theme.ink2 }}
                        >
                          {m.name}
                        </span>
                        <span
                          className="shrink-0"
                          style={{ color: theme.muted }}
                        >
                          {m.calls}次 ·{' '}
                          {m.cost > 0 ? fmtReceiptUSD(m.cost) : '套餐内'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* 评语 */}
                {receipt.quote ? (
                  <div
                    className="mt-4 rounded-xl border px-3 py-2.5 text-center text-xs font-semibold"
                    style={{
                      background: theme.quoteBg,
                      borderColor: theme.ruleColor,
                      color: theme.ink,
                    }}
                  >
                    “{receipt.quote}”
                  </div>
                ) : null}

                {/* 与热敏纸一致的居中条形码 */}
                <div className="mt-4 flex flex-col items-center">
                  <svg
                    viewBox={`0 0 ${totalBarUnits * 2} 28`}
                    className="h-7 w-56 max-w-full"
                    aria-hidden="true"
                  >
                    {(() => {
                      let x = 0
                      return bars.map((u, idx) => {
                        const curX = x
                        x += u * 2
                        if (idx % 2 !== 0) return null
                        return (
                          <rect
                            key={idx}
                            x={curX}
                            y={0}
                            width={Math.max(1.2, u * 2 - 0.4)}
                            height={28}
                            fill={theme.ink}
                          />
                        )
                      })
                    })()}
                  </svg>
                  <div
                    className="mt-1.5 font-mono text-[10.5px]"
                    style={{ color: theme.muted }}
                  >
                    {receipt.orderNo}
                    {receipt.timeStr ? ` · ${receipt.timeStr}` : ''}
                  </div>
                </div>
              </article>
            </div>

            {/* 右：孟菲斯风格邀请注册与官网直达面板（复用 Web 端 V5 邀请裂变体系） */}
            <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4 lg:max-w-none">
              <section className="mp-card mp-yellow p-6 sm:p-7">
                <div className="flex flex-wrap items-center gap-2">
                  <MemberBadge tier={tierSpec} showDiscount size="sm" />
                  {receipt.affCode ? (
                    <button
                      type="button"
                      onClick={handleCopyAffCode}
                      className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#111] bg-white px-3 py-0.5 font-mono text-xs font-black transition hover:bg-neutral-100"
                    >
                      <span>好友邀请码：{receipt.affCode}</span>
                      {copiedCode ? (
                        <Check size={13} className="text-emerald-600" />
                      ) : (
                        <Copy size={13} />
                      )}
                    </button>
                  ) : null}
                </div>

                <h2 className="mt-4 !text-2xl leading-tight font-black sm:!text-3xl">
                  {receipt.affCode
                    ? '凭好友邀请码注册，立领 300 积分开写'
                    : '免梯子直连 Codex，打印你的专属算力小票'}
                </h2>

                <p className="mt-2.5 text-sm leading-relaxed font-medium text-neutral-800">
                  {receipt.affCode
                    ? '已自动为你锁定好友邀请资格：注册立得 300 积分（约官价 ¥15 一杯奶茶算力），装好反基米桌面启动器免配 API Key、免折腾代理，登录即开写。'
                    : '反基米桌面启动器支持 Windows & macOS，一键安装并自动配置最新 Codex 桌面版，实时统计消耗并打印会员专属热敏算力小票。'}
                </p>

                <div className="mt-5 flex flex-col gap-3">
                  {user ? (
                    <Link to="/dashboard" className="mp-btn mp-ink-btn mp-wide">
                      <LayoutDashboard size={19} strokeWidth={2.6} />
                      进入反基米控制台
                    </Link>
                  ) : receipt.affCode && registerEnabled ? (
                    <a href={signUpHref} className="mp-btn mp-ink-btn mp-wide">
                      <Gift size={19} strokeWidth={2.6} />
                      用邀请码免费注册 · 立领 300 积分
                      <ArrowRight size={18} strokeWidth={2.8} />
                    </a>
                  ) : (
                    <Link to="/" className="mp-btn mp-ink-btn mp-wide">
                      <Home size={19} strokeWidth={2.6} />
                      一键进入反基米官网主页
                      <ArrowRight size={18} strokeWidth={2.8} />
                    </Link>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <Link to={'/download' as never} className="mp-btn mp-sm mp-white">
                      <Download size={16} strokeWidth={2.6} />
                      下载桌面启动器
                    </Link>
                    <Link to="/" className="mp-btn mp-sm mp-white">
                      <Home size={16} strokeWidth={2.6} />
                      逛逛官网主页
                    </Link>
                  </div>
                </div>
              </section>

              <section className="mp-card p-5">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#111] bg-[#ff7eb6]">
                    <Sparkles size={19} strokeWidth={2.5} />
                  </span>
                  <div className="space-y-1">
                    <div className="text-sm font-black">
                      晒热敏算力小票，每周再领 +300 积分
                    </div>
                    <p className="text-xs leading-relaxed text-neutral-600">
                      下载反基米桌面启动器后，进入「消耗统计」即可随时打出同款热敏算力小票；开启底部「分享码」晒到宿舍群 / 朋友圈 / 小红书，好友扫码注册立领 300 积分，首充你最高再赚 2,600 积分 + 成长值免费冲会员！
                    </p>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      <footer className="mp-foot">
        <div className="mp-wrap">反基米 AntiGemini</div>
      </footer>
    </div>
  )
}
