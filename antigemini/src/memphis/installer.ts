import { useEffect, useState } from 'react'
import type { LatestReleaseInfo } from './assets'

export type InstallerKey = 'macos-arm' | 'macos-intel' | 'windows' | 'windows-arm'
export type Device = 'mac' | 'windows' | 'phone' | 'other'

export const INSTALLER_LABEL: Record<InstallerKey, { os: string; chip: string }> = {
  'macos-arm': { os: 'Mac', chip: 'Apple 芯片' },
  'macos-intel': { os: 'Mac', chip: 'Intel 芯片' },
  windows: { os: 'Windows', chip: '10 / 11 通用' },
  'windows-arm': { os: 'Windows', chip: 'ARM 设备' },
}

export const getInstaller = (release: LatestReleaseInfo, key: InstallerKey) =>
  release.platforms[key] ?? null

export function detectDevice(): Device {
  if (typeof navigator === 'undefined') return 'mac'
  const ua = navigator.userAgent.toLowerCase()
  if (
    /iphone|ipad|ipod|android|mobile|harmony/.test(ua) ||
    (ua.includes('mac') && navigator.maxTouchPoints > 1)
  ) {
    return 'phone'
  }
  if (ua.includes('win')) return 'windows'
  if (ua.includes('mac')) return 'mac'
  return 'other'
}

interface UAData {
  getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }>
}

export function useInstaller() {
  const [device] = useState(detectDevice)
  const [key, setKey] = useState<InstallerKey>(
    device === 'windows' ? 'windows' : 'macos-arm',
  )
  useEffect(() => {
    const data = (navigator as Navigator & { userAgentData?: UAData }).userAgentData
    let live = true
    data
      ?.getHighEntropyValues?.(['architecture'])
      .then(({ architecture }) => {
        if (!live) return
        if (device === 'mac' && architecture === 'x86') setKey('macos-intel')
        if (device === 'windows' && architecture === 'arm') setKey('windows-arm')
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [device])
  return { device, key }
}
