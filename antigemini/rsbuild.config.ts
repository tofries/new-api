import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import type { IncomingMessage, ClientRequest } from 'node:http'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WEB_DIR = path.resolve(__dirname, '../web')
const webRequire = createRequire(path.resolve(WEB_DIR, 'package.json'))

const { defineConfig } = webRequire('@rsbuild/core')
const { pluginReact } = webRequire('@rsbuild/plugin-react')
const { pluginTailwindcss } = webRequire('@rsbuild/plugin-tailwindcss')
const { tanstackRouter } = webRequire('@tanstack/router-plugin/rspack')

const UPSTREAM_ORIGIN =
  process.env.VITE_REACT_APP_SERVER_URL || 'https://test.antigemini.com'
const GROWTH_ORIGIN =
  process.env.ANTIGEMINI_GROWTH_URL || 'http://127.0.0.1:8787'

/**
 * Exact upstream-file replacement map.
 * Matches canonical resolved resource paths so both `@/...` aliases and relative imports
 * (such as `../auth-layout`) are cleanly redirected without editing a single upstream file.
 */
const MODULE_OVERRIDES = new Map<string, string>([
  [
    path.resolve(WEB_DIR, 'src/lib/constants.ts'),
    path.resolve(__dirname, 'src/overrides/constants.ts'),
  ],
  [
    path.resolve(WEB_DIR, 'src/lib/currency.ts'),
    path.resolve(__dirname, 'src/overrides/currency.ts'),
  ],
  [
    path.resolve(WEB_DIR, 'src/components/layout/components/footer.tsx'),
    path.resolve(__dirname, 'src/overrides/footer.tsx'),
  ],
  [
    path.resolve(WEB_DIR, 'src/features/home/index.tsx'),
    path.resolve(__dirname, 'src/overrides/home/index.tsx'),
  ],
  [
    path.resolve(WEB_DIR, 'src/features/auth/auth-layout.tsx'),
    path.resolve(__dirname, 'src/overrides/auth-layout.tsx'),
  ],
  [
    path.resolve(WEB_DIR, 'src/features/auth/components/oauth-providers.tsx'),
    path.resolve(__dirname, 'src/overrides/oauth-providers.tsx'),
  ],
  [
    path.resolve(
      WEB_DIR,
      'src/features/auth/sign-up/components/sign-up-form.tsx',
    ),
    path.resolve(__dirname, 'src/overrides/sign-up-form.tsx'),
  ],
  [
    path.resolve(
      WEB_DIR,
      'src/features/auth/sign-in/components/user-auth-form.tsx',
    ),
    path.resolve(__dirname, 'src/overrides/user-auth-form.tsx'),
  ],
  [
    path.resolve(
      WEB_DIR,
      'src/features/security/components/dialogs/wechat-bind-dialog.tsx',
    ),
    path.resolve(__dirname, 'src/overrides/wechat-bind-dialog.tsx'),
  ],
  [
    path.resolve(WEB_DIR, 'src/hooks/use-top-nav-links.ts'),
    path.resolve(__dirname, 'src/overrides/use-top-nav-links.ts'),
  ],
  [
    path.resolve(WEB_DIR, 'src/hooks/use-sidebar-data.ts'),
    path.resolve(__dirname, 'src/overrides/use-sidebar-data.ts'),
  ],
  [
    path.resolve(
      WEB_DIR,
      'src/features/dashboard/components/overview/overview-dashboard.tsx',
    ),
    path.resolve(__dirname, 'src/overrides/overview/index.tsx'),
  ],
  [
    path.resolve(WEB_DIR, 'src/features/wallet/index.tsx'),
    path.resolve(__dirname, 'src/overrides/wallet/index.tsx'),
  ],
  [
    path.resolve(
      WEB_DIR,
      'src/features/wallet/components/affiliate-rewards-card.tsx',
    ),
    path.resolve(__dirname, 'src/overrides/wallet/affiliate-rewards-card.tsx'),
  ],
  [
    path.resolve(WEB_DIR, 'src/features/errors/general-error.tsx'),
    path.resolve(__dirname, 'src/overrides/errors/general-error.tsx'),
  ],
  [
    path.resolve(WEB_DIR, 'src/features/errors/maintenance-error.tsx'),
    path.resolve(__dirname, 'src/overrides/errors/maintenance-error.tsx'),
  ],
  [
    path.resolve(WEB_DIR, 'src/lib/handle-server-error.ts'),
    path.resolve(__dirname, 'src/overrides/handle-server-error.ts'),
  ],
  [
    path.resolve(WEB_DIR, 'src/components/ui/sonner.tsx'),
    path.resolve(__dirname, 'src/overrides/sonner.tsx'),
  ],
  [
    path.resolve(WEB_DIR, 'src/components/profile-dropdown.tsx'),
    path.resolve(__dirname, 'src/overrides/profile-dropdown.tsx'),
  ],
  [
    path.resolve(
      WEB_DIR,
      'src/components/layout/components/mobile-drawer.tsx',
    ),
    path.resolve(__dirname, 'src/overrides/mobile-drawer.tsx'),
  ],
  [
    path.resolve(
      WEB_DIR,
      'src/components/layout/components/authenticated-layout.tsx',
    ),
    path.resolve(__dirname, 'src/overrides/authenticated-layout.tsx'),
  ],
  [
    path.resolve(
      WEB_DIR,
      'src/features/playground/components/message/message-error.tsx',
    ),
    path.resolve(__dirname, 'src/overrides/playground/message-error.tsx'),
  ],
])

class AntiGeminiModuleOverridePlugin {
  apply(compiler: {
    hooks: {
      normalModuleFactory: {
        tap: (
          name: string,
          cb: (nmf: {
            hooks: {
              afterResolve: {
                tap: (
                  name: string,
                  cb: (resolveData: {
                    context?: string
                    request?: string
                    contextInfo?: { issuer?: string }
                    createData?: {
                      request?: string
                      resource?: string
                      userRequest?: string
                    }
                  }) => void,
                ) => void
              }
            }
          }) => void,
        ) => void
      }
    }
  }) {
    compiler.hooks.normalModuleFactory.tap('AntiGeminiModuleOverridePlugin', (nmf) => {
      nmf.hooks.afterResolve.tap('AntiGeminiModuleOverridePlugin', (resolveData) => {
        const res = resolveData.createData?.resource
        if (!res) return
        const clean = res.split('?')[0]
        const replacement = MODULE_OVERRIDES.get(clean)
        if (!replacement || !resolveData.createData) return

        // Never redirect when an override file imports its own genuine upstream counterpart
        // (or explicitly uses `@upstream/`), while still redirecting cross-imports like `@/lib/currency`.
        const issuer = resolveData.contextInfo?.issuer
        const resolvedIssuer = issuer ? path.resolve(issuer.split('?')[0]) : ''
        if (
          resolvedIssuer === replacement ||
          resolveData.request?.startsWith('@upstream/')
        ) {
          return
        }

        const query = res.includes('?') ? res.slice(res.indexOf('?')) : ''
        // Rewrite resource, userRequest AND request so Rspack assigns the override its own
        // distinct module identifier (preventing cache collision when the override imports upstream).
        resolveData.createData.resource = replacement + query
        if (resolveData.createData.userRequest) {
          resolveData.createData.userRequest = resolveData.createData.userRequest.replace(
            clean,
            replacement,
          )
        }
        if (resolveData.createData.request) {
          resolveData.createData.request = resolveData.createData.request.replace(
            clean,
            replacement,
          )
        }
      })
    })
  }
}

function makeAuthProxy(target: string) {
  return {
    target,
    changeOrigin: true,
    secure: true,
    on: {
      proxyReq(proxyReq: ClientRequest) {
        if (proxyReq.getHeader('origin')) {
          proxyReq.setHeader('origin', target)
        }
        if (proxyReq.getHeader('referer')) {
          proxyReq.setHeader('referer', `${target}/`)
        }
      },
      proxyRes(proxyRes: IncomingMessage) {
        const raw = proxyRes.headers['set-cookie']
        if (!raw) return
        proxyRes.headers['set-cookie'] = raw.map((cookie) =>
          cookie.replace(/;\s*Secure/gi, '').replace(/;\s*Domain=[^;]+/gi, ''),
        )
      },
    },
  }
}

export default defineConfig(({ envMode }: { envMode: string }) => {
  const isProd = envMode === 'production'

  const devProxy: Record<string, ReturnType<typeof makeAuthProxy> | Record<string, unknown>> = {
    '/api/ag': {
      target: GROWTH_ORIGIN,
      changeOrigin: true,
      secure: false,
    },
    '/api': makeAuthProxy(UPSTREAM_ORIGIN),
    '/v1': makeAuthProxy(UPSTREAM_ORIGIN),
    '/mj': makeAuthProxy(UPSTREAM_ORIGIN),
    '/pg': makeAuthProxy(UPSTREAM_ORIGIN),
    '/downloads/': makeAuthProxy(UPSTREAM_ORIGIN),
    '/media/': makeAuthProxy(UPSTREAM_ORIGIN),
  }

  return {
    plugins: [pluginReact(), pluginTailwindcss({ optimize: false })],
    splitChunks: {
      preset: 'default',
      cacheGroups: {
        'vendor-react': {
          test: /node_modules[\\/](react|react-dom)[\\/]/,
          name: 'vendor-react',
          chunks: 'all',
          priority: 0,
          enforce: true,
        },
        'vendor-ui-primitives': {
          test: /node_modules[\\/](@base-ui|@radix-ui)[\\/]/,
          name: 'vendor-ui-primitives',
          chunks: 'all',
          priority: 0,
          enforce: true,
        },
        'vendor-tanstack': {
          test: /node_modules[\\/]@tanstack[\\/]/,
          name: 'vendor-tanstack',
          chunks: 'all',
          priority: 0,
          enforce: true,
        },
      },
    },
    source: {
      entry: {
        index: path.resolve(__dirname, 'src/main.tsx'),
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(WEB_DIR, 'src'),
        gsap: path.resolve(__dirname, 'node_modules/gsap'),
      },
    },
    html: {
      template: path.resolve(__dirname, 'index.html'),
    },
    server: {
      host: process.env.HOST || '10.0.0.2',
      port: Number(process.env.PORT || 5173),
      strictPort: false,
      publicDir: { name: path.resolve(__dirname, 'public'), copyOnBuild: true },
      proxy: devProxy,
    },
    output: {
      minify: isProd,
      target: 'web',
      cleanDistPath: isProd,
      distPath: {
        root: path.resolve(__dirname, 'dist'),
      },
      copy: [
        {
          from: path.resolve(WEB_DIR, 'public'),
          to: '.',
          globOptions: { ignore: ['**/logo.png', '**/favicon.ico'] },
        },
      ],
    },
    performance: {
      removeConsole: isProd ? ['log'] : false,
      buildCache: false,
    },
    tools: {
      rspack: {
        resolve: {
          modules: [
            path.resolve(WEB_DIR, 'node_modules'),
            path.resolve(__dirname, 'node_modules'),
            'node_modules',
          ],
        },
        plugins: [
          new AntiGeminiModuleOverridePlugin(),
          tanstackRouter({
            target: 'react',
            routesDirectory: './src/routes',
            generatedRouteTree: path.resolve(__dirname, '.rsbuild/routeTree.gen.ts'),
            autoCodeSplitting: isProd,
          }),
        ],
      },
    },
  }
})
