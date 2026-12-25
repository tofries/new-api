/**
 * AntiGemini brand defaults overriding upstream New-API constants.
 * Prevents any fallback flicker to "New API" or the upstream `/logo.png` icon.
 */

export const DEFAULT_SYSTEM_NAME = '反基米 AntiGemini'
export const DEFAULT_LOGO = '/brand/app-icon.svg'

export const STORAGE_KEYS = {
  SYSTEM_NAME: 'system_name',
  LOGO: 'logo',
  FOOTER_HTML: 'footer_html',
} as const
