import './init-locale'

import { QueryClientProvider } from '@tanstack/react-query'
import {
  createRoute,
  createRouter,
  redirect,
  RouterProvider,
} from '@tanstack/react-router'
import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'

import { DirectionProvider } from '@/context/direction-provider'
import { FontProvider } from '@/context/font-provider'
import { ThemeProvider } from '@/context/theme-provider'
import i18n from '@/i18n/config'
import { resolveAuthentication } from '@/lib/auth-session'
import { installBuildMetadata } from '@/lib/build-metadata'
import '@/lib/dayjs'
import { applyFaviconToDom } from '@/lib/dom-utils'
import { initializeFrontendCache } from '@/lib/frontend-cache'
import { createAppQueryClient } from '@/lib/query-client'
import { readCachedStatus, statusQueryOptions } from '@/lib/status-query'
import { Route as rootRoute } from '@/routes/__root'
import { Route as authenticatedRoute } from '@/routes/_authenticated/route'
import { routeTree } from '@/routeTree.gen'
import { useAuthStore } from '@/stores/auth-store'

// Memphis theme layer imports upstream `@/styles/index.css` first and registers `@source ".."`
// so Tailwind v4 scans both `../web/src` and `antigemini/src` in a single pass.
import './styles/memphis-newapi.css'

import { DevMemberPreviewBar } from './components/dev-member-preview-bar'
import {
  getRestrictedAuthenticatedRedirect,
  getRestrictedPublicRedirect,
  isAdminOnlyPublicPath,
} from './lib/route-access'
import { AdminGrowthOpsPage } from './overrides/admin-growth'
import { ContactPageRoute } from './overrides/contact'
import { DownloadPageRoute } from './overrides/download'
import { InvitePage } from './overrides/invite'
import { LauncherAuthPageRoute } from './overrides/launcher-auth'
import { MembershipPage } from './overrides/membership'
import { ReceiptShareRoute } from './overrides/receipt'

// Unify user-facing balance/consumption wording on 积分 while leaving model pricing (/pricing) untouched in USD.
i18n.addResourceBundle(
  'zhCN',
  'translation',
  {
    'Credit remaining': '剩余积分',
    'Current Balance': '当前积分',
    'Remaining quota': '剩余可用积分',
    'Total consumed quota': '累计消耗积分',
    'Check in daily to receive random quota rewards': '每日签到可领取积分奖励',
    'Quota ({{currency}})': '限额 ({{currency}})',
    'Enter quota in {{currency}}': '请输入{{currency}}数量',
    'Enter the quota amount in {{currency}}': '输入该密钥可用的{{currency}}上限',
    'Total Cost': '消耗积分',
    Cost: '消耗积分',
    'Balance depleted': '积分已耗尽',
    'Low balance': '积分偏低',
    'Download Launcher': '下载启动器',
    'Contact Us': '联系我们',
  },
  true,
  true,
)

i18n.addResourceBundle(
  'en',
  'translation',
  {
    'Download Launcher': 'Download Launcher',
    'Contact Us': 'Contact Us',
  },
  true,
  true,
)

function attachChildRoute(
  parent: unknown,
  key: string,
  child: unknown,
  matchPath: string,
) {
  const existing = (parent as { children?: unknown }).children
  if (Array.isArray(existing)) {
    if (
      !existing.some((c) => {
        const node = c as { path?: string; options?: { path?: string } }
        return node?.path === matchPath || node?.options?.path === matchPath
      })
    ) {
      ;(parent as { addChildren: (c: unknown) => unknown }).addChildren([
        ...existing,
        child,
      ])
    }
  } else if (existing && typeof existing === 'object') {
    const map = existing as Record<string, unknown>
    if (!(key in map)) {
      ;(parent as { addChildren: (c: unknown) => unknown }).addChildren({
        ...map,
        [key]: child,
      })
    }
  }
}

// Attach `/download` & `/r` (public) and `/invite` (authenticated console) programmatically
// without modifying upstream `web/src/routeTree.gen.ts`
const downloadRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/download',
  component: DownloadPageRoute,
})
attachChildRoute(routeTree, 'AntigeminiDownloadRoute', downloadRoute, '/download')

const receiptRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/r',
  component: ReceiptShareRoute,
})
attachChildRoute(routeTree, 'AntigeminiReceiptRoute', receiptRoute, '/r')

const receiptShortRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/r/$shortId',
  component: ReceiptShareRoute,
})
attachChildRoute(
  routeTree,
  'AntigeminiReceiptShortRoute',
  receiptShortRoute,
  '/r/$shortId',
)

const contactRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/contact',
  component: ContactPageRoute,
})
attachChildRoute(routeTree, 'AntigeminiContactRoute', contactRoute, '/contact')

const launcherAuthRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/launcher-auth',
  component: LauncherAuthPageRoute,
})
attachChildRoute(
  routeTree,
  'AntigeminiLauncherAuthRoute',
  launcherAuthRoute,
  '/launcher-auth',
)

const rootChildren = (routeTree as unknown as { children?: unknown }).children
const authRouteNode = Array.isArray(rootChildren)
  ? (rootChildren.find((c) => {
      const node = c as { id?: string; options?: { id?: string } }
      return (
        c === authenticatedRoute ||
        node?.id === '/_authenticated' ||
        node?.options?.id === '/_authenticated'
      )
    }) ?? authenticatedRoute)
  : rootChildren && typeof rootChildren === 'object'
    ? ((rootChildren as Record<string, unknown>).AuthenticatedRouteRoute ??
      authenticatedRoute)
    : authenticatedRoute

const inviteRoute = createRoute({
  getParentRoute: () => authRouteNode as typeof authenticatedRoute,
  path: '/invite',
  component: InvitePage,
})
attachChildRoute(authRouteNode, 'AntigeminiInviteRoute', inviteRoute, '/invite')

const membershipRoute = createRoute({
  getParentRoute: () => authRouteNode as typeof authenticatedRoute,
  path: '/membership',
  component: MembershipPage,
})
attachChildRoute(
  authRouteNode,
  'AntigeminiMembershipRoute',
  membershipRoute,
  '/membership',
)

const adminGrowthRoute = createRoute({
  getParentRoute: () => authRouteNode as typeof authenticatedRoute,
  path: '/admin-growth',
  component: AdminGrowthOpsPage,
})
attachChildRoute(
  authRouteNode,
  'AntigeminiAdminGrowthRoute',
  adminGrowthRoute,
  '/admin-growth',
)

type RouteBeforeLoad = (ctx: {
  location?: { pathname?: string; href?: string }
  [key: string]: unknown
}) => unknown | Promise<unknown>

function wrapRouteBeforeLoad(
  node: unknown,
  afterGuard: (pathname: string) => unknown | Promise<unknown>,
) {
  const target = node as { options?: { beforeLoad?: RouteBeforeLoad } } | null
  if (!target?.options) return
  const original = target.options.beforeLoad
  target.options.beforeLoad = async (ctx) => {
    const result = original ? await original(ctx) : undefined
    const pathname = ctx?.location?.pathname || ''
    await afterGuard(pathname)
    return result
  }
}

// Enforce non-admin page restrictions at route level (before child chunks/queries load):
// 1. Admin-only public routes (/about, /rankings) redirect non-admins away.
wrapRouteBeforeLoad(routeTree, async (pathname) => {
  if (!isAdminOnlyPublicPath(pathname)) return
  if (!useAuthStore.getState().auth.user) {
    await resolveAuthentication()
  }
  const user = useAuthStore.getState().auth.user
  const target = getRestrictedPublicRedirect(pathname, user?.role, Boolean(user))
  if (target) {
    throw redirect({ to: target, replace: true })
  }
})

// 2. Authenticated console routes outside the regular user's 6 allowed pages redirect to /dashboard/overview.
wrapRouteBeforeLoad(authRouteNode, (pathname) => {
  const user = useAuthStore.getState().auth.user
  const target = getRestrictedAuthenticatedRedirect(pathname, user?.role)
  if (target) {
    throw redirect({ to: target, replace: true })
  }
})

initializeFrontendCache()
installBuildMetadata()

const queryClient = createAppQueryClient(() => {
  void router.navigate({ to: '/500' })
})

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
})

const rootElement = document.querySelector<HTMLElement>('#root')
if (!rootElement) {
  throw new Error('Root element not found')
}

;(function initSystemBranding() {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    const DEFAULT_NAME = '反基米 AntiGemini'
    const DEFAULT_ICON = '/favicon.svg'
    const normalizeName = (raw: unknown) => {
      const s = typeof raw === 'string' ? raw.trim() : ''
      return !s || s === 'New API' ? DEFAULT_NAME : s
    }
    const normalizeLogo = (raw: unknown) => {
      const s = typeof raw === 'string' ? raw.trim() : ''
      return !s || s === '/logo.png' ? DEFAULT_ICON : s
    }
    const apply = (name: string, onlyIfDefault = false) => {
      const current = (document.title || '').trim()
      if (
        onlyIfDefault &&
        current &&
        current !== 'New API' &&
        current !== DEFAULT_NAME
      ) {
        return
      }
      document.title = name
      const metaTitle = document.querySelector(
        'meta[name="title"]',
      ) as HTMLMetaElement | null
      if (metaTitle) metaTitle.setAttribute('content', name)
    }
    const cached = readCachedStatus()
    apply(normalizeName(cached?.system_name), true)
    applyFaviconToDom(normalizeLogo(cached?.logo))

    queryClient
      .fetchQuery({ ...statusQueryOptions, staleTime: 0 })
      .then((s) => {
        apply(normalizeName(s?.system_name), true)
        applyFaviconToDom(normalizeLogo(s?.logo))
      })
      .catch(() => {})
  } catch {
    // ignore
  }
})()

if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="light">
          <FontProvider>
            <DirectionProvider>
              <RouterProvider router={router} />
              {import.meta.env.DEV ? <DevMemberPreviewBar /> : null}
            </DirectionProvider>
          </FontProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
}
