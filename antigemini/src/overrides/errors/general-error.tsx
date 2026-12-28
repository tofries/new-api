import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { Check, Copy } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { cn } from '@/lib/utils'

import { OFFICIAL_QQ_GROUP } from '../../memphis/assets'

type GeneralErrorProps = React.HTMLAttributes<HTMLDivElement> & {
  minimal?: boolean
  error?: unknown
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const response = (error as Record<string, unknown>).response
  if (typeof response !== 'object' || response === null) return undefined
  const status = (response as Record<string, unknown>).status
  return typeof status === 'number' ? status : undefined
}

export function GeneralError(props: GeneralErrorProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { history } = useRouter()
  const { copiedText, copyToClipboard } = useCopyToClipboard({
    successMessage: `已复制 QQ 群号 ${OFFICIAL_QQ_GROUP}，打开 QQ 搜群即可加入反馈`,
    errorMessage: `请手动复制 QQ 群号：${OFFICIAL_QQ_GROUP}`,
  })

  useEffect(() => {
    const err = props.error
    if (
      !(err instanceof Error) ||
      (err.name !== 'ChunkLoadError' &&
        !/^Loading (CSS )?chunk .+ failed\./.test(err.message))
    ) {
      return
    }

    try {
      const key = `tanstack_router_reload:${err.message}`
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
    } catch {
      return
    }
    window.location.reload()
  }, [props.error])

  const status = getHttpStatus(props.error)
  const isRateLimited = status === 429
  const minimal = props.minimal === true
  const copied = copiedText === OFFICIAL_QQ_GROUP
  const title = isRateLimited
    ? t('Too many requests')
    : `${t('Oops! Something went wrong')} :')`
  const description = isRateLimited
    ? t('Please wait a moment before trying again.')
    : t('Please try again later.')

  return (
    <div className={cn('h-svh w-full', props.className)}>
      <div className='m-auto flex h-full w-full max-w-lg flex-col items-center justify-center gap-2 px-6'>
        {!minimal && status !== undefined && (
          <h1 className='text-[7rem] leading-tight font-bold'>{status}</h1>
        )}
        <span className='font-medium'>{title}</span>
        <p className='text-muted-foreground text-center'>
          {t('We apologize for the inconvenience.')} <br /> {description}
        </p>
        {!minimal && (
          <p className='text-muted-foreground mt-1 text-center text-sm'>
            若网络或服务持续异常，请加入官方 QQ 群{' '}
            <span className='text-foreground select-all font-mono font-semibold'>
              {OFFICIAL_QQ_GROUP}
            </span>{' '}
            反馈，或查看{' '}
            <Link
              to={'/contact' as never}
              className='text-foreground whitespace-nowrap underline underline-offset-4'
            >
              联系与技术支持
            </Link>
            。
          </p>
        )}
        {!minimal && (
          <div className='mt-6 flex flex-wrap justify-center gap-3'>
            <Button variant='outline' onClick={() => history.go(-1)}>
              {t('Go Back')}
            </Button>
            <Button
              type='button'
              variant='outline'
              onClick={() => void copyToClipboard(OFFICIAL_QQ_GROUP)}
            >
              {copied ? (
                <Check className='mr-1.5 size-3.5 text-emerald-600' aria-hidden='true' />
              ) : (
                <Copy className='mr-1.5 size-3.5' aria-hidden='true' />
              )}
              {copied ? '已复制 QQ 群号' : `复制 QQ 群 ${OFFICIAL_QQ_GROUP}`}
            </Button>
            <Button
              variant='outline'
              render={<Link to={'/contact' as never} />}
            >
              联系与支持
            </Button>
            <Button onClick={() => void navigate({ to: '/' })}>
              {t('Back to Home')}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
