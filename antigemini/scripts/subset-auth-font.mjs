// Fetches the display font of the sign-in pages: Noto Sans SC 900 (SIL OFL 1.1),
// cut to their titles. Run it again when a title changes:
//   node antigemini/scripts/subset-auth-font.mjs
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const read = (name) => readFileSync(new URL(`../src/overrides/${name}`, import.meta.url), 'utf8')
const pages = ['auth-layout.tsx', 'auth/auth-page.tsx', 'auth/wechat-panel.tsx', 'launcher-auth/index.tsx'].map(read).join('\n')
const titles = [/<h2[\s\S]*?<\/h2>/g, /say=?\s*=\s*\{?\[[^\]]*\]/g, /const title = .*/g, /<text [^>]*>[^<]*/g]
  .flatMap((re) => pages.match(re) ?? [])
  .join('')
// The titles of upstream's own pages in the same layout.
const upstream = '忘记密码重置密码安全验证双重身份验证'
const ascii = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i))
const text = [...new Set([...ascii, ...((titles + upstream).match(/[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/g) ?? [])])].sort().join('')

// curl follows the shell's proxy; only a browser's User-Agent is given woff2.
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
const curl = (...args) => execFileSync('curl', ['-sfL', '--retry', '3', '--retry-all-errors', '-m', '30', '-A', ua, ...args], { maxBuffer: 1e8 })
const css = curl(`https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@900&text=${encodeURIComponent(text)}`).toString()
const url = css.match(/url\((https:[^)]+)\) format\('woff2'\)/)?.[1]
if (!url) throw new Error(`no woff2 in the reply:\n${css.slice(0, 400)}`)
const out = fileURLToPath(new URL('../public/fonts/ag-auth-900.woff2', import.meta.url))
curl(url, '-o', out)
console.log(`${text.length} characters -> ${out} (${(readFileSync(out).length / 1024).toFixed(0)} KB)`)
console.log(text.replace(/[!-~]/g, ''))
