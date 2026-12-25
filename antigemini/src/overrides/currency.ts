import {
  useSystemConfigStore,
  DEFAULT_CURRENCY_CONFIG,
  type CurrencyConfig,
  type CurrencyDisplayType,
} from '@/stores/system-config-store'

import { POINTS_PER_USD } from '../memphis/membership'

export interface CurrencyFormatOptions {
  /** Fraction digits to use when |value| >= 1 */
  digitsLarge?: number
  /** Fraction digits to use when |value| < 1 */
  digitsSmall?: number
  /** Whether to abbreviate thousands with k suffix */
  abbreviate?: boolean
  /** Minimal absolute value to display when rounding would produce zero */
  minimumNonZero?: number
  /**
   * Use locale-aware compact notation for large values (e.g. "28万 积分").
   */
  compact?: boolean
  /** Whether to include the currency/unit symbol. */
  showSymbol?: boolean
  /** Locale used for number formatting (defaults to the runtime locale) */
  locale?: Intl.LocalesArgument | undefined
}

type ResolvedCurrencyFormatOptions = Omit<
  Required<CurrencyFormatOptions>,
  'locale'
> & {
  locale: Intl.LocalesArgument | undefined
}

type DisplayMeta =
  | {
      kind: 'currency'
      symbol: string
      currencyCode: string
      exchangeRate: number
    }
  | {
      kind: 'custom'
      symbol: string
      exchangeRate: number
    }
  | {
      kind: 'tokens'
      /** Number of tokens per USD */
      quotaPerUnit: number
    }

const POINTS_SYMBOL = '积分'

const POINTS_DISPLAY_META: DisplayMeta = {
  kind: 'custom',
  symbol: POINTS_SYMBOL,
  exchangeRate: POINTS_PER_USD,
}

const USD_BILLING_META: DisplayMeta = {
  kind: 'currency',
  symbol: '$',
  currencyCode: 'USD',
  exchangeRate: 1,
}

const DEFAULT_FORMAT_OPTIONS: ResolvedCurrencyFormatOptions = {
  digitsLarge: 2,
  digitsSmall: 4,
  abbreviate: true,
  minimumNonZero: 0,
  compact: false,
  showSymbol: true,
  locale: undefined,
}

const DISPLAY_TYPE_VALUES = ['USD', 'CNY', 'TOKENS', 'CUSTOM'] as const
type DisplayTypeLiteral = (typeof DISPLAY_TYPE_VALUES)[number]

export function isCurrencyDisplayType(
  value: unknown,
): value is CurrencyDisplayType {
  return (
    typeof value === 'string' &&
    DISPLAY_TYPE_VALUES.includes(value as DisplayTypeLiteral)
  )
}

export function parseCurrencyDisplayType(
  value: unknown,
  fallback: CurrencyDisplayType = 'USD',
): CurrencyDisplayType {
  return isCurrencyDisplayType(value) ? value : fallback
}

function getConfig(): CurrencyConfig {
  const { config } = useSystemConfigStore.getState()
  const currency = config?.currency ?? DEFAULT_CURRENCY_CONFIG
  return {
    ...DEFAULT_CURRENCY_CONFIG,
    ...currency,
    quotaPerUnit:
      currency?.quotaPerUnit && currency.quotaPerUnit > 0
        ? currency.quotaPerUnit
        : DEFAULT_CURRENCY_CONFIG.quotaPerUnit,
    usdExchangeRate:
      currency?.usdExchangeRate && currency.usdExchangeRate > 0
        ? currency.usdExchangeRate
        : DEFAULT_CURRENCY_CONFIG.usdExchangeRate,
    customCurrencyExchangeRate:
      currency?.customCurrencyExchangeRate &&
      currency.customCurrencyExchangeRate > 0
        ? currency.customCurrencyExchangeRate
        : DEFAULT_CURRENCY_CONFIG.customCurrencyExchangeRate,
    customCurrencySymbol:
      currency?.customCurrencySymbol?.trim() ||
      DEFAULT_CURRENCY_CONFIG.customCurrencySymbol,
  }
}

function getLocalBillingMeta(config: CurrencyConfig): DisplayMeta {
  if (config.quotaDisplayType === 'CNY') {
    return {
      kind: 'currency',
      symbol: '¥',
      currencyCode: 'CNY',
      exchangeRate: config.usdExchangeRate,
    }
  }
  return USD_BILLING_META
}

function mergeOptions(
  options?: CurrencyFormatOptions,
): ResolvedCurrencyFormatOptions {
  if (!options) return DEFAULT_FORMAT_OPTIONS
  return {
    digitsLarge: options.digitsLarge ?? DEFAULT_FORMAT_OPTIONS.digitsLarge,
    digitsSmall: options.digitsSmall ?? DEFAULT_FORMAT_OPTIONS.digitsSmall,
    abbreviate: options.abbreviate ?? DEFAULT_FORMAT_OPTIONS.abbreviate,
    minimumNonZero:
      options.minimumNonZero ?? DEFAULT_FORMAT_OPTIONS.minimumNonZero,
    compact: options.compact ?? DEFAULT_FORMAT_OPTIONS.compact,
    showSymbol: options.showSymbol ?? DEFAULT_FORMAT_OPTIONS.showSymbol,
    locale: options.locale ?? DEFAULT_FORMAT_OPTIONS.locale,
  }
}

function getFractionDigits(
  value: number,
  digitsLarge: number,
  digitsSmall: number,
): number {
  return Math.abs(value) >= 1 ? digitsLarge : digitsSmall
}

export function getCurrencyFractionDigits(
  value: number,
  options?: CurrencyFormatOptions,
): number {
  const merged = mergeOptions(options)
  const digitsLarge = Math.min(merged.digitsLarge, 2)
  const digitsSmall = Math.min(merged.digitsSmall, 4)
  return getFractionDigits(value, digitsLarge, digitsSmall)
}

function adjustForMinimum(
  value: number,
  digits: number,
  minimumNonZero: number,
): number {
  if (value === 0) return value
  const threshold = minimumNonZero > 0 ? minimumNonZero : Math.pow(10, -digits)
  const abs = Math.abs(value)
  if (abs > 0 && abs < threshold) {
    return value > 0 ? threshold : -threshold
  }
  return value
}

function formatPointsValue(
  points: number,
  options: ResolvedCurrencyFormatOptions,
): string {
  const normalized = Math.abs(points) < 1e-12 ? 0 : points
  const digitsLarge = Math.min(Math.max(0, options.digitsLarge), 2)
  const digitsSmall = Math.min(Math.max(0, options.digitsSmall), 4)
  const digits = getFractionDigits(normalized, digitsLarge, digitsSmall)
  const adjustedValue = adjustForMinimum(
    normalized,
    digits,
    options.minimumNonZero,
  )

  const decimal = new Intl.NumberFormat(options.locale, {
    notation: options.compact ? 'compact' : 'standard',
    minimumFractionDigits: 0,
    maximumFractionDigits: options.compact ? 1 : digits,
  }).format(adjustedValue)

  return options.showSymbol ? `${decimal} ${POINTS_SYMBOL}` : decimal
}

function formatRealCurrencyValue(
  value: number,
  options: ResolvedCurrencyFormatOptions,
  meta: Extract<DisplayMeta, { kind: 'currency' }>,
): string {
  const digits = getFractionDigits(
    value,
    options.digitsLarge,
    options.digitsSmall,
  )
  const adjustedValue = adjustForMinimum(value, digits, options.minimumNonZero)

  if (!options.showSymbol) {
    return new Intl.NumberFormat(options.locale, {
      notation: options.compact ? 'compact' : 'standard',
      minimumFractionDigits: 0,
      maximumFractionDigits: options.compact ? 1 : digits,
    }).format(adjustedValue)
  }

  return new Intl.NumberFormat(options.locale, {
    style: 'currency',
    currency: meta.currencyCode,
    currencyDisplay: 'narrowSymbol',
    notation: options.compact ? 'compact' : 'standard',
    minimumFractionDigits: 0,
    maximumFractionDigits: options.compact ? 1 : digits,
  }).format(adjustedValue)
}

function isModelPricingRoute(): boolean {
  if (typeof window === 'undefined') return false
  const pathname = window.location.pathname
  return (
    pathname === '/pricing' ||
    pathname.startsWith('/pricing/') ||
    pathname === '/models' ||
    pathname.startsWith('/models/') ||
    pathname === '/model-pricing' ||
    pathname.startsWith('/model-pricing/')
  )
}

/**
 * AntiGemini display metadata:
 * User-facing balance, consumption, check-in, API key limits and usage logs
 * are unified in 积分 (145 积分 = $1.00 = 500,000 quota units).
 */
export function getCurrencyDisplay() {
  const config = getConfig()
  return { config, meta: POINTS_DISPLAY_META }
}

/**
 * Format a USD-equivalent balance/quota amount as user-facing 积分.
 */
export function formatCurrencyFromUSD(
  amountUSD: number | null | undefined,
  options?: CurrencyFormatOptions,
): string {
  if (amountUSD == null || Number.isNaN(amountUSD)) return '-'
  const merged = mergeOptions(options)
  return formatPointsValue(amountUSD * POINTS_PER_USD, merged)
}

/**
 * Format model pricing in real USD ($).
 * Always keeps actual USD unit prices on Model Square (/pricing) and
 * log unit-price references — never converts model prices into 积分.
 */
export function formatBillingCurrencyFromUSD(
  amountUSD: number | null | undefined,
  options?: CurrencyFormatOptions,
): string {
  if (amountUSD == null || Number.isNaN(amountUSD)) return '-'
  const merged = mergeOptions(options)
  return formatRealCurrencyValue(amountUSD, merged, USD_BILLING_META)
}

/**
 * Format raw quota units (500,000 units = $1 = 145 积分) as user-facing 积分.
 */
export function formatQuotaWithCurrency(
  quota: number | null | undefined,
  options?: CurrencyFormatOptions,
): string {
  if (quota == null || Number.isNaN(quota)) return '-'
  const { config } = getCurrencyDisplay()
  const amountUSD = quota / config.quotaPerUnit
  return formatCurrencyFromUSD(amountUSD, options)
}

/**
 * Unit label for headers/captions:
 * - Model pricing pages (/pricing, /models, /model-pricing): "USD"
 * - All user consumption / balance / quota contexts: "积分"
 */
export function getCurrencyLabel(): string {
  if (isModelPricingRoute()) {
    return 'USD'
  }
  return POINTS_SYMBOL
}

export function isCurrencyDisplayEnabled(): boolean {
  return true
}

/**
 * Format an amount already in local monetary currency (e.g. payment dialog).
 */
export function formatLocalCurrencyAmount(
  amount: number | null | undefined,
  options?: CurrencyFormatOptions,
): string {
  if (amount == null || Number.isNaN(amount)) return '-'
  const config = getConfig()
  const meta = getLocalBillingMeta(config) as Extract<
    DisplayMeta,
    { kind: 'currency' }
  >
  const merged = mergeOptions(options)
  return formatRealCurrencyValue(amount, merged, meta)
}
