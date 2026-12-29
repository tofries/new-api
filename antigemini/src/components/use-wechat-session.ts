import { useCallback, useEffect, useRef, useState } from 'react'

export type WeChatSessionPhase =
  | 'loading'
  | 'pending'
  | 'completing'
  | 'expired'
  | 'error'

type SessionReply = {
  success?: boolean
  message?: string
  data?: {
    ticket?: string
    code?: string
    expiresAt?: string
    status?: 'pending' | 'approved' | 'consumed' | 'expired'
    handoffCode?: string
  }
} | null

type Options = {
  /** A session lives only while this is true. */
  open: boolean
  purpose: 'login' | 'bind'
  /**
   * Called once, when WeChat has received the 5 digits, with a single-use code.
   * Returning `{ error }` shows that error.
   */
  onApproved: (handoffCode: string) => Promise<{ error?: string } | void>
}

const SESSION_URL = '/api/ag/wechat-login/session'
const isAbort = (err: unknown) =>
  (err as { name?: string } | null)?.name === 'AbortError'

/** The 5 digits a user sends to the WeChat service account, from request to approval. */
export function useWeChatSession({ open, purpose, onApproved }: Options) {
  const [phase, setPhase] = useState<WeChatSessionPhase>('loading')
  const [session, setSession] = useState({ ticket: '', code: '', expiresAt: 0 })
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [errorMessage, setErrorMessage] = useState('')
  const [round, setRound] = useState(0)

  const onApprovedRef = useRef(onApproved)
  onApprovedRef.current = onApproved

  useEffect(() => {
    setPhase('loading')
    setErrorMessage('')
    setSession({ ticket: '', code: '', expiresAt: 0 })
    if (!open) return

    const controller = new AbortController()
    const fail = (message: string) => {
      setPhase('error')
      setErrorMessage(message)
    }
    const create = async () => {
      try {
        const res = await fetch(SESSION_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ purpose }),
          signal: controller.signal,
        })
        const json = (await res.json().catch(() => null)) as SessionReply
        if (controller.signal.aborted) return
        const { ticket, code, expiresAt } = json?.data ?? {}
        if (!res.ok || !json?.success || !ticket || !code || !expiresAt) {
          fail(json?.message || '无法获取 5 位数字，请稍后重试。')
          return
        }
        setSession({ ticket, code, expiresAt: new Date(expiresAt).getTime() })
        setPhase('pending')
      } catch (err) {
        if (!isAbort(err)) fail('网络连接异常，请检查网络后重试。')
      }
    }
    void create()
    return () => controller.abort()
  }, [open, purpose, round])

  const { ticket, code, expiresAt } = session

  useEffect(() => {
    if (phase !== 'pending') return
    const tick = () => {
      const left = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
      setSecondsLeft(left)
      if (left <= 0) setPhase('expired')
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [phase, expiresAt])

  // The approval moves the phase on, which ends this polling; its outcome still
  // counts as long as the page is waiting for this ticket.
  const ticketRef = useRef('')
  ticketRef.current = open ? ticket : ''
  useEffect(() => {
    if (phase !== 'pending' || !ticket) return
    const controller = new AbortController()
    let approved = false

    const complete = async (handoffCode: string) => {
      approved = true
      setPhase('completing')
      const outcome = await onApprovedRef.current(handoffCode)
      if (outcome?.error && ticketRef.current === ticket) {
        setPhase('error')
        setErrorMessage(outcome.error)
      }
    }
    const poll = async () => {
      if (approved) return
      try {
        const res = await fetch(
          `${SESSION_URL}?ticket=${encodeURIComponent(ticket)}`,
          {
            headers: { Accept: 'application/json' },
            cache: 'no-store',
            signal: controller.signal,
          },
        )
        const json = (await res.json().catch(() => null)) as SessionReply
        if (approved || controller.signal.aborted) return
        const { status, handoffCode } = json?.data ?? {}
        if (status === 'approved' && handoffCode) await complete(handoffCode)
        else if (status === 'expired' || res.status === 404) setPhase('expired')
      } catch {
        // A network hiccup: the next poll tries again until the digits expire.
      }
    }
    const timer = window.setInterval(() => void poll(), 1500)
    void poll()
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [phase, ticket])

  const refresh = useCallback(() => setRound((n) => n + 1), [])

  return { phase, code, secondsLeft, errorMessage, refresh }
}

export function formatCountdown(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
