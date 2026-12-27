// Measures how fast the flight feels at every moment, and writes src/config/pace.json.
// Felt speed is how quickly the view turns, plus how quickly the camera closes on what is around it.
// Scrolling is then shared out so that one turn of the wheel always feels like the same distance.
// Run it again whenever the camera path or the chapter timings change: npm run pace
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] ?? 'http://localhost:5173/'
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 320, height: 200 } })
await page.addInitScript(() => { window.__hold = true })
await page.goto(url)
await page.waitForFunction(() => window.__world?.info.ready, null, { timeout: 90000 })
const flow = await page.evaluate(() => {
  const total = window.__journey.segments.at(-1).end
  return Array.from({ length: Math.round(total * 10) }, (_, i) => window.__world.flow(i / 10))
})
await browser.close()
if (flow.slice(1800, 1900).every((v) => v < 0.01)) throw new Error('The camera path over Kigali was not ready')
// Smooth over about half a second, so the wheel never changes gear suddenly.
const step = 0.1
const soft = flow.map((_, i) => {
  let s = 0, n = 0
  for (let k = -14; k <= 14; k++) { const v = flow[i + k]; if (v === undefined) continue; const g = Math.exp(-(k * k) / 24); s += v * g; n += g }
  return s / n
})
// Even a still view takes some wheel to cross, so nothing is skipped.
const REST = 0.12
// Big falls should still feel bigger than a stroll, so the sharing out is softened rather than exact.
const SOFTEN = 0.65
// The walk of one hundred days, after frame 6, is the slowest part of the hall: it takes more wheel for the same way.
const ramp = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x) }
const care = (t) => 1 + 1.3 * ramp(148, 149, t) * (1 - ramp(153.4, 154.6, t))
const every = 2
const weights = []
for (let i = 0; i < soft.length; i += every) weights.push(+((REST + (soft.slice(i, i + every).reduce((a, b) => a + b, 0) / every) ** SOFTEN) * care(i * step)).toFixed(3))
writeFileSync(new URL('../src/config/pace.json', import.meta.url), JSON.stringify({ step: 0.2, weights }) + '\n')
const sum = weights.reduce((a, b) => a + b, 0) * step * every
console.log('felt length', sum.toFixed(1), 'peak', Math.max(...weights).toFixed(2))
for (let t = 0; t < 228; t += 6) console.log(String(t).padStart(4), weights.slice(t * 5, t * 5 + 30).map((v) => v.toFixed(2)).join(' '))
