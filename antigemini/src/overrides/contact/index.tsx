import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  LayoutDashboard,
  MessageCircle,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { useAuthStore } from '@/stores/auth-store'

import qqGroupQrUrl from '../../assets/contact-qq-qr.jpg'
import wechatSupportQrUrl from '../../assets/contact-wechat-qr.jpg'
import {
  getAlternateNodeInfo,
  OFFICIAL_QQ_GROUP,
  OFFICIAL_SUPPORT_WECHAT,
} from '../../memphis/assets'
import { BrandLogo } from '../../memphis/BrandLogo'
import { Cat } from '../../memphis/Cat'
import { BurstLayer, ConfettiField } from '../../memphis/Confetti'
import '../../memphis/memphis.css'

const SELF_CHECK_ITEMS = [
  {
    title: 'Codex 提示连不上或持续重连',
    detail:
      '先在反基米启动器中点击「一键修复」，会自动检测并切换可用中转线路；若仍报错，请将 Codex 里的完整报错文案发至 QQ 群。',
  },
  {
    title: '网页打开缓慢或接口异常',
    detail:
      '可先强刷页面或切换备用线路（ai2.antigemini.com）重试；若持续出现 5xx 或网络超时，欢迎在群内附上时间与截图。',
  },
  {
    title: '反馈时建议附带的信息',
    detail:
      '报错截图或原文、发生时间、当前网络环境（校园网 / 家庭宽带 / 是否开启代理）以及启动器版本号，能帮我们最快定位。',
  },
] as const

export function ContactPageRoute() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.auth.user)
  const [still, setStill] = useState(false)
  const altNode = getAlternateNodeInfo()

  const { copiedText: copiedQq, copyToClipboard: copyQq } = useCopyToClipboard({
    successMessage: `已复制 QQ 群号 ${OFFICIAL_QQ_GROUP}，打开 QQ 搜群即可加入`,
    errorMessage: `请手动复制 QQ 群号：${OFFICIAL_QQ_GROUP}`,
  })
  const { copiedText: copiedWechat, copyToClipboard: copyWechat } =
    useCopyToClipboard({
      successMessage: `已复制客服微信号 ${OFFICIAL_SUPPORT_WECHAT}`,
      errorMessage: `请手动复制微信号：${OFFICIAL_SUPPORT_WECHAT}`,
    })

  useEffect(() => {
    setStill(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    )
    const prevTitle = document.title
    document.title = '联系与技术支持 · 反基米 AntiGemini'
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    return () => {
      document.title = prevTitle
    }
  }, [])

  const qqCopied = copiedQq === OFFICIAL_QQ_GROUP
  const wechatCopied = copiedWechat === OFFICIAL_SUPPORT_WECHAT

  return (
    <div className={`mp ${still ? 'mp-still' : ''}`}>
      <ConfettiField still={still} />
      <BurstLayer still={still} />

      <header className="mp-nav">
        <div className="mp-nav-in">
          <Link to="/" aria-label="反基米首页">
            <BrandLogo tone="light" className="h-9 w-auto" />
          </Link>
          <nav className="mp-links" aria-label="页面导航">
            <Link to="/">首页</Link>
            <Link to={'/download' as never}>下载启动器</Link>
            <Link to="/pricing">模型价格</Link>
            <Link to={'/contact' as never} aria-current="page">
              联系我们
            </Link>
          </nav>
          <div className="mp-row">
            {user ? (
              <Link to="/dashboard" className="mp-btn mp-sm mp-pink">
                <LayoutDashboard size={15} strokeWidth={2.6} />
                控制台
              </Link>
            ) : (
              <Link to="/sign-in" className="mp-text-btn">
                登录
              </Link>
            )}
            <button
              type="button"
              className="mp-btn mp-sm mp-white"
              onClick={() => void navigate({ to: '/' })}
            >
              <ArrowLeft size={16} strokeWidth={3} />
              回首页
            </button>
          </div>
        </div>
      </header>

      <main className="mp-wrap pb-8 pt-12 sm:pt-16">
        <section className="max-w-2xl">
          <p className="inline-block rounded-full border-2 border-[#111] bg-white px-3.5 py-1 text-xs font-bold tracking-wide">
            OFFICIAL SUPPORT
          </p>
          <h1 className="mt-4 !text-4xl leading-tight sm:!text-5xl">
            联系与技术支持
          </h1>
          <p className="mt-4 inline-block bg-[#fdf6ec] text-base leading-relaxed text-neutral-700 shadow-[0_0_0_8px_#fdf6ec] sm:text-lg">
            安装配置、Codex 连接排障、线路异常反馈或充值咨询，都可以通过以下官方渠道联系我们。
          </p>
        </section>

        <section
          aria-label="官方联系方式"
          className="mt-10 grid gap-6 md:grid-cols-2"
        >
          <article className="mp-card mp-pad flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-3">
                <span className="inline-flex size-11 items-center justify-center rounded-xl border-2 border-[#111] bg-[#fff9db]">
                  <Users size={20} strokeWidth={2.4} aria-hidden="true" />
                </span>
                <h2 className="!text-xl leading-snug">官方用户交流 QQ 群</h2>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-neutral-700">
                日常使用交流与问题反馈主渠道。遇到启动器安装报错、Codex
                连接超时、模型异常或节点波动，优先在群里反馈，处理最快。
              </p>

              <div className="mt-5 flex flex-col items-center gap-4 rounded-xl border-2 border-[#111] bg-[#fdf6ec] p-4 sm:flex-row sm:items-center">
                <div className="flex shrink-0 flex-col items-center gap-1.5">
                  <div className="overflow-hidden rounded-xl border-2 border-[#111] bg-[#212121] p-1.5 shadow-[3px_3px_0_#111]">
                    <img
                      src={qqGroupQrUrl}
                      alt={`反基米官方 QQ 群 ${OFFICIAL_QQ_GROUP} 二维码`}
                      className="size-36 rounded-lg object-contain"
                      loading="eager"
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-neutral-600">
                    手机 QQ 扫码入群
                  </span>
                </div>

                <div className="flex flex-1 flex-col items-center gap-3 sm:items-start">
                  <div className="text-center sm:text-left">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      QQ 群号
                    </div>
                    <div className="mt-0.5 select-all font-mono text-2xl font-black tracking-wider text-[#111]">
                      {OFFICIAL_QQ_GROUP}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="mp-btn mp-sm mp-yellow"
                    onClick={() => void copyQq(OFFICIAL_QQ_GROUP)}
                    aria-label={`复制官方 QQ 群号 ${OFFICIAL_QQ_GROUP}`}
                  >
                    {qqCopied ? (
                      <Check size={15} strokeWidth={2.8} aria-hidden="true" />
                    ) : (
                      <Copy size={15} strokeWidth={2.5} aria-hidden="true" />
                    )}
                    <span>{qqCopied ? '已复制群号' : '复制群号'}</span>
                  </button>
                </div>
              </div>
            </div>
          </article>

          <article className="mp-card mp-pad flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-3">
                <span className="inline-flex size-11 items-center justify-center rounded-xl border-2 border-[#111] bg-[#e6fcf5]">
                  <MessageCircle
                    size={20}
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                </span>
                <h2 className="!text-xl leading-snug">人工微信客服</h2>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-neutral-700">
                遇到订单、兑换码与账号额度相关的私密问题，可添加官方微信一对一处理。
              </p>

              <div className="mt-5 flex flex-col items-center gap-4 rounded-xl border-2 border-[#111] bg-[#fdf6ec] p-4 sm:flex-row sm:items-center">
                <div className="flex shrink-0 flex-col items-center gap-1.5">
                  <div className="overflow-hidden rounded-xl border-2 border-[#111] bg-white p-1.5 shadow-[3px_3px_0_#111]">
                    <img
                      src={wechatSupportQrUrl}
                      alt={`反基米客服微信 ${OFFICIAL_SUPPORT_WECHAT} 二维码`}
                      className="size-36 rounded-lg object-contain"
                      loading="eager"
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-neutral-600">
                    手机微信扫码添加
                  </span>
                </div>

                <div className="flex flex-1 flex-col items-center gap-3 sm:items-start">
                  <div className="text-center sm:text-left">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      客服微信号
                    </div>
                    <div className="mt-0.5 select-all font-mono text-2xl font-black tracking-wide text-[#111]">
                      {OFFICIAL_SUPPORT_WECHAT}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="mp-btn mp-sm mp-white"
                    onClick={() => void copyWechat(OFFICIAL_SUPPORT_WECHAT)}
                    aria-label={`复制客服微信号 ${OFFICIAL_SUPPORT_WECHAT}`}
                  >
                    {wechatCopied ? (
                      <Check size={15} strokeWidth={2.8} aria-hidden="true" />
                    ) : (
                      <Copy size={15} strokeWidth={2.5} aria-hidden="true" />
                    )}
                    <span>{wechatCopied ? '已复制微信' : '复制微信号'}</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        </section>

        <section
          aria-label="常见问题自查与反馈指引"
          className="mp-card mp-pad mt-8"
        >
          <div className="flex items-center gap-2.5">
            <Wrench size={18} strokeWidth={2.5} aria-hidden="true" />
            <h2 className="!text-xl leading-snug">反馈前自查，问题解决更快</h2>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {SELF_CHECK_ITEMS.map((item, idx) => (
              <div
                key={item.title}
                className="rounded-xl border-2 border-neutral-900/15 bg-[#fdf6ec]/70 p-4"
              >
                <div className="flex items-center gap-2">
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-[#111] bg-white text-xs font-black">
                    {idx + 1}
                  </span>
                  <h3 className="!text-sm font-extrabold leading-snug">
                    {item.title}
                  </h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-neutral-700">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-neutral-200 pt-5">
            <Link to={'/download' as never} className="mp-btn mp-sm mp-white">
              <Download size={15} strokeWidth={2.5} aria-hidden="true" />
              下载 / 更新启动器
            </Link>
            <Link to="/wallet" className="mp-btn mp-sm mp-white">
              <Wallet size={15} strokeWidth={2.5} aria-hidden="true" />
              钱包与充值
            </Link>
            {altNode && (
              <a
                href={altNode.href}
                rel="noopener noreferrer"
                className="mp-text-btn ml-auto text-sm underline underline-offset-4"
              >
                {altNode.label}
              </a>
            )}
          </div>
        </section>
      </main>

      <footer className="mp-foot mp-foot-has-cat">
        <div className="mp-wrap mp-foot-in">
          <span>反基米 AntiGemini</span>
          <Link to="/" style={{ textDecoration: 'underline', fontWeight: 700 }}>
            返回首页
          </Link>
          {altNode && (
            <a
              href={altNode.href}
              rel="noopener noreferrer"
              style={{ textDecoration: 'underline', fontWeight: 700 }}
            >
              打不开/卡顿？{altNode.label}
            </a>
          )}
        </div>
        <svg viewBox="20 40 510 300" className="mp-foot-cat" aria-hidden="true">
          <Cat still={still} cycle paws={false} />
        </svg>
      </footer>
    </div>
  )
}
