import { Link, useNavigate } from '@tanstack/react-router'
import { Check, Copy } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'

import { OFFICIAL_QQ_GROUP } from '../../memphis/assets'

export function MaintenanceError() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { copiedText, copyToClipboard } = useCopyToClipboard({
    successMessage: `已复制 QQ 群号 ${OFFICIAL_QQ_GROUP}，可进群查看维护进度`,
    errorMessage: `请手动复制 QQ 群号：${OFFICIAL_QQ_GROUP}`,
  })
  const copied = copiedText === OFFICIAL_QQ_GROUP

  return (
    <div className='h-svh'>
      <div className='m-auto flex h-full w-full max-w-lg flex-col items-center justify-center gap-2 px-6'>
        <h1 className='text-[7rem] leading-tight font-bold'>503</h1>
        <span className='font-medium'>
          {t('Website is under maintenance!')}
        </span>
        <p className='text-muted-foreground text-center'>
          {t('The site is not available at the moment.')} <br />
          {t("We'll be back online shortly.")}
        </p>
        <p className='text-muted-foreground mt-1 text-center text-sm'>
          如需了解恢复进度或反馈异常，请加入官方 QQ 群{' '}
          <span className='text-foreground select-all font-mono font-semibold'>
            {OFFICIAL_QQ_GROUP}
          </span>
          。
        </p>
        <div className='mt-6 flex flex-wrap justify-center gap-3'>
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
          <Button variant='outline' render={<Link to={'/contact' as never} />}>
            联系与支持
          </Button>
          <Button onClick={() => void navigate({ to: '/' })}>
            {t('Back to Home')}
          </Button>
        </div>
      </div>
    </div>
  )
}
