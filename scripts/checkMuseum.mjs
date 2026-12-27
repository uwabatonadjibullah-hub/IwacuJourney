// The museum: frames open where they are clicked, their words drop down, and the walk carries on afterwards.
// Pass a folder as the second argument to keep a picture of each step.
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const url = process.argv[2] ?? 'http://localhost:5173/'
const out = process.argv[3]
if (out) mkdirSync(out, { recursive: true })
let failures = 0
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures++ }
const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function open(browser, options, time) {
  const context = await browser.newContext({ deviceScaleFactor: 1, ...options })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`) })
  // The world is stepped by hand, a few long steps at a time, so a slow machine sees the same as a fast one.
  await page.addInitScript(() => { window.__hold = true })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__world?.info.ready, null, { timeout: 60000 })
  await page.waitForTimeout(1200)
  const step = (n = 1) => page.evaluate((c) => { for (let k = 0; k < c; k++) { window.__clock = (window.__clock ?? 100) + 0.5; window.__world.frame(window.__journey.getTime(), window.__clock, 0.5) } }, n)
  const tools = {
    step,
    page, errors, context,
    seek: async (t) => { await page.evaluate((q) => window.__journey.seek(q), t); await page.waitForTimeout(500); await step(2) },
    time: () => page.evaluate(() => window.__journey.getTime()),
    state: () => page.evaluate(() => { const m = window.__journey.museum; const i = m.state().open; return i < 0 ? null : m.stories[i].id }),
    /** The middle of what can be clicked for one exhibit, found by asking the world itself. */
    find: (id) => page.evaluate((want) => {
      const m = window.__journey.museum
      const n = m.stories.findIndex((s) => s.id === want)
      let x = 0, y = 0, c = 0
      for (let a = 0; a < window.innerWidth; a += 8) for (let b = 0; b < window.innerHeight; b += 8) if (m.pick(a, b) === n) { x += a; y += b; c++ }
      return c > 12 ? { x: x / c, y: y / c } : null
    }, id),
    /** Waits until the camera stands still in front of the frame. */
    still: async () => {
      for (let k = 0; k < 14; k++) { await step(); if (await page.evaluate(() => window.__journey.museum.view() === 'still')) return true }
      return false
    },
    shot: async (name) => { if (out) await page.screenshot({ path: `${out}/${name}.png` }) },
  }
  await tools.seek(time)
  return tools
}

async function desktop(browser) {
  const w = await open(browser, { viewport: { width: 1000, height: 640 } }, 122.6)
  const { page } = w
  check(await page.locator('.museumHint').isVisible(), 'desktop: the hall says that frames can be opened')
  const at = await w.find('drums')
  check(!!at, 'desktop: the frame of the drums is in sight')
  await page.mouse.move(at.x, at.y); await w.step(3)
  check(await page.evaluate(() => document.body.style.cursor) === 'pointer', 'desktop: the pointer shows that it can be clicked')
  await w.shot('hover')
  await page.mouse.click(at.x, at.y); await page.waitForTimeout(300)
  check(await w.state() === 'drums', 'desktop: a click opens that frame')
  check(await w.still(), 'desktop: the camera comes to stand in front of it')
  const text = await page.locator('.museumPanel').innerText()
  check(text.includes('Drums and the royal code') && text.includes('abiru') && text.includes('Wikimedia Commons'), 'desktop: title, story and picture credit are there')
  await w.shot('open')
  const from = await w.time()
  await page.waitForTimeout(1200)
  check(Math.abs(await w.time() - from) < 0.01, 'desktop: the journey waits while the visitor reads')
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300)
  check(await w.state() === 'frame02', 'desktop: the arrow key goes to the next frame')
  await w.still(); await w.shot('window')
  await page.getByRole('button', { name: 'Previous' }).click(); await page.waitForTimeout(300)
  check(await w.state() === 'drums', 'desktop: Previous goes back')
  await page.keyboard.press('Escape'); await page.waitForTimeout(700)
  check(await w.state() === null && await page.locator('.museumPanel').count() === 0, 'desktop: Escape closes the frame')
  await w.still()
  const rest = await w.time()
  await page.mouse.move(640, 300); await page.mouse.wheel(0, 500); await page.waitForTimeout(1800)
  check(await w.time() > rest + 0.2, 'desktop: the wheel walks on afterwards')
  check(w.errors.length === 0, `desktop: no errors ${w.errors.join('; ')}`)
  await w.context.close()
}

async function list(browser) {
  const w = await open(browser, { viewport: { width: 1000, height: 640 } }, 130)
  const { page } = w
  await page.getByRole('button', { name: 'All frames' }).click()
  const names = page.locator('.museumIndex button')
  check(await names.count() === 45, `list: every frame is listed (${await names.count()})`)
  await w.shot('list')
  await names.filter({ hasText: 'The 1994 Genocide against the Tutsi' }).click(); await page.waitForTimeout(400)
  check(await w.state() === 'frame06', 'list: a name opens its frame')
  await w.still(); await page.waitForTimeout(900); await w.shot('quiet')
  await page.getByRole('button', { name: 'Next' }).click(); await w.still(); await page.waitForTimeout(600); await w.shot('nightSix')
  check(await w.state() === 'nightSix', 'list: Next goes on to the night of 6 April')
  const days = await page.evaluate(() => { const s = window.__journey.museum.stories; const a = s.findIndex((f) => f.id === 'frame06'); const b = s.findIndex((f) => f.id === 'frame07'); return s.slice(a, b).map((f) => ({ id: f.id, quiet: !!f.quiet })) })
  check(days.length === 14 && days.every((f) => f.quiet) && days.at(-1).id === 'remember', `list: the hundred days follow in order, all of them quiet (${days.length - 1})`)
  await page.mouse.move(640, 160); await page.waitForTimeout(1300); await page.mouse.wheel(0, 300); await page.waitForTimeout(500)
  check(await w.state() === null, 'list: scrolling beside the words closes the frame')
  // Every picture and every word is in place.
  const missing = await page.evaluate(async () => {
    const bad = []
    for (const s of window.__journey.museum.stories) {
      if (!s.title || !s.text.length || !s.source) bad.push(s.id)
      if (s.picture) { const r = await fetch(`/museum/${s.picture.file}.webp`); if (!(r.headers.get('content-type') ?? '').startsWith('image')) bad.push(s.picture.file) }
    }
    return bad
  })
  check(missing.length === 0, `list: every frame has its words and its picture ${missing.join(' ')}`)
  check(w.errors.length === 0, `list: no errors ${w.errors.join('; ')}`)
  await w.context.close()
}

/** The walk of one hundred days: dim, still and slow, and every picture can be opened from the walk. */
async function days(browser) {
  const w = await open(browser, { viewport: { width: 1000, height: 640 } }, 150)
  const { page } = w
  await w.shot('days')
  const pose = () => page.evaluate(() => window.__world.camera.matrixWorld.elements.map((v) => +v.toFixed(4)).join())
  const a = await pose(); await w.step(6)
  check(a === await pose(), 'days: the picture stands perfectly still when the visitor does')
  check(await page.locator('.museumHint').isVisible(), 'days: the frames can still be found by keyboard')
  const seen = new Set()
  for (let t = 147.8; t <= 154.4; t += 0.5) {
    await w.seek(t)
    for (const id of await page.evaluate(() => { const m = window.__journey.museum; const s = new Set(); for (let x = 0; x < innerWidth; x += 25) for (let y = 0; y < innerHeight; y += 25) { const i = m.pick(x, y); if (i >= 0 && m.stories[i].quiet) s.add(m.stories[i].id) } return [...s] })) seen.add(id)
  }
  seen.delete('frame06')
  check(seen.size === 13, `days: each of the pictures comes within reach on the way (${seen.size})`)
  check(w.errors.length === 0, `days: no errors ${w.errors.join('; ')}`)
  await w.context.close()
}

async function phone(browser) {
  const w = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 133.5)
  const { page } = w
  const at = await w.find('musinga') ?? await w.find('frame04')
  check(!!at, 'phone: a frame is in sight')
  await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(400)
  const id = await w.state()
  check(id === 'musinga' || id === 'frame04', `phone: a tap opens it (${id})`)
  check(!(await page.evaluate(() => window.__journey.playing())), 'phone: the same tap does not start the journey')
  await w.still(); await w.shot('phone')
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  check(wide, 'phone: nothing is wider than the screen')
  await page.getByRole('button', { name: 'Close this frame' }).tap(); await page.waitForTimeout(700)
  check(await w.state() === null, 'phone: the cross closes it')
  // Playing, opened, closed: the journey plays on.
  await page.evaluate(() => window.__journey.play()); await page.waitForTimeout(400)
  await page.evaluate(() => window.__journey.museum.open(14)); await page.waitForTimeout(400)
  check(!(await page.evaluate(() => window.__journey.playing())), 'phone: opening a frame pauses the journey')
  await page.evaluate(() => window.__journey.museum.close()); await page.waitForTimeout(400)
  check(await page.evaluate(() => window.__journey.playing()), 'phone: closing it plays on')
  check(w.errors.length === 0, `phone: no errors ${w.errors.join('; ')}`)
  await w.context.close()
}

const parts = { desktop, list, days, phone }
const only = process.argv[4]
await Promise.all(Object.entries(parts).filter(([n]) => !only || n === only).map(async ([name, run]) => {
  const browser = await launch()
  try { await run(browser) } catch (e) { check(false, `${name}: ${e.message.split('\n')[0]}`) } finally { await browser.close() }
}))
console.log(failures ? `${failures} museum checks failed` : 'All museum checks passed')
process.exit(failures ? 1 : 0)
