import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const WEB_DIR = path.resolve(__dirname, '../web')
const webRequire = createRequire(path.resolve(WEB_DIR, 'package.json'))

function resolveFromWebNodeModules(): Plugin {
  return {
    name: 'antigemini-web-node-modules',
    async resolveId(source, importer, options) {
      if (
        !importer ||
        source.startsWith('.') ||
        source.startsWith('/') ||
        source.startsWith('@/') ||
        source.startsWith('\0')
      ) {
        return null
      }
      if (!importer.replaceAll('\\', '/').includes('/antigemini/')) {
        return null
      }
      const resolved = await this.resolve(
        source,
        path.resolve(WEB_DIR, 'src/main.tsx'),
        { ...options, skipSelf: true },
      )
      if (resolved) return resolved
      try {
        return webRequire.resolve(source)
      } catch {
        return null
      }
    },
  }
}

export default {
  root: WEB_DIR,
  plugins: [resolveFromWebNodeModules()],
  server: {
    fs: {
      allow: [ROOT],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(WEB_DIR, 'src'),
      gsap: path.resolve(__dirname, 'node_modules/gsap'),
      react: path.resolve(WEB_DIR, 'node_modules/react'),
      'react-dom': path.resolve(WEB_DIR, 'node_modules/react-dom'),
    },
  },
  test: {
    environment: 'jsdom',
    server: {
      deps: { inline: [/@lobehub\//, /antd-style/] },
    },
    setupFiles: ['./src/test-setup.ts'],
    testTimeout: 20000,
    clearMocks: true,
    restoreMocks: true,
    include: ['../antigemini/src/**/*.{test,spec}.{ts,tsx}'],
  },
}
