import { afterEach, describe, expect, it, vi } from 'vitest'

import { DEFAULT_RELEASE, fetchLatestRelease, getAlternateNodeInfo } from '../assets'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('Switching gateways', () => {
  it.each(['test.antigemini.com', 'localhost', 'example.org'])(
    'keeps %s out of the production login flow',
    (hostname) => {
      expect(getAlternateNodeInfo({ hostname, pathname: '/sign-in', search: '?aff=A' })).toBeNull()
    },
  )

  it('keeps the invite code but drops other query parameters', () => {
    const alt = getAlternateNodeInfo({
      hostname: 'ai.antigemini.com',
      pathname: '/sign-in',
      search: '?code=private&aff=AB%2BC&state=secret&redirect=/wallet',
    })
    expect(alt?.href).toBe('https://ai2.antigemini.com/sign-in?aff=AB%2BC')
  })
})

describe('Installer metadata', () => {
  it('keeps stable download paths without claiming a version when the manifest fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const release = await fetchLatestRelease()
    expect(release.version).toBe('')
    expect(release.platforms.windows?.sizeLabel).toBe('')
    expect(release.platforms.windows?.url).toBe('/downloads/latest/antigemini-windows-amd64-setup.exe')
  })

  it('does not pin a stale version for the entire browser session', async () => {
    vi.useFakeTimers()
    const manifest = (version: string) => Response.json({ ...DEFAULT_RELEASE, version })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(manifest('0.2.2')).mockResolvedValueOnce(manifest('0.2.4')))
    expect((await fetchLatestRelease()).version).toBe('0.2.2')
    vi.advanceTimersByTime(301_000)
    expect((await fetchLatestRelease()).version).toBe('0.2.4')
  })
})
