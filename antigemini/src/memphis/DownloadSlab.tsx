import { useState } from 'react'
import { Copy, Download } from 'lucide-react'
import type { LatestReleaseInfo } from './assets'
import { Cat } from './Cat'
import { getInstaller, INSTALLER_LABEL, type Device, type InstallerKey } from './installer'

const TITLE: Record<Device, string> = {
  mac: '认出来了，你用 Mac',
  windows: '认出来了，你用 Windows',
  phone: '请在电脑上安装',
  other: '挑你的电脑，直接装',
}

interface Props {
  still: boolean
  release: LatestReleaseInfo
  device: Device
  installer: InstallerKey
  onDownload: (key: InstallerKey) => void
  onCopySite: () => void
}

/** 首页最显眼的一块：认出系统，只给一个大按钮。鼠标靠近时猫从箱子里钻出来 */
export function DownloadSlab({ still, release, device, installer, onDownload, onCopySite }: Props) {
  const [open, setOpen] = useState(false)
  const asset = getInstaller(release, installer)
  const label = INSTALLER_LABEL[installer]
  const onMac = installer.startsWith('macos')

  const big = (key: InstallerKey, cls: string) => (
    <button type="button" className={`mp-btn mp-huge ${cls}`} onClick={() => onDownload(key)}>
      <Download size={34} strokeWidth={3} className="mp-dl-icon" />
      <span><b>下载 {INSTALLER_LABEL[key].os} 版</b><small>{INSTALLER_LABEL[key].chip}{getInstaller(release, key)?.sizeLabel && `，${getInstaller(release, key)?.sizeLabel}`}</small></span>
    </button>
  )

  return (
    <div className="mp-slab" data-open={open || undefined} onPointerEnter={() => setOpen(true)} onPointerLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
      <div className="mp-slab-copy">
        <h2>{TITLE[device]}</h2>
        <p>反基米启动器{release.version && ` v${release.version}`}，登录后自动配好，打开就能写。</p>
        {device === 'phone' && (
          <button type="button" className="mp-btn mp-huge mp-yellow" onClick={onCopySite}>
            <Copy size={30} strokeWidth={3} />
            <span><b>复制网址</b><small>发到电脑上打开</small></span>
          </button>
        )}
        {device === 'other' && (
          <div className="mp-two">{big('macos-arm', 'mp-yellow')}{big('windows', 'mp-white')}</div>
        )}
        {(device === 'mac' || device === 'windows') && (
          <>
            {big(installer, 'mp-yellow')}
            <p className="mp-alt">
              不是这台电脑？
              <button type="button" onClick={() => onDownload(onMac ? 'windows' : 'macos-arm')}>下载 {onMac ? 'Windows' : 'Mac'} 版</button>
            </p>
          </>
        )}
        {!asset && device !== 'phone' && <p role="status">{label.os} 安装包正在更新，请稍后再试。</p>}
      </div>
      <svg viewBox="0 -60 420 440" className="mp-box" aria-hidden="true">
        <path d="M70 190L20 128 146 150zM350 190L400 128 274 150z" className="mp-flap" />
        <path d="M70 170h280v60H70z" fill="#0E7F75" stroke="#111" strokeWidth="6" />
        <g className="mp-box-cat"><g transform="translate(75 34) scale(.53)"><Cat still={still} cycle mood={open ? 'squeeze' : undefined} /></g></g>
        <path d="M82 200h280v170H82z" fill="#111" />
        <path d="M70 190h280v170H70z" fill="#22C3B5" stroke="#111" strokeWidth="6" strokeLinejoin="round" />
        <path d="M190 190h40v170h-40z" fill="#FFD23F" stroke="#111" strokeWidth="5" />
        <path d="M96 320h52M96 336h34" stroke="#111" strokeWidth="6" strokeLinecap="round" />
        <path d="M292 292v36m-15-14l15 16 15-16" fill="none" stroke="#111" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}
