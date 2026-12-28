export const CAT_BODY =
  'M44 306C44 250 48 176 62 100C66 76 90 69 108 86L190 160C232 151 280 151 322 160L352 128C360 119 373 117 383 123L486 186C500 195 497 214 481 218L452 225C463 251 468 279 468 306C468 396 376 446 256 446C136 446 44 396 44 306Z'
export const CAT_FACE =
  'M148.73 247.54L210.73 293.54A18 18 0 0 1 210.73 322.46L148.73 368.46A18 18 0 0 1 127.27 339.54L169.79 308.00L127.27 276.46A18 18 0 0 1 148.73 247.54ZM312 336H386A18 18 0 0 1 386 372H312A18 18 0 0 1 312 336Z'

export interface ReleasePlatformAsset {
  name: string
  size: number
  sizeLabel: string
  sha256: string | null
  url: string
}

export interface LatestReleaseInfo {
  tag: string
  version: string
  name: string
  publishedAt: string
  notes: string
  platforms: {
    'macos-arm': ReleasePlatformAsset | null
    'macos-intel': ReleasePlatformAsset | null
    windows: ReleasePlatformAsset | null
    'windows-arm'?: ReleasePlatformAsset | null
    linux: ReleasePlatformAsset | null
  }
}

export interface PromoFilmItem {
  id: string
  index: string
  title: string
  tagline: string
  duration: string
  videoUrl: string
  posterUrl: string
}

export const PRIMARY_PROD_ORIGIN = 'https://ai.antigemini.com'
export const BACKUP_PROD_ORIGIN = 'https://ai2.antigemini.com'
export const DOWNLOAD_CDN_ORIGIN = 'https://dl.antigemini.com'
export const OFFICIAL_QQ_GROUP = '369594750'
export const OFFICIAL_SUPPORT_WECHAT = 'cs2ch9'
export const SUPPORT_FEEDBACK_HINT = `如持续出现网络或服务异常，请加官方 QQ 群 ${OFFICIAL_QQ_GROUP} 反馈`

export interface AlternateNodeInfo {
  label: string
  shortLabel: string
  host: string
  origin: string
  href: string
}

// Only the two production sites share a gateway. Keep invitation codes
// without copying unrelated login or reset parameters to another origin.
export function getAlternateNodeInfo(loc?: {
  hostname: string
  pathname: string
  search: string
}): AlternateNodeInfo | null {
  const resolved = loc ?? (typeof window !== 'undefined' ? window.location : null)
  if (!resolved) return null
  const hostname = resolved.hostname.toLowerCase()
  if (hostname !== 'ai.antigemini.com' && hostname !== 'ai2.antigemini.com') {
    return null
  }
  const isBackup = hostname === 'ai2.antigemini.com'
  const origin = isBackup ? PRIMARY_PROD_ORIGIN : BACKUP_PROD_ORIGIN
  const url = new URL(origin)
  url.pathname = resolved.pathname || '/'
  const invite = new URLSearchParams(resolved.search).get('aff')
  if (invite) url.searchParams.set('aff', invite)
  return {
    label: isBackup ? '切换主线路 (ai.antigemini.com)' : '切换备用线路 (ai2.antigemini.com)',
    shortLabel: isBackup ? '主线路 (ai)' : '备用线路 (ai2)',
    host: url.hostname,
    origin,
    href: url.href,
  }
}

function installerPath(url: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return new URL(url).pathname
  }
  return url.startsWith('/') ? url : `/${url}`
}

/**
 * Resolves the primary accelerated installer URL via Tencent Cloud EdgeOne (dl.antigemini.com).
 * Keeps relative URLs on localhost/127.0.0.1 so local previews stay self-contained.
 */
export function buildAcceleratedDownloadUrl(
  assetUrl: string,
  hostname?: string,
): string {
  const cleanUrl = assetUrl.trim()
  if (!cleanUrl) return ''
  const host = (
    hostname ??
    (typeof window !== 'undefined' ? window.location.hostname : 'ai.antigemini.com')
  ).toLowerCase()
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
    return cleanUrl
  }
  const pathPart = installerPath(cleanUrl)
  return `${DOWNLOAD_CDN_ORIGIN}${pathPart}`
}

export function buildAlternateDownloadUrl(
  assetUrl: string,
  hostname?: string,
): string {
  const cleanUrl = assetUrl.trim()
  if (!cleanUrl) return ''
  const pathPart = installerPath(cleanUrl)
  const host =
    hostname ??
    (typeof window !== 'undefined' ? window.location.hostname : 'ai.antigemini.com')
  const altOrigin =
    host.toLowerCase() === 'ai2.antigemini.com'
      ? PRIMARY_PROD_ORIGIN
      : BACKUP_PROD_ORIGIN
  return `${altOrigin}${pathPart}`
}

export const DEFAULT_RELEASE: LatestReleaseInfo = {
  tag: '',
  version: '',
  name: 'Antigemini',
  publishedAt: '',
  notes: '内置一键启动 Codex、余额查看、自动登录与三网优选直连',
  platforms: {
    'macos-arm': {
      name: 'antigemini-darwin-arm64.dmg',
      size: 0,
      sizeLabel: '',
      sha256: null,
      url: '/downloads/latest/antigemini-darwin-arm64.dmg',
    },
    'macos-intel': {
      name: 'antigemini-darwin-amd64.dmg',
      size: 0,
      sizeLabel: '',
      sha256: null,
      url: '/downloads/latest/antigemini-darwin-amd64.dmg',
    },
    windows: {
      name: 'antigemini-windows-amd64-setup.exe',
      size: 0,
      sizeLabel: '',
      sha256: null,
      url: '/downloads/latest/antigemini-windows-amd64-setup.exe',
    },
    'windows-arm': {
      name: 'antigemini-windows-arm64-setup.exe',
      size: 0,
      sizeLabel: '',
      sha256: null,
      url: '/downloads/latest/antigemini-windows-arm64-setup.exe',
    },
    linux: null,
  },
}

export const PROMO_FILMS: PromoFilmItem[] = [
  {
    id: '01-seven-changes',
    index: '01',
    title: '你漏看了七处',
    tagline: '黏土微缩咖啡馆一镜到底，七处悄悄变化',
    duration: '0:49',
    videoUrl: '/media/films/01-seven-changes.mp4',
    posterUrl: '/media/films/01-seven-changes.jpg',
  },
  {
    id: '02-genius-hotel',
    index: '02',
    title: '天才旅馆',
    tagline: '150 BPM 圆舞曲微缩娃娃屋，音符驱动每个房间',
    duration: '1:01',
    videoUrl: '/media/films/02-genius-hotel.mp4',
    posterUrl: '/media/films/02-genius-hotel.jpg',
  },
  {
    id: '03-pay-per-word',
    index: '03',
    title: '按字收费的告白',
    tagline: '二维手绘校园爱情喜剧，别让计价器打断真心话',
    duration: '0:45',
    videoUrl: '/media/films/03-pay-per-word.mp4',
    posterUrl: '/media/films/03-pay-per-word.jpg',
  },
  {
    id: '04-museum-3026',
    index: '04',
    title: '3026 年博物馆',
    tagline: '千年后的白色展厅，陈列着昔日折腾环境的烦恼',
    duration: '0:48',
    videoUrl: '/media/films/04-museum-3026.mp4',
    posterUrl: '/media/films/04-museum-3026.jpg',
  },
  {
    id: '05-coin-epic',
    index: '05',
    title: '一枚硬币的史诗',
    tagline: '书桌多米诺一镜到底，旋转硬币串联整座纸墨城市',
    duration: '0:35',
    videoUrl: '/media/films/05-coin-epic.mp4',
    posterUrl: '/media/films/05-coin-epic.jpg',
  },
  {
    id: '06-lost-and-found',
    index: '06',
    title: '失物招领处',
    tagline: '水彩手绘失物罐子，把被环境吞掉的时间找回来',
    duration: '1:02',
    videoUrl: '/media/films/06-lost-and-found.mp4',
    posterUrl: '/media/films/06-lost-and-found.jpg',
  },
  {
    id: '07-do-not-login',
    index: '07',
    title: '请勿登录',
    tagline: '80 年代复古显像管安全警示片，按钮直接冲出屏幕',
    duration: '0:25',
    videoUrl: '/media/films/07-do-not-login.mp4',
    posterUrl: '/media/films/07-do-not-login.jpg',
  },
  {
    id: '08-it-knows-the-time',
    index: '08',
    title: '它知道现在几点',
    tagline: '深夜宿舍台灯亮起，赶课设的夜晚不再孤单',
    duration: '0:32',
    videoUrl: '/media/films/08-it-knows-the-time.mp4',
    posterUrl: '/media/films/08-it-knows-the-time.jpg',
  },
]

// Stable paths still work if metadata is unavailable. Only the mirror
// can tell us which version is really available for download.
let cachedRelease: LatestReleaseInfo | null = null
let refreshAt = 0

export async function fetchLatestRelease(): Promise<LatestReleaseInfo> {
  if (cachedRelease && Date.now() < refreshAt) return cachedRelease
  try {
    const res = await fetch('/downloads/latest.json', { signal: AbortSignal.timeout(6000) })
    if (!res.ok) return DEFAULT_RELEASE
    const data = (await res.json()) as Partial<LatestReleaseInfo>
    if (!data?.version || !data?.platforms || !Object.values(data.platforms).some((file) => file?.url)) return DEFAULT_RELEASE
    refreshAt = Date.now() + 60_000
    cachedRelease = {
      tag: String(data.tag || `launcher-v${data.version}`),
      version: String(data.version),
      name: String(data.name || `Antigemini v${data.version}`),
      publishedAt: String(data.publishedAt || ''),
      notes: String(data.notes || DEFAULT_RELEASE.notes),
      platforms: {
        'macos-arm': data.platforms['macos-arm'] ?? null,
        'macos-intel': data.platforms['macos-intel'] ?? null,
        windows: data.platforms.windows ?? null,
        'windows-arm': data.platforms['windows-arm'] ?? null,
        linux: data.platforms.linux ?? null,
      },
    }
    return cachedRelease
  } catch {
    return DEFAULT_RELEASE
  }
}

export function triggerFileDownload(url: string, fileName?: string) {
  const link = document.createElement('a')
  link.href = url
  if (fileName) link.download = fileName
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  window.setTimeout(() => link.remove(), 150)
}

/** 仅保存在内存中：从首页点下载跳到 /download 时记住已触发的版本，刷新 /download 不会重复触发 */
let pendingStartedKey: 'macos-arm' | 'macos-intel' | 'windows' | 'windows-arm' | null = null

export function setStartedInstaller(
  key: 'macos-arm' | 'macos-intel' | 'windows' | 'windows-arm' | null,
) {
  pendingStartedKey = key
}

export function getStartedInstaller() {
  return pendingStartedKey
}

export function quotaToPoints(quota: number, quotaPerUnit = 500000): number {
  if (!quota || quota <= 0) return 0
  const raw = (quota / (quotaPerUnit || 500000)) * 145
  if (raw > 0 && raw < 1) return Number(raw.toFixed(1))
  return Math.round(raw)
}
