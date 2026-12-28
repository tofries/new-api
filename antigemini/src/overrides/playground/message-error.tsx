import { Link } from '@tanstack/react-router'
import { AlertCircle, AlertTriangle, Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  FALLBACK_ERROR_CONTENT,
  getMessageErrorState,
  isAdminRole,
  MODEL_PRICING_SETTINGS_PATH,
} from '@/features/playground/lib'
import type { Message } from '@/features/playground/types'
import { useAuthStore } from '@/stores/auth-store'

import { OFFICIAL_QQ_GROUP } from '../../memphis/assets'

interface MessageErrorProps {
  message: Message
  className?: string
  actions?: ReactNode
}

export function MessageError(props: MessageErrorProps) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.auth.user)
  const errorState = getMessageErrorState(props.message, isAdminRole(user?.role))

  if (!errorState) {
    return null
  }

  if (errorState.kind === 'model-price') {
    const content =
      errorState.content === FALLBACK_ERROR_CONTENT
        ? t(FALLBACK_ERROR_CONTENT)
        : errorState.content

    return (
      <Alert variant='default' className={props.className ?? ''}>
        <AlertTriangle className='text-orange-500' />
        <AlertTitle>{t('Model Price Not Configured')}</AlertTitle>
        <AlertDescription className='space-y-2'>
          <p>{content}</p>
          {errorState.showSettingsLink && (
            <Button
              variant='outline'
              size='sm'
              onClick={() => window.open(MODEL_PRICING_SETTINGS_PATH, '_blank')}
            >
              <Settings className='mr-1 h-3.5 w-3.5' />
              {t('Go to Settings')}
            </Button>
          )}
          {props.actions}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Alert variant='destructive' className={props.className ?? ''}>
      <AlertCircle />
      <AlertTitle>{t('Error')}</AlertTitle>
      <AlertDescription className='space-y-2'>
        <p>
          {errorState.content === FALLBACK_ERROR_CONTENT
            ? t(FALLBACK_ERROR_CONTENT)
            : errorState.content}
        </p>
        <p className='text-xs opacity-90'>
          如持续连接失败或报错，可加官方 QQ 群{' '}
          <span className='select-all font-mono font-semibold'>
            {OFFICIAL_QQ_GROUP}
          </span>{' '}
          反馈，或查看{' '}
          <Link
            to={'/contact' as never}
            className='underline underline-offset-4'
          >
            联系与技术支持
          </Link>
          。
        </p>
        {props.actions}
      </AlertDescription>
    </Alert>
  )
}
