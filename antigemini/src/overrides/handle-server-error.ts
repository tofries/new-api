import { toast } from 'sonner'

import {
  getServerErrorMessage,
  getServerErrorSources,
  getServerErrorStatus,
  isServerErrorCancelled,
} from '@/lib/server-error-message'

import { SUPPORT_FEEDBACK_HINT } from '../memphis/assets'

const reportedErrors = new WeakSet<object>()

const NETWORK_ERROR_CODES = new Set([
  'ERR_NETWORK',
  'ECONNABORTED',
  'ETIMEDOUT',
  'ECONNRESET',
  'ECONNREFUSED',
  'ENETUNREACH',
  'ERR_BAD_RESPONSE',
])

const NETWORK_MESSAGE_RE =
  /network error|failed to fetch|load failed|timeout|timed out|socket|econn|bad gateway|service unavailable|gateway timeout|无法连接|网络异常|网络错误|连接失败|请求超时/i

function isConnectionOrServerFailure(error: unknown, message: string): boolean {
  const status = getServerErrorStatus(error)
  if (typeof status === 'number' && (status >= 500 || status === 408)) {
    return true
  }
  for (const source of getServerErrorSources(error)) {
    if (typeof source.code === 'string' && NETWORK_ERROR_CODES.has(source.code)) {
      return true
    }
  }
  return NETWORK_MESSAGE_RE.test(message)
}

/** Also used when a failure has already been presented inline. */
export function markServerErrorHandled(error: unknown): void {
  for (const source of getServerErrorSources(error)) reportedErrors.add(source)
}

function clampToastText(raw: string, maxLen: number): string {
  const normalized = raw.replace(/\s+/g, ' ').trim()
  if (normalized.length <= maxLen) return normalized
  return `${normalized.slice(0, maxLen - 1).trimEnd()}…`
}

export function handleServerError(
  error: unknown,
  fallbackMessage?: string,
  presentation?: { title: string; description?: string },
): void {
  if (isServerErrorCancelled(error)) return
  const sources = getServerErrorSources(error)
  const reported = sources.some((source) => reportedErrors.has(source))
  markServerErrorHandled(error)
  if (reported) return
  const rawMessage =
    presentation?.title || getServerErrorMessage(error, fallbackMessage)
  const message = clampToastText(rawMessage, 140)
  const rawDescription =
    presentation?.description ??
    (isConnectionOrServerFailure(error, rawMessage)
      ? SUPPORT_FEEDBACK_HINT
      : undefined)
  const description = rawDescription
    ? clampToastText(rawDescription, 180)
    : undefined
  if (description) {
    toast.error(message, { description })
  } else {
    toast.error(message)
  }
}
