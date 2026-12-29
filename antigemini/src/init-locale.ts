/**
 * Default first-time visitors to Simplified Chinese (`zhCN`) before upstream i18n
 * runs `LanguageDetector` (`order: ['localStorage', 'navigator']`).
 * If a visitor manually switches language via the LanguageSwitcher, their chosen
 * `i18nextLng` value in `localStorage` is always preserved.
 */
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    if (!window.localStorage.getItem('i18nextLng')) {
      window.localStorage.setItem('i18nextLng', 'zhCN')
    }
  }
} catch {
  // Ignore storage access failures in restricted/private contexts
}
