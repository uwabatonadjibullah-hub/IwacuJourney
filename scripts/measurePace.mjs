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
const { flow, stops, walk } = await page.evaluate(async () => {
  const total = window.__journey.segments.at(-1).end
  const hall = await import('/src/world/hall.ts')
  return { flow: Array.from({ length: Math.round(total * 20) }, (_, i) => window.__world.flow(i / 20)), stops: hall.stops, walk: hall.WALK }
})
await browser.close()
if (flow.slice(3600, 3800).every((v) => v < 0.01)) throw new Error('The camera path over Kigali was not ready')
const step = 0.05
// Outside the museum: smooth over about half a second, so the wheel never changes gear suddenly.
const soft = flow.map((_, i) => {
  let s = 0, n = 0
  for (let k = -28; k <= 28; k++) { const t = (i + k) * step; const v = flow[i + k]; if (v === undefined || (t > walk[0] && t < walk[1])) continue; const g = Math.exp(-(k * k) / 96); s += v * g; n += g }
  return n ? s / n : 0
})
// Even a still view takes some wheel to cross, so nothing is skipped.
const REST = 0.12
// Big falls should still feel bigger than a stroll, so the sharing out is softened rather than exact.
const SOFTEN = 0.65
// In the museum every frame gets the same: so much wheel to stand before it, and so much to walk to the next.
const STAND = 1.1
const GO = 2.4
const share = (t) => {
  const at = stops.find(([a, b]) => t >= a && t <= b)
  if (at) return STAND / (Math.min(at[1], walk[1]) - at[0])
  const next = stops.find(([a]) => a > t)
  const from = stops[stops.indexOf(next) - 1]?.[1] ?? walk[0]
  return GO / (next[0] - from)
}
// Exact shares over each small step, so that a short stop keeps its full measure.
const inside = (i) => { let s = 0; for (let k = 0; k < 20; k++) s += share(Math.min(walk[1] - 1e-4, Math.max(walk[0] + 1e-4, (i + (k + 0.5) / 20) * step))); return s / 20 }
const weights = soft.map((v, i) => { const t = (i + 0.5) * step; return +(t > walk[0] && t < walk[1] ? inside(i) : REST + v ** SOFTEN).toFixed(3) })
writeFileSync(new URL('../src/config/pace.json', import.meta.url), JSON.stringify({ step, weights }) + '\n')
const sum = weights.reduce((a, b) => a + b, 0) * step
console.log('felt length', sum.toFixed(1), 'peak', Math.max(...weights).toFixed(2))
for (let t = 0; t < 228; t += 6) console.log(String(t).padStart(4), weights.slice(t * 20, t * 20 + 120).filter((_, i) => i % 5 === 0).map((v) => v.toFixed(2)).join(' '))
