// Records the whole flight as numbered pictures at a steady frame rate, for making a preview film.
// Usage: node scripts/recordFlight.mjs <folder> <width> <height> <frames per second> [url] [workers] [from] [to]
// `from` and `to` are timeline seconds: give them to record only that stretch again.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const [dir, w = '640', h = '360', fps = '24', url = 'http://localhost:5173/', workers = '3', begin = '0', finish = '228'] = process.argv.slice(2)
mkdirSync(dir, { recursive: true })
// Timeline seconds that pass per second of film, by stretch of the journey.
const pace = [[0, 3.2], [36, 2.6], [44, 4], [53, 2.6], [61, 4], [76, 3.6], [108, 3.2], [118, 8], [144, 5], [154, 4], [198, 2.4], [208, 2.6], [215, 3.2]]
const plan = []
for (let t = 0; t < 228;) {
  let v = 1
  for (const [a, s] of pace) v = t >= a ? s : v
  const prev = plan.at(-1)?.v ?? v
  const speed = prev + (v - prev) * 0.12
  plan.push({ t, v: speed })
  t += speed / Number(fps)
}
console.log(plan.length, 'frames,', (plan.length / fps).toFixed(1), 'seconds')
// Work is dealt out in short runs so every browser carries an equal share.
const first = plan.findIndex((p) => p.t >= +begin)
const last = plan.filter((p) => p.t <= +finish).length
const RUN = Math.min(100, Math.ceil((last - first) / +workers))
const runs = Array.from({ length: Math.ceil((last - first) / RUN) }, (_, i) => first + i * RUN)
await Promise.all(Array.from({ length: +workers }, async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => console.log('page error:', e.message))
  await page.addInitScript(() => { window.__hold = true })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__world?.info.ready, null, { timeout: 120000 })
  await page.waitForLoadState('networkidle')
  for (let r; (r = runs.shift()) !== undefined;) {
    const from = r
    // A run up at true pace, so speed and lens are already settled where runs meet.
    for (let i = Math.max(0, from - 14); i < Math.min(last, from + RUN); i++) {
      const data = await page.evaluate(([t, clock, dt, keep]) => {
        window.__world.frame(t, clock, dt)
        return keep ? document.querySelector('canvas').toDataURL('image/jpeg', 0.93) : ''
      }, [plan[i].t, 40 + i / fps, 1 / fps, i >= from])
      if (data) writeFileSync(`${dir}/${String(i).padStart(5, '0')}.jpg`, Buffer.from(data.split(',')[1], 'base64'))
    }
  }
  await browser.close()
}))
