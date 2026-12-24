// Renders chosen moments of the flight to pictures, by stepping the 3D world directly.
// Usage: node scripts/flightFrames.mjs <folder> <width> <height> <time,time,...> [url] [workers]
// A range such as 0:228:4 also works.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const [dir = 'shots/flight', w = '640', h = '400', list = '0:228:6', url = 'http://localhost:5173/', workers = '3'] = process.argv.slice(2)
mkdirSync(dir, { recursive: true })
let times = []
for (const part of list.split(',')) {
  const [a, b, c] = part.split(':').map(Number)
  if (b === undefined) times.push(a)
  else for (let i = 0; a + i * c <= b + 1e-6; i++) times.push(+(a + i * c).toFixed(3))
}
const n = Math.min(Number(workers), times.length)
const size = Math.ceil(times.length / n)
await Promise.all(Array.from({ length: n }, async (_, k) => {
  const mine = times.slice(k * size, (k + 1) * size)
  if (!mine.length) return
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 })
  const seen = new Set()
  const say = (m) => { if (!seen.has(m)) { seen.add(m); console.log(m.slice(0, 1500)) } }
  page.on('pageerror', (e) => say('page error: ' + e.stack))
  page.on('console', (m) => { if (m.type() === 'error' || /THREE|shader|GL/i.test(m.text())) say(`${m.type()}: ${m.text()}`) })
  await page.addInitScript(() => { window.__hold = true })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__world?.info.ready, null, { timeout: 120000 })
  await page.waitForLoadState('networkidle')
  for (const t of mine) {
    const r = await page.evaluate((t) => {
      const W = window.__world
      const c = document.querySelector('canvas')
      // Two short steps first, so speed and smoothing are what they would be in motion.
      W.frame(t - 0.08, t - 0.08 + 40, 0.4)
      W.frame(t, t + 40, 0.08)
      return [c.toDataURL('image/jpeg', 0.92), W.info.calls, W.info.triangles, W.info.stage, Math.round(W.info.alt)]
    }, t)
    writeFileSync(`${dir}/f${String(Math.round(t * 100)).padStart(5, '0')}.jpg`, Buffer.from(r[0].split(',')[1], 'base64'))
    console.log(t, r[3], 'height', r[4], 'calls', r[1], 'tris', r[2])
  }
  await browser.close()
}))
