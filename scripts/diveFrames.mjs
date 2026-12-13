// Captures frames through every transition, to check the dive reads as one continuous move.
// Usage: node scripts/diveFrames.mjs [url] [viewport: desktop|mobile] [frames per transition]
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const url = process.argv[2] ?? 'http://localhost:5173/'
const vpName = process.argv[3] ?? 'desktop'
const perTransition = Number(process.argv[4] ?? 5)
const vp = vpName === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 }
const outDir = new URL('../shots/dive/', import.meta.url).pathname
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 })
page.on('pageerror', (e) => console.log('page error:', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('console error:', m.text()) })
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
const segs = await page.evaluate(() => window.__journey.segments)
for (let k = 0; k < segs.length - 1; k++) {
  const a = segs[k].holdEnd
  const b = segs[k + 1].holdStart
  for (let f = 0; f <= perTransition; f++) {
    const t = a + ((b - a) * f) / perTransition
    await page.evaluate((t) => window.__journey.seek(t), t)
    // Wait until the scrubbed playhead has settled on the target time.
    await page.waitForFunction((t) => Math.abs(window.__journey.getTime() - t) < 0.02, t, { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(250)
    const name = `${vpName}_${segs[k].id}to${segs[k + 1].id}_${String(f).padStart(2, '0')}.png`
    await page.screenshot({ path: outDir + name })
  }
  console.log(`${segs[k].id} to ${segs[k + 1].id}: ${perTransition + 1} frames`)
}
await browser.close()
