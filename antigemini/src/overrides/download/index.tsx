import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Download, LayoutDashboard, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { useAuthStore } from '@/stores/auth-store'

import {
  buildAcceleratedDownloadUrl,
  buildAlternateDownloadUrl,
  DEFAULT_RELEASE,
  fetchLatestRelease,
  getAlternateNodeInfo,
  getStartedInstaller,
  PROMO_FILMS,
  setStartedInstaller,
  triggerFileDownload,
  type LatestReleaseInfo,
} from '../../memphis/assets'
import { BrandLogo } from '../../memphis/BrandLogo'
import { Cat } from '../../memphis/Cat'
import { BurstLayer, ConfettiField } from '../../memphis/Confetti'
import { InstallLoop } from '../../memphis/InstallLoop'
import {
  getInstaller,
  INSTALLER_LABEL,
  useInstaller,
  type InstallerKey,
} from '../../memphis/installer'
import '../../memphis/memphis.css'

const GUIDE = {
  mac: ['双击下载好的安装包', '把反基米拖进「应用程序」', '打开，登录账号就能用'],
  windows: ['双击下载好的安装程序', '跟着提示点到装完', '打开，登录账号就能用'],
}

function Films({ still }: { still: boolean }) {
  const [film, setFilm] = useState(PROMO_FILMS[0])
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const screen = useRef<HTMLDivElement>(null)

  const play = (next: typeof film) => {
    setFilm(next)
    setFailed(false)
    setPlaying(true)
    const top = screen.current?.getBoundingClientRect().top ?? 0
    if (top < 0) {
      screen.current?.scrollIntoView({
        block: 'center',
        behavior: still ? 'auto' : 'smooth',
      })
    }
  }

  return (
    <section className="mp-wrap mp-sec" id="films">
      <h2>等的时候，看个片？</h2>
      <div className="mp-cinema">
        <svg viewBox="20 40 480 460" className="mp-cinema-cat" aria-hidden="true">
          <Cat still={still} mood={playing ? 'smile' : undefined} />
        </svg>
        <div className="mp-screen" ref={screen}>
          {playing && !failed ? (
            <video
              key={film.id}
              src={film.videoUrl}
              poster={film.posterUrl}
              controls
              autoPlay
              playsInline
              onError={() => setFailed(true)}
            />
          ) : (
            <button
              type="button"
              onClick={() => play(film)}
              aria-label={`播放《${film.title}》`}
            >
              <img src={film.posterUrl} alt="" />
              <span className="mp-play">
                <Play size={42} fill="currentColor" />
              </span>
            </button>
          )}
        </div>
        <p className="mp-caption" aria-live="polite">
          <b>{film.title}</b>
          {failed ? '这支片子没加载出来，点画面重试，或者换一支。' : film.tagline}
        </p>
      </div>
      <ul className="mp-films">
        {PROMO_FILMS.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              aria-pressed={f.id === film.id}
              onClick={() => play(f)}
            >
              <img src={f.posterUrl} alt="" loading="lazy" />
              <span>
                <b>{f.title}</b>
                <small>{f.duration}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function DownloadPageRoute() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.auth.user)
  const [still, setStill] = useState(false)
  const [release, setRelease] = useState<LatestReleaseInfo>(DEFAULT_RELEASE)
  const [started, setStarted] = useState<InstallerKey | null>(() => getStartedInstaller())
  const { device, key: detected } = useInstaller()

  useEffect(() => {
    setStill(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    )
    let active = true
    void fetchLatestRelease()
      .then((rel) => {
        if (active) setRelease(rel)
      })
      .catch(() => {
        if (active) setRelease(DEFAULT_RELEASE)
      })
    const prevTitle = document.title
    document.title = '下载反基米启动器'
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    return () => {
      active = false
      document.title = prevTitle
    }
  }, [])

  const key = started ?? detected
  const mac = key.startsWith('macos')
  const asset = getInstaller(release, key)
  const label = INSTALLER_LABEL[key]
  const others = (
    ['macos-arm', 'windows', 'macos-intel', 'windows-arm'] as InstallerKey[]
  ).filter((k) => k !== key && getInstaller(release, k))
  const altNode = getAlternateNodeInfo()
  const downloadNode = altNode?.shortLabel ?? '备用线路 (ai2)'

  const handleDownload = (targetKey: InstallerKey, useAlternateNode = false) => {
    const targetAsset = getInstaller(release, targetKey)
    if (!targetAsset) {
      toast.error(`${INSTALLER_LABEL[targetKey].os} 安装包正在更新，请稍后再试`)
      return
    }
    const targetUrl = useAlternateNode
      ? buildAlternateDownloadUrl(targetAsset.url)
      : buildAcceleratedDownloadUrl(targetAsset.url)
    triggerFileDownload(targetUrl, targetAsset.name)
    setStartedInstaller(targetKey)
    setStarted(targetKey)
    toast.success(
      useAlternateNode
        ? `已切换${downloadNode}，正在下载 ${INSTALLER_LABEL[targetKey].os} 版反基米启动器`
        : `正在通过高速节点下载 ${INSTALLER_LABEL[targetKey].os} 版反基米启动器`,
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
            {user && (
              <Link to="/dashboard" className="mp-btn mp-sm mp-pink">
                <LayoutDashboard size={15} strokeWidth={2.6} />
                控制台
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
      <main>
        <section className="mp-wrap mp-dl">
          <div>
            <h1>{started ? '开始下载啦' : '下载启动器'}</h1>
            <p className="mp-dl-file">
              {started && '看一眼浏览器的下载栏。'}
              {!started && device !== 'phone' && '点一下按钮就开始。'}
              {label.os} 版，{label.chip}
              {release.version && ` · v${release.version}`}
              {asset?.sizeLabel && `，${asset.sizeLabel}`}
            </p>
            {device === 'phone' && !started && (
              <p className="mp-dl-file">手机上装不了，请在电脑上打开这个页面。</p>
            )}
            <div className="mp-row" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`mp-btn ${started ? 'mp-white' : 'mp-yellow'}`}
                disabled={!asset}
                onClick={() => handleDownload(key)}
              >
                <Download size={19} strokeWidth={2.8} />
                {started ? '没反应？再下一次' : `下载 ${label.os} 版`}
              </button>
              <button
                type="button"
                className="mp-btn mp-sm mp-white"
                disabled={!asset}
                onClick={() => handleDownload(key, true)}
              >
                下载慢？换{downloadNode} 下载
              </button>
            </div>
            <p className="mp-others">
              其他版本
              {others.map((k) => (
                <button key={k} type="button" onClick={() => handleDownload(k)}>
                  {INSTALLER_LABEL[k].os}（{INSTALLER_LABEL[k].chip}）
                </button>
              ))}
            </p>
          </div>
          <div className="mp-card mp-pad mp-guide">
            <InstallLoop key={String(mac)} mac={mac} still={still} />
            <ol>
              {GUIDE[mac ? 'mac' : 'windows'].map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>
        </section>
        <Films still={still} />
      </main>
      <footer className="mp-foot">
        <div className="mp-wrap mp-foot-in">
          <span>反基米 AntiGemini</span>
          {altNode && (
            <a
              href={altNode.href}
              rel="noopener noreferrer"
              style={{ textDecoration: 'underline', fontWeight: 700 }}
            >
              访问慢/打不开？{altNode.label}
            </a>
          )}
        </div>
      </footer>
    </div>
  )
}
