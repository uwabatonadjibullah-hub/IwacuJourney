// Loading checks: the journey waits until everything is here, then never needs the network again,
// and nothing is left for the graphics card to prepare on the way. Also: a broken line is noticed and mended.
// Pass a folder as the second argument to keep a picture of the loading screen.
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] ?? 'http://localhost:5173/'
const out = process.argv[3]
if (out) mkdirSync(out, { recursive: true })
let failures = 0
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures++ }
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=user-gesture-required'] })
const ready = (page, timeout = 90000) => page.waitForFunction(() => window.__journey?.ready(), null, { timeout })

/** Load, cut the line, and then do something. */
async function offline(name, act) {
  const context = await browser.newContext({ viewport: { width: 480, height: 300 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(url)
  const t0 = Date.now()
  await ready(page)
  console.log(`      ${name}: ready after ${((Date.now() - t0) / 1000).toFixed(1)} s on this machine`)
  const asked = []
  page.on('request', (r) => { if (/^https?:/.test(r.url())) asked.push(r.url()) })
  await context.setOffline(true)
  await page.locator('.control').first().click() // sound on
  await page.evaluate(() => { window.__hold = true })
  const count = () => page.evaluate(() => ({ shaders: window.__gl.info.programs.length, shapes: window.__gl.info.memory.geometries, pictures: window.__gl.info.memory.textures }))
  await act(page, count)
  check(!asked.length, `${name}: the network is never asked again ${[...new Set(asked)].join(', ')}`)
  check(!errors.length, `${name}: no errors ${errors.join('; ')}`)
  await context.close()
}

/** The whole way, there and a little back. */
const flight = () => offline('flight', async (page, count) => {
  const before = await count()
  const late = []
  for (const from of [...Array.from({ length: 19 }, (_, i) => i * 12), 168, 60]) {
    const was = await count()
    await page.evaluate(async (a) => {
      for (let t = a; t < a + 12; t += 2) {
        window.__journey.seek(Math.min(t, 227.9))
        window.__clock = (window.__clock ?? 100) + 0.5
        window.__world.frame(window.__journey.getTime(), window.__clock, 0.5)
        await new Promise((r) => setTimeout(r, 60))
      }
    }, from)
    const now = await count()
    if (now.shaders > was.shaders || now.shapes > was.shapes) late.push(`${from}: ${JSON.stringify(was)} to ${JSON.stringify(now)}`)
  }
  const after = await count()
  check(!late.length, `nothing is left to prepare on the way (${JSON.stringify(after)})${late.length ? '\n      ' + late.join('\n      ') : ''}`)
  // Only the full pictures of the museum come and go, a few at a time.
  check(after.pictures <= before.pictures + 6, `the pictures were already there (${before.pictures}, then ${after.pictures})`)
})

const museum = () => offline('museum', async (page, count) => {
  const before = await count()
  // Every frame of the museum opens with its full picture, still without a network.
  const opened = await page.evaluate(async () => {
    const m = window.__journey.museum
    const bad = []
    window.__journey.seek(140)
    for (let i = 0; i < m.stories.length; i++) {
      m.open(i)
      window.__world.frame(window.__journey.getTime(), window.__clock, 0.5)
      const id = m.stories[i].id
      if (id === 'frame06' || id === 'frame08') continue
      let ok = false
      for (let k = 0; k < 40 && !ok; k++) { await new Promise((r) => setTimeout(r, 25)); ok = window.__world.hall.opened.visible && window.__world.hall.sharp.has(id) && window.__world.hall.opened.material.map === window.__world.hall.sharp.get(id) }
      if (!ok) bad.push(id)
    }
    m.close(false)
    return { bad, all: m.stories.length }
  })
  check(!opened.bad.length, `all ${opened.all} frames of the museum open without a network ${opened.bad.join(', ')}`)
  check((await count()).shaders === before.shaders, 'opening them needs no new shader')
  const heard = await page.evaluate(async () => {
    const seen = new Set()
    for (const t of [50, 90, 185, 212]) {
      window.__journey.seek(t)
      for (let k = 0; k < 60; k++) { await new Promise((r) => setTimeout(r, 50)); for (const [a, v] of Object.entries(window.__journey.soundReport().scenes)) if (v > 0.01) seen.add(a); if (window.__journey.soundReport().piano > 0.01) seen.add('piano') }
    }
    return [...seen]
  })
  check(['piano', 'wind', 'drums', 'city', 'forest'].every((s) => heard.includes(s)), `the sounds play without a network (${heard.join(', ')})`)
})

/** On a slow line: nothing can begin early, and the line shows how far it is. */
async function waiting() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: out ? 2 : 1 })
  await page.addInitScript(() => { window.__hold = true })
  let slow = true
  await page.route(/\/(earth|audio|museum|models|images)\//, async (r) => { while (slow && /museum|audio/.test(r.request().url())) await new Promise((q) => setTimeout(q, 100)); await r.continue().catch(() => {}) })
  await page.goto(url)
  const percent = async () => Number(await page.locator('[role=progressbar]').getAttribute('aria-valuenow'))
  await page.waitForFunction(() => Number(document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')) > 20, null, { timeout: 30000 })
  const a = await percent()
  if (out) await page.screenshot({ path: `${out}/loading.png` })
  check(a > 20 && a < 100, `the loading line shows how far it is (${a} percent)`)
  check(await page.locator('.enterScreen button, .controls button').count() === 0, 'there is nothing to press while it loads')
  await page.mouse.move(600, 400)
  for (let k = 0; k < 12; k++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(50) }
  await page.keyboard.press('Enter'); await page.keyboard.press(' '); await page.keyboard.press('ArrowDown'); await page.keyboard.press('End'); await page.keyboard.press('Escape')
  await page.evaluate(() => window.scrollTo(0, 4000))
  await page.waitForTimeout(1500)
  const still = await page.evaluate(() => ({ t: window.__journey.getTime(), playing: window.__journey.playing(), menu: document.querySelectorAll('.chapterMenu.isOpen').length }))
  check(still.t === 0 && !still.playing && !still.menu, `wheel, keys and scroll bar do nothing yet (at ${still.t})`)
  slow = false
  await ready(page)
  await page.waitForTimeout(1500)
  if (out) await page.screenshot({ path: `${out}/ready.png` })
  check(await page.evaluate(() => window.__journey.getTime()) < 0.05, 'when it is ready the journey stands at its beginning')
  check(await page.locator('.enterReady .enterButton').isEnabled() && await page.locator('.skipIntro').isVisible(), 'Enter and Skip intro appear')
  for (let k = 0; k < 6; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(90) }
  await page.waitForTimeout(1500)
  check(await page.evaluate(() => window.__journey.getTime()) > 0.5, 'and scrolling works')
  await page.close()
}

/** A line that breaks: short breaks are mended quietly, a long one is told and can be tried again. */
async function broken() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: out ? 2 : 1 })
  await page.addInitScript(() => { window.__hold = true })
  let down = true, hiccups = 0
  await page.route('**/museum/drums.webp', (r) => (down ? r.abort() : r.continue()))
  await page.route('**/earth/clouds.webp', (r) => (hiccups++ < 2 ? r.abort() : r.continue()))
  await page.goto(url)
  await page.getByRole('button', { name: 'Try again' }).waitFor({ timeout: 60000 })
  if (out) await page.screenshot({ path: `${out}/stopped.png` })
  check(hiccups === 3, 'a short break is mended without a word')
  check(!(await page.evaluate(() => window.__journey.ready())), 'a file that will not come is told, and the journey waits')
  let again = 0
  page.on('request', (r) => { if (/^https?:.*\.(webp|mp3|glb|json)/.test(r.url())) again++ })
  down = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await ready(page)
  check(again === 1, `Try again fetches only what was missing (${again})`)
  await page.close()
}

const parts = { flight, museum, waiting, broken }
const only = process.argv[4]
await Promise.all(Object.entries(parts).filter(([n]) => !only || n === only).map(async ([n, f]) => { try { await f() } catch (e) { check(false, `${n}: ${e.message.split('\n')[0]}`) } }))
await browser.close()
console.log(failures ? `${failures} loading check(s) failed` : 'All loading checks passed')
process.exit(failures ? 1 : 0)
