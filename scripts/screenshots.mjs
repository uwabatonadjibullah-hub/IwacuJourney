// Screenshots of every chapter stop on desktop and mobile, and a console error report.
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
const IGNORED = /THREE\.Clock|GPU stall|GL Driver Message/

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let errors = 0
for (const vp of viewports) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 })
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !IGNORED.test(m.text())) {
      console.log(`[${vp.name}] console ${m.type()}: ${m.text()}`)
      if (m.type() === 'error') errors++
    }
  })
  page.on('pageerror', (e) => { console.log(`[${vp.name}] page error: ${e.message}`); errors++ })
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  const ids = await page.evaluate(() => window.__journey.segments.map((s) => s.id))
  const stats = []
  for (let i = 0; i < ids.length; i++) {
    await page.evaluate((i) => new Promise((r) => window.__journey.goToChapter(i, r)), i)
    await page.waitForTimeout(2600) // scrub smoothing and title fade settle
    const st = await page.evaluate(() => window.__journey.state())
    const calls = await page.evaluate(() => window.__gl?.info.render.calls ?? -1)
    stats.push(`${ids[i]} ${calls}`)
    if (calls > 150) { console.log(`[${vp.name}] ${ids[i]} has ${calls} draw calls, over the budget of 150`); errors++ }
    const ok = st.index === i && st.phase === 'hold'
    if (!ok) { console.log(`[${vp.name}] stop ${ids[i]} NOT reached: ${JSON.stringify(st)}`); errors++ }
    await page.screenshot({ path: `${outDir}${vp.name}_${ids[i]}.png` })
  }
  console.log(`[${vp.name}] ${ids.length} chapter stops captured. Draw calls per stop: ${stats.join(', ')}`)
  await page.close()
}
await browser.close()
console.log(errors ? `${errors} problem(s)` : 'No console errors, every stop reached')
process.exit(errors ? 1 : 0)
