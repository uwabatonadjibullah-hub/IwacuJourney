// Takes Playwright screenshots of the app and reports console errors.
// Usage: npm run shots  (expects the dev server on http://localhost:5173, or pass a URL)
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const url = process.argv[2] ?? 'http://localhost:5173/'
const outDir = new URL('../shots/', import.meta.url).pathname
mkdirSync(outDir, { recursive: true })

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
]

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let errors = 0
for (const vp of viewports) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 })
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { console.log(`[${vp.name}] console ${m.type()}: ${m.text()}`); if (m.type() === 'error') errors++ } })
  page.on('pageerror', (e) => { console.log(`[${vp.name}] page error: ${e.message}`); errors++ })
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  const font = await page.evaluate(async () => {
    await document.fonts.ready
    const h1 = document.querySelector('h1')
    return { family: h1 && getComputedStyle(h1).fontFamily, loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`) }
  })
  console.log(`[${vp.name}] fonts`, JSON.stringify(font))
  await page.screenshot({ path: `${outDir}${vp.name}_ch01Enter.png` })
  await page.close()
}
await browser.close()
console.log(errors ? `${errors} console error(s)` : 'No console errors')
process.exit(errors ? 1 : 0)
