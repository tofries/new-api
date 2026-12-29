import { Link } from '@tanstack/react-router'
import { Activity, Crown, LogOut, Wallet, X } from 'lucide-react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useTranslation } from 'react-i18next'

import {
  MobileDrawer as UpstreamMobileDrawer,
  type MobileDrawerProps,
} from '@/components/layout/components/mobile-drawer'
import {
  MOBILE_DRAWER_ANIMATION,
  MOBILE_DRAWER_CONFIG,
} from '@/components/layout/constants'
import { SignOutDialog } from '@/components/sign-out-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import useDialogState from '@/hooks/use-dialog'
import { useUserDisplay } from '@/hooks/use-user-display'
import type { AuthUser } from '@/stores/auth-store'

import { isAdminRole } from '../lib/route-access'

export type { MobileDrawerProps }

function RegularMobileUserProfile({
  user,
  onNavigate,
}: {
  user: AuthUser
  onNavigate?: () => void
}) {
  const { t } = useTranslation()
  const [signOutOpen, setSignOutOpen] = useDialogState()
  const { displayName, initials, roleLabel } = useUserDisplay(user)

  return (
    <>
      <div className='flex flex-col text-sm'>
        <div className='border-border flex items-center gap-2.5 border-b p-2.5'>
          <Avatar className='size-9'>
            <AvatarImage src='/avatars/01.png' alt={`@${displayName}`} />
            <AvatarFallback className='text-xs'>{initials}</AvatarFallback>
          </Avatar>
          <div className='flex flex-1 flex-col gap-0.5 overflow-hidden'>
            <p className='text-foreground truncate font-medium'>
              {displayName}
            </p>
            <div className='flex items-center gap-1.5'>
              <span className='text-muted-foreground text-xs'>{roleLabel}</span>
              {user.group && (
                <>
                  <span className='text-muted-foreground text-xs'>·</span>
                  <span className='text-muted-foreground text-xs'>
                    {String(user.group)}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <Link
          to='/dashboard/overview'
          onClick={onNavigate}
          className='text-primary/60 hover:text-primary/80 border-border flex items-center gap-2.5 border-b p-2.5 transition-colors'
        >
          <Activity className='size-4' />
          概览
        </Link>

        <Link
          to='/wallet'
          onClick={onNavigate}
          className='text-primary/60 hover:text-primary/80 border-border flex items-center gap-2.5 border-b p-2.5 transition-colors'
        >
          <Wallet className='size-4' />
          钱包与充值
        </Link>

        <Link
          to={'/membership' as never}
          onClick={onNavigate}
          className='text-primary/60 hover:text-primary/80 border-border flex items-center gap-2.5 border-b p-2.5 transition-colors'
        >
          <Crown className='size-4' />
          会员中心
        </Link>

        <Button
          variant='ghost'
          onClick={() => setSignOutOpen(true)}
          className='text-destructive hover:text-destructive/80 h-auto w-full justify-start gap-2.5 p-2.5 hover:bg-transparent'
        >
          <LogOut className='size-4' />
          {t('Sign out')}
        </Button>
      </div>

      <SignOutDialog open={!!signOutOpen} onOpenChange={setSignOutOpen} />
    </>
  )
}

/**
 * AntiGemini override for public-header `MobileDrawer`:
 * - Admins and unauthenticated guests use upstream `MobileDrawer` verbatim.
 * - Signed-in regular users omit `/profile` and `/security` links.
 */
export function MobileDrawer(props: MobileDrawerProps) {
  const { t } = useTranslation()

  if (!props.user || isAdminRole(props.user.role)) {
    return <UpstreamMobileDrawer {...props} />
  }

  const {
    isOpen,
    onClose,
    homeUrl,
    displayLogo,
    displaySiteName,
    loading,
    logoLoaded,
    mobileLinksList,
    showAuthButtons,
    user,
  } = props

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className={MOBILE_DRAWER_CONFIG.overlayClassName}
            initial='hidden'
            animate='visible'
            exit='exit'
            variants={MOBILE_DRAWER_ANIMATION.overlay as Variants}
            transition={{
              duration: MOBILE_DRAWER_CONFIG.overlayTransitionDuration,
            }}
            onClick={onClose}
          />

          <motion.div
            className={MOBILE_DRAWER_CONFIG.drawerClassName}
            initial='hidden'
            animate='visible'
            exit='exit'
            variants={MOBILE_DRAWER_ANIMATION.drawer as Variants}
          >
            <div className='flex flex-col gap-4'>
              <div className='flex items-center justify-between'>
                <Link
                  to={homeUrl}
                  className='flex items-center gap-2 text-xl font-bold'
                  onClick={onClose}
                >
                  <div className='relative h-6 w-6'>
                    {loading || !logoLoaded ? (
                      <Skeleton className='absolute inset-0 rounded-full' />
                    ) : null}
                    {displayLogo}
                  </div>
                  {loading ? (
                    <Skeleton className='h-5 w-20' />
                  ) : (
                    displaySiteName
                  )}
                </Link>
                <Button
                  variant='ghost'
                  size='icon-sm'
                  onClick={onClose}
                  className='hover:text-primary cursor-pointer'
                  aria-label={t('Close menu')}
                >
                  <X className='size-5' />
                </Button>
              </div>

              <motion.div
                className='border-border mb-4 flex flex-col rounded-md border text-sm'
                variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
              >
                {loading ? (
                  <div className='flex flex-col gap-1 p-2'>
                    {Array.from({ length: 4 }, (_, i) => (
                      <Skeleton key={i} className='h-8 w-full' />
                    ))}
                  </div>
                ) : (
                  <AnimatePresence>
                    {mobileLinksList.map((link) => (
                      <motion.div
                        key={link.href}
                        className='border-border border-b p-2.5 last:border-b-0'
                        variants={MOBILE_DRAWER_ANIMATION.menuItem as Variants}
                      >
                        <Link
                          to={link.href}
                          className='text-primary/60 hover:text-primary/80 transition-colors'
                          onClick={onClose}
                        >
                          {link.title}
                        </Link>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </motion.div>

              {showAuthButtons && (
                <RegularMobileUserProfile user={user} onNavigate={onClose} />
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
