import { Link } from '@tanstack/react-router'

import { useSystemConfig } from '@/hooks/use-system-config'
import { cn } from '@/lib/utils'

import { getAlternateNodeInfo } from '../memphis/assets'

interface FooterLink {
  text: string
  href: string
}

interface FooterColumnProps {
  title: string
  links: FooterLink[]
}

interface FooterProps {
  logo?: string
  name?: string
  columns?: FooterColumnProps[]
  copyright?: string
  className?: string
}

export function Footer(props: FooterProps) {
  const { systemName, logo: systemLogo, footerHtml } = useSystemConfig()

  const rawName = systemName || props.name || '反基米 AntiGemini'
  const displayName = rawName === 'New API' ? '反基米 AntiGemini' : rawName
  const displayLogo =
    !systemLogo || systemLogo === '/logo.png'
      ? '/brand/app-icon.svg'
      : systemLogo
  const currentYear = new Date().getFullYear()
  const altNode = getAlternateNodeInfo()

  if (footerHtml) {
    return (
      <footer className={cn('border-t py-6 text-xs', props.className)}>
        <div
          className='mx-auto max-w-7xl px-4 text-center'
          dangerouslySetInnerHTML={{ __html: footerHtml }}
        />
      </footer>
    )
  }

  return (
    <footer
      className={cn(
        'border-t border-neutral-900/15 bg-white/75 py-6 text-xs dark:border-white/10 dark:bg-neutral-950/60',
        props.className,
      )}
    >
      <div className='mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6'>
        <Link
          to='/'
          className='text-foreground inline-flex items-center gap-2 font-bold tracking-tight'
        >
          <img
            src={displayLogo}
            alt={displayName}
            className='size-6 rounded-md object-cover'
          />
          <span>{displayName}</span>
        </Link>

        <nav className='text-muted-foreground flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 font-medium'>
          <Link to='/' className='hover:text-foreground transition-colors'>
            首页
          </Link>
          <Link
            to={'/download' as never}
            className='hover:text-foreground transition-colors'
          >
            下载启动器
          </Link>
          <Link
            to='/pricing'
            className='hover:text-foreground transition-colors'
          >
            模型广场
          </Link>
          <Link
            to='/dashboard'
            className='hover:text-foreground transition-colors'
          >
            控制台
          </Link>
          <Link
            to={'/contact' as never}
            className='hover:text-foreground transition-colors'
          >
            联系与反馈
          </Link>
          {altNode && (
            <a
              href={altNode.href}
              rel='noopener noreferrer'
              className='hover:text-foreground underline underline-offset-4 transition-colors'
            >
              {altNode.label}
            </a>
          )}
        </nav>

        <div className='text-muted-foreground text-center sm:text-right'>
          &copy; {currentYear} {displayName}
        </div>
      </div>
    </footer>
  )
}
