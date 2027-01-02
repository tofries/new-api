import { Link } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
} from 'react'
import { toast } from 'sonner'

import { IconWeChat } from '@/assets/brand-icons'
import { Turnstile } from '@/components/turnstile'
import {
  login,
  register,
  sendEmailVerification,
  wechatLoginByCode,
} from '@/features/auth/api'
import { LegalConsent } from '@/features/auth/components/legal-consent'
import { TermsFooter } from '@/features/auth/components/terms-footer'
import { useAuthRedirect } from '@/features/auth/hooks/use-auth-redirect'
import { useTurnstile } from '@/features/auth/hooks/use-turnstile'
import { getAffiliateCode } from '@/features/auth/lib/storage'
import { UserAuthForm } from '@/features/auth/sign-in/components/user-auth-form'
import { SignUpForm } from '@/features/auth/sign-up/components/sign-up-form'
import { useCountdown } from '@/hooks/use-countdown'
import { useStatus } from '@/hooks/use-status'
import { isAuthBundle } from '@/lib/api'
import { accountPasswordSchema } from '@/lib/password-policy'
import { getServerErrorMessage } from '@/lib/server-error-message'

import type { CatMood } from '../../memphis/faces'
import { burst } from '../../memphis/rig'
import { AuthLayout, type CatPaws } from '../auth-layout'
import {
  bindInviter,
  deriveUsername,
  isEmailRegistered,
  readSignInWays,
} from './account'
import { WeChatPanel } from './wechat-panel'

/** others: the site's extra ways in, upstream's own form; username: upstream's sign-up form. */
type View = 'home' | 'wechat' | 'account' | 'password' | 'code' | 'others' | 'username'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/** Confetti from the cat, then the page closes on it like an old cartoon. */
async function celebrate(): Promise<Animation | undefined> {
  const cat = document.querySelector('.ag-stage-cat')?.getBoundingClientRect()
  const shell = document.querySelector('.ag-auth-shell')
  if (!cat || !shell?.animate || shell.classList.contains('mp-still')) return
  const x = cat.left + cat.width / 2
  const y = cat.top + cat.height / 2
  burst(x, y, { count: 34, power: 1.7 })
  await wait(700)
  const box = shell.getBoundingClientRect()
  const hole = (r: number) => `circle(${r}px at ${x - box.left}px ${y - box.top}px)`
  const closing = shell.animate(
    [
      { clipPath: hole(Math.hypot(innerWidth, innerHeight)) },
      { clipPath: hole(90), offset: 0.55 },
      { clipPath: hole(90), offset: 0.75 },
      { clipPath: hole(0) },
    ],
    { duration: 700, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' },
  )
  await Promise.race([closing.finished, wait(900)])
  return closing
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  action?: { text: string; onClick: () => void; disabled?: boolean }
}

function Field({ label, action, ...input }: FieldProps) {
  return (
    <div className='ag-field'>
      <input aria-label={label} placeholder={label} {...input} />
      {action && (
        <button type='button' className='ag-link' disabled={action.disabled} onClick={action.onClick}>
          {action.text}
        </button>
      )}
    </div>
  )
}

/** The one page for both signing in and signing up: people pick how to come in, not which of the two. */
export function AuthPage({ redirectTo }: { redirectTo?: string }) {
  const { status, loading } = useStatus()
  const ways = readSignInWays(status)
  const { handleLoginResult } = useAuthRedirect()
  const turnstile = useTurnstile()
  const resend = useCountdown({ initialSeconds: 60 })

  const [chosen, setChosen] = useState<View>('home')
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [reveal, setReveal] = useState(false)
  /** The site couldn't say whether the email has an account. */
  const [unsure, setUnsure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [turnstileKey, setTurnstileKey] = useState(0)
  const [atPassword, setAtPassword] = useState(false)
  /** The email the running resend countdown belongs to. */
  const [sentTo, setSentTo] = useState('')
  const [mood, setMood] = useState<CatMood>()
  const [guide, setGuide] = useState({ code: '', confirmed: false })
  const card = useRef<HTMLDivElement>(null)

  // With WeChat off there is nothing to choose from.
  const view: View = chosen === 'home' && status && !ways.wechat ? 'account' : chosen
  const email = account.trim().toLowerCase()
  const sent = resend.isActive && sentTo === email

  const go = (next: View) => {
    setError('')
    setPassword('')
    setCode('')
    setReveal(false)
    setAtPassword(false)
    setChosen(next)
  }

  const fail = (message: string) => {
    setError(message)
    setMood('panic')
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      card.current?.animate?.(
        [0, -10, 9, -7, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 420 },
      )
    }
  }

  useEffect(() => {
    if (mood !== 'panic') return
    const timer = setTimeout(() => setMood(undefined), 1600)
    return () => clearTimeout(timer)
  }, [mood])

  useEffect(() => {
    if (chosen === 'home') return
    card.current
      ?.querySelector<HTMLInputElement>('.ag-field input:not([readonly])')
      ?.focus({ preventScroll: true })
  }, [chosen])

  const consented = () => {
    if (!ways.consent || agreed) return true
    fail('请先勾选同意下方的协议')
    return false
  }

  /** Runs one request at a time and shows what went wrong. */
  const run = async (fallback: string, work: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await work()
    } catch (err) {
      fail(getServerErrorMessage(err, fallback))
    } finally {
      setBusy(false)
    }
  }

  const expectSuccess = <T extends { success?: boolean }>(res: T, fallback: string): T => {
    if (!res?.success) throw new Error(getServerErrorMessage(res, fallback))
    return res
  }

  /** A Turnstile answer works once, so each use asks for a new one. */
  const takeTurnstile = () => {
    const token = turnstile.turnstileToken
    if (turnstile.isTurnstileEnabled) {
      turnstile.setTurnstileToken('')
      setTurnstileKey((n) => n + 1)
    }
    return token
  }

  const enter = async (data: unknown, welcome: string) => {
    let closing: Animation | undefined
    if (isAuthBundle(data)) {
      setMood('smile')
      closing = await celebrate()
    }
    try {
      const entered = await handleLoginResult(data, redirectTo)
      if (entered) toast.success(welcome)
      return entered
    } finally {
      closing?.cancel()
      setMood(undefined)
    }
  }

  const onWeChatApproved = async (handoffCode: string) => {
    const fallback = '微信登录失败，请换一组数字重试'
    try {
      const res = expectSuccess(await wechatLoginByCode(handoffCode), fallback)
      if (await enter(res.data, '进来啦，欢迎！')) void bindInviter()
    } catch (err) {
      return { error: getServerErrorMessage(err, fallback) }
    }
  }

  const sendCode = () =>
    run('验证码没发出去，请稍后重试', async () => {
      if (!turnstile.validateTurnstile()) return
      expectSuccess(
        await sendEmailVerification(email, takeTurnstile()),
        '验证码没发出去，请稍后重试',
      )
      setSentTo(email)
      resend.start()
    })

  const startEmailSignUp = async () => {
    go('code')
    if (!turnstile.isTurnstileEnabled && !sent) await sendCode()
  }

  const onAccount = async () => {
    if (!email) return fail('请填写邮箱或用户名')
    setUnsure(false)
    if (!email.includes('@')) return go('password')
    if (!EMAIL_RE.test(email) || email.length > 50) return fail('邮箱格式不对，再检查一下')
    setBusy(true)
    const registered = await isEmailRegistered(email)
    setBusy(false)
    if (registered === false) {
      if (ways.emailSignUp) return startEmailSignUp()
      if (ways.usernameSignUp) return go('username')
      return fail(
        ways.open && ways.wechat
          ? '这个邮箱还没有账号，新用户请用微信进入'
          : '这个邮箱还没有账号，目前暂停注册',
      )
    }
    setUnsure(registered === null)
    go('password')
  }

  const signIn = async () =>
    login({
      username: account.trim(),
      password,
      turnstile: takeTurnstile(),
      passwordEncryptionEnabled: ways.encryptPassword,
    })

  const onPassword = () => {
    if (!consented()) return
    if (!password) return fail('请填写密码')
    if (!turnstile.validateTurnstile()) return
    return run('登录失败，请重试', async () => {
      const res = expectSuccess(await signIn(), '登录失败，请重试')
      await enter(res.data, '欢迎回来！')
    })
  }

  const onCode = () => {
    if (!consented()) return
    if (!code.trim()) return fail('请填写邮件里的验证码')
    if (!accountPasswordSchema.safeParse(password).success) return fail('密码需要 8 到 128 位')
    if (!turnstile.validateTurnstile()) return
    return run('注册失败，请检查验证码后重试', async () => {
      expectSuccess(
        await register({
          username: deriveUsername(email),
          password,
          email,
          verification_code: code.trim(),
          aff_code: getAffiliateCode(),
          turnstile: takeTurnstile(),
        }),
        '注册失败，请检查验证码后重试',
      )
      // The account exists from here on: whatever fails next, its password works.
      const res = turnstile.isTurnstileEnabled ? null : await signIn().catch(() => null)
      if (res?.success) {
        await enter(res.data, '注册成功，欢迎！')
        return
      }
      go('password')
      toast.success('注册成功，请用刚设的密码登录')
    })
  }

  const submit = (work: () => unknown) => (e: FormEvent) => {
    e.preventDefault()
    if (!busy) void work()
  }

  const onProgress = useCallback(
    (digits: string, confirmed: boolean) => setGuide({ code: digits, confirmed }),
    [],
  )

  const passwordField = (label: string, autoComplete: string) => (
    <Field
      label={label}
      type={reveal ? 'text' : 'password'}
      autoComplete={autoComplete}
      value={password}
      onChange={(e) => setPassword(e.target.value)}
      onFocus={() => setAtPassword(true)}
      onBlur={() => setAtPassword(false)}
      action={{ text: reveal ? '隐藏' : '显示', onClick: () => setReveal(!reveal) }}
    />
  )
  const chosenAccount = (
    <Field
      label='账号'
      name='username'
      autoComplete='username'
      readOnly
      value={account.trim()}
      action={{ text: '更换', onClick: () => go('account') }}
    />
  )
  const consent = <LegalConsent status={status} checked={agreed} onCheckedChange={setAgreed} className='mt-4' />
  const robotCheck = turnstile.isTurnstileEnabled && (
    <div className='mt-4'>
      <Turnstile
        key={turnstileKey}
        siteKey={turnstile.turnstileSiteKey}
        onVerify={turnstile.setTurnstileToken}
        onExpire={() => turnstile.setTurnstileToken('')}
      />
    </div>
  )
  const problem = error && (
    <p className='ag-auth-error' role='alert'>
      {error}
    </p>
  )
  const goButton = (text: string) => (
    <button type='submit' className='ag-btn ag-btn-go' disabled={busy}>
      {busy && <Loader2 className='h-5 w-5 animate-spin' />}
      {text}
    </button>
  )
  const back = (to: View) => (
    <button type='button' className='ag-link ag-auth-back' onClick={() => go(to)}>
      返回
    </button>
  )
  const title = ways.open ? '登录 / 注册' : '登录'

  let step
  if (!status && loading) {
    step = <Loader2 className='mx-auto my-10 h-6 w-6 animate-spin' aria-label='正在加载' />
  } else if (view === 'home') {
    step = (
      <>
        <h2>{title}</h2>
        <p>{ways.open ? '第一次来会自动开好账号' : '目前暂停新用户注册，老用户照常登录'}</p>
        {consent}
        <button type='button' className='ag-btn ag-btn-go' onClick={() => consented() && go('wechat')}>
          <IconWeChat className='h-6 w-6' aria-hidden='true' />
          微信一键进入
        </button>
        {ways.open && (
          <p className='ag-auth-center'>
            <span className='ag-auth-gift'>开业首周 · 微信注册领 7 天免费 Luna + 300 积分</span>
          </p>
        )}
        {problem}
        {ways.password && (
          <>
            <div className='ag-auth-or'>或者</div>
            <button type='button' className='ag-btn' onClick={() => go('account')}>
              用邮箱 / 账号继续
            </button>
            <p className='ag-auth-center'>以前用邮箱注册的，选这个</p>
          </>
        )}
        {ways.others && (
          <p className='ag-auth-center'>
            <button type='button' className='ag-link' onClick={() => go('others')}>
              其他登录方式
            </button>
          </p>
        )}
      </>
    )
  } else if (view === 'wechat') {
    step = (
      <WeChatPanel
        qrCode={ways.qrCode}
        onApproved={onWeChatApproved}
        onBack={() => go('home')}
        onProgress={onProgress}
      />
    )
  } else if (view === 'account') {
    step = (
      <form noValidate onSubmit={submit(onAccount)}>
        {ways.wechat && back('home')}
        <h2>{ways.wechat ? '你的邮箱或账号' : title}</h2>
        <p>{ways.open ? '新老用户都填这里' : '填注册时用的邮箱或用户名'}</p>
        <Field
          label='邮箱或用户名'
          name='username'
          autoComplete='username'
          autoCapitalize='none'
          spellCheck={false}
          value={account}
          onChange={(e) => setAccount(e.target.value)}
        />
        {problem}
        {goButton('继续')}
        {ways.usernameSignUp && (
          <p className='ag-auth-center'>
            没有账号？
            <button type='button' className='ag-link' onClick={() => go('username')}>
              注册一个
            </button>
          </p>
        )}
        {!ways.wechat && ways.others && (
          <p className='ag-auth-center'>
            <button type='button' className='ag-link' onClick={() => go('others')}>
              其他登录方式
            </button>
          </p>
        )}
      </form>
    )
  } else if (view === 'password') {
    step = (
      <form noValidate onSubmit={submit(onPassword)}>
        <h2>欢迎回来</h2>
        {chosenAccount}
        {passwordField('密码', 'current-password')}
        {consent}
        {robotCheck}
        {problem}
        {goButton('登录')}
        <p className='ag-auth-center'>
          <Link to='/forgot-password' className='ag-link'>
            忘记密码
          </Link>
          {unsure && ways.emailSignUp && (
            <button type='button' className='ag-link' onClick={() => void startEmailSignUp()}>
              没有账号，用邮箱注册
            </button>
          )}
        </p>
      </form>
    )
  } else if (view === 'code') {
    step = (
      <form noValidate onSubmit={submit(onCode)}>
        <h2>开个新账号</h2>
        <p>{sent ? '验证码已发到你的邮箱，没看到就翻翻垃圾箱' : '先收一封验证码邮件'}</p>
        {chosenAccount}
        <Field
          label='6 位验证码'
          inputMode='numeric'
          autoComplete='one-time-code'
          maxLength={12}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          action={{
            text: sent ? `${resend.secondsLeft} 秒` : '发送验证码',
            disabled: busy || sent,
            onClick: () => void sendCode(),
          }}
        />
        {passwordField('设个密码，至少 8 位', 'new-password')}
        {consent}
        {robotCheck}
        {problem}
        {goButton('完成并进入')}
        {ways.wechat && ways.giftIsWeChatOnly && (
          <p className='ag-auth-center'>
            邮箱注册不含 300 积分
            <button type='button' className='ag-link' onClick={() => consented() && go('wechat')}>
              改用微信领取
            </button>
          </p>
        )}
      </form>
    )
  } else {
    step = (
      <>
        {back('home')}
        <h2>{view === 'others' ? '其他登录方式' : '开个新账号'}</h2>
        <div className='mt-5'>
          {view === 'others' ? <UserAuthForm redirectTo={redirectTo} /> : <SignUpForm />}
        </div>
      </>
    )
  }

  let paws: CatPaws = 'rest'
  if (mood === 'smile') paws = 'clap'
  else if (mood === 'panic') paws = 'up'
  else if (atPassword) paws = reveal ? 'peek' : 'cover'

  return (
    <AuthLayout
      say={['扫一下', '就进来']}
      view={view}
      wechat={view === 'wechat' ? guide : undefined}
      mood={mood ?? (atPassword ? 'dot' : undefined)}
      paws={paws}
    >
      <div ref={card}>
        {step}
        <TermsFooter variant='sign-in' status={status} className='mt-4' />
      </div>
    </AuthLayout>
  )
}
