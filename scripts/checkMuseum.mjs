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
  await page.waitForFunction(() => window.__journey?.ready(), null, { timeout: 60000 })
  await page.waitForTimeout(300)
  await page.evaluate(() => { window.__clock ??= 100 })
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
  // Start at a moment, or at the stop of a frame.
  await tools.seek(typeof time === 'number' ? time : await page.evaluate((id) => { const m = window.__journey.museum; return m.times[m.stories.findIndex((s) => s.id === id)] }, time))
  return tools
}

async function desktop(browser) {
  const w = await open(browser, { viewport: { width: 1000, height: 640 } }, 'drums')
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
  check(w.errors.length === 0, `days: no errors ${w.errors.join('; ')}`)
  await w.context.close()
}

/** At its stop every frame shows its full picture, large and lit, without a click. A click is only for the words. */
async function stops(browser, name, options, half) {
  const w = await open(browser, options, 119)
  const seen = await w.page.evaluate(async (second) => {
    const m = window.__journey.museum
    const world = window.__world
    const gl = window.__gl.domElement
    const c = document.createElement('canvas'); c.width = 80; c.height = Math.round((80 * innerHeight) / innerWidth)
    const g = c.getContext('2d', { willReadFrequently: true })
    const bad = []
    let n = 0
    for (let i = 0; i < m.stories.length; i++) {
      if ((i >= m.stories.length / 2) !== second) continue
      n++
      const { id } = m.stories[i]
      window.__journey.seek(m.times[i])
      world.frame(m.times[i], (window.__clock += 0.5), 0.5)
      const picture = id !== 'frame06' && id !== 'frame08'
      for (let k = 0; picture && k < 60 && !(world.hall.sharp.has(id) && world.hall.opened.material.map === world.hall.sharp.get(id)); k++) await new Promise((r) => setTimeout(r, 25))
      for (let k = 0; k < 20; k++) world.hall.update(m.times[i])
      world.frame(m.times[i], (window.__clock += 0.5), 0.5)
      const cells = []
      for (let x = 0; x < 40; x++) for (let y = 0; y < 40; y++) if (m.pick(((x + 0.5) / 40) * innerWidth, ((y + 0.5) / 40) * innerHeight) === i) cells.push([x, y])
      const share = cells.length / 1600
      const mid = cells.reduce((s, [x]) => s + x + 0.5, 0) / cells.length / 40
      if (!(share > 0.13) || Math.abs(mid - 0.5) > 0.1) bad.push(`${id} covers ${share.toFixed(2)} at ${mid.toFixed(2)}`)
      if (!picture) continue
      if (world.hall.opened.material.opacity < 1 || world.hall.opened.material.map !== world.hall.sharp.get(id)) bad.push(`${id} has no full picture`)
      g.drawImage(gl, 0, 0, c.width, c.height)
      let light = 0
      for (const [x, y] of cells) light = Math.max(light, ...g.getImageData(Math.floor(((x + 0.5) / 40) * c.width), Math.floor(((y + 0.5) / 40) * c.height), 1, 1).data.slice(0, 3))
      if (light < 110) bad.push(`${id} is dark (${light})`)
    }
    return { bad, n, open: m.state().open }
  }, half)
  check(!seen.bad.length && seen.open < 0, `${name}: ${seen.n} frames show their picture at their stop, nothing clicked ${seen.bad.join(', ')}`)
  check(w.errors.length === 0, `${name}: no errors ${w.errors.join('; ')}`)
  await w.context.close()
}

async function phone(browser) {
  const w = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 'musinga')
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

/** Where the camera is and which way it looks. */
const where = (page) => page.evaluate(() => { const e = window.__world.camera.matrixWorld.elements; return { x: e[12], y: e[13], z: e[14], yaw: Math.atan2(e[8], e[10]) } })
const turned = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
/** A place on the picture with no frame and no button for some way around it. */
const empty = (page) => page.evaluate(() => {
  const m = window.__journey.museum
  for (let y = innerHeight * 0.75; y > innerHeight * 0.2; y -= 20) for (let x = innerWidth * 0.9; x > innerWidth * 0.1; x -= 20)
    if ([[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].every(([a, b]) => m.pick(x + a, y + b) < 0 && document.elementFromPoint(x + a, y + b)?.closest('canvas'))) return { x, y }
  return null
})
const free = (page) => page.evaluate(() => window.__journey.stroll.free())

/** Walking freely: dragging beside the frames turns the view, the wheel walks, and "Continue the Flow" goes back to the flight. */
async function stroll(browser) {
  const w = await open(browser, { viewport: { width: 1000, height: 640 } }, 'crafts')
  const { page } = w
  const go = page.getByRole('button', { name: 'Continue the Flow' })
  await page.evaluate(() => window.__journey.play()); await page.waitForTimeout(300)
  check(await go.count() === 0 && !(await free(page)), 'stroll: the flight goes on by itself, and there is no button while it does')
  const f = await w.find('crafts')
  await page.mouse.move(f.x, f.y); await page.mouse.down(); await page.mouse.move(f.x + 90, f.y, { steps: 4 }); await page.mouse.up()
  check(!(await free(page)) && await w.state() === null, 'stroll: a frame is for clicking, dragging it does nothing')
  const e = await empty(page)
  const a = await where(page)
  await page.mouse.move(e.x, e.y); await page.mouse.down(); await page.mouse.move(e.x - 150, e.y, { steps: 6 })
  check(await free(page) && !(await page.evaluate(() => window.__journey.playing())), 'stroll: dragging beside the frames takes hold of the view, and the flight waits')
  const t0 = await w.time()
  await w.step(5); const b = await where(page)
  await page.mouse.up()
  check(turned(a.yaw, b.yaw) < -0.25 && Math.hypot(b.x - a.x, b.z - a.z) < 0.15, `stroll: the view turns with the mouse, on the spot (${turned(a.yaw, b.yaw).toFixed(2)})`)
  await page.waitForTimeout(800)
  check(await w.time() === t0, 'stroll: the journey waits')
  check(await go.isVisible(), 'stroll: Continue the Flow stands at the top')
  const box = await go.boundingBox()
  check(box.y < 40 && Math.abs(box.x + box.width / 2 - 500) < 110, 'stroll: in the middle')
  await w.shot('stroll')
  // The wheel walks where the visitor looks, the same way for every notch.
  await page.evaluate(() => { const e = window.__world.camera.matrixWorld.elements; window.__journey.stroll.asked.turn = -Math.atan2(e[8], e[10]) }); await w.step(4)
  const steps = []
  for (let k = 0; k < 3; k++) { const p = await where(page); await page.mouse.wheel(0, 100); await page.waitForTimeout(60); await w.step(8); const q = await where(page); steps.push({ d: Math.hypot(q.x - p.x, q.z - p.z), along: -(q.x - p.x) * Math.sin(p.yaw) - (q.z - p.z) * Math.cos(p.yaw) }) }
  const back = await where(page); await page.mouse.wheel(0, -100); await page.waitForTimeout(60); await w.step(8); const c = await where(page)
  check(steps[0].along > 0.8 && steps[0].along > steps[0].d * 0.97, `stroll: the wheel walks where the visitor looks (${steps.map((s) => s.d.toFixed(2)).join(', ')} m)`)
  check(-(c.x - back.x) * Math.sin(back.yaw) - (c.z - back.z) * Math.cos(back.yaw) < -0.3, 'stroll: and turned back it walks backwards')
  // Opening a frame on the way, and closing it, keeps the visitor walking where they were.
  await page.evaluate(() => { const m = window.__journey.museum; m.open(m.stories.findIndex((s) => s.id === 'umuganura')) }); await w.still(); await page.waitForTimeout(800)
  check(await go.isVisible() === false, 'stroll: while a frame is read the button steps aside')
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await w.step(10)
  const d = await where(page)
  check(await free(page) && Math.hypot(d.x - c.x, d.z - c.z) < 0.05, 'stroll: closing a frame leads back to the same spot')
  // Back to the flight.
  await go.click(); await page.waitForTimeout(200)
  check(!(await free(page)) && await page.evaluate(() => window.__journey.playing()), 'stroll: the button lets the flight continue')
  await w.step(10)
  const off = await page.evaluate(() => { const t = window.__journey.getTime(); const p = window.__world.poseAt(t).pos; return p.distanceTo(window.__world.camera.position) })
  check(off < 0.1, `stroll: the camera is back on its path (${off.toFixed(2)} m)`)
  const t1 = await w.time(); await page.waitForTimeout(2500)
  check(await w.time() > t1 && await go.count() === 0, 'stroll: and flies on')
  await page.keyboard.press('ArrowLeft'); await w.step(4)
  const k0 = await where(page); await page.keyboard.press('ArrowUp'); await w.step(8); const k1 = await where(page)
  check(await free(page) && Math.hypot(k1.x - k0.x, k1.z - k0.z) > 0.3, 'stroll: the arrow keys turn and walk too')
  await page.locator('.railDot').nth(8).click(); await page.waitForTimeout(300)
  check(!(await free(page)), 'stroll: going to another chapter ends the walk')
  check(w.errors.length === 0, `stroll: no errors ${w.errors.join('; ')}`)
  await w.context.close()
}

/** A long wander: never through a wall or a frame, never lost, and every end of the hall can be reached. */
async function wander(browser) {
  const w = await open(browser, { viewport: { width: 320, height: 200 } }, 'frame01')
  await w.page.keyboard.press('ArrowLeft')
  const r = await w.page.evaluate(async () => {
    const { asked } = window.__journey.stroll
    const world = window.__world
    const draw = world.composer.render
    world.composer.render = () => {}
    const { HALL, PORTAL, exhibits } = await import('/src/world/hall.ts')
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    let out = 0, near = 9, jump = 0, zMin = 0, zMax = -1e9, tBad = 0
    const yaw = () => { const e = world.camera.matrixWorld.elements; return Math.atan2(e[8], e[10]) }
    let last = world.camera.position.clone()
    for (let k = 0; k < 9000; k++) {
      if (k % 25 === 0) {
        const goal = (k % 9000 < 4800 ? 0 : Math.PI) + (rnd() - 0.5) * 2.4
        asked.turn += Math.atan2(Math.sin(goal - yaw()), Math.cos(goal - yaw()))
      }
      asked.walk = 1.8
      world.frame(window.__journey.getTime(), (window.__clock += 0.05), 0.05)
      const p = world.camera.position
      jump = Math.max(jump, p.distanceTo(last)); last = p.clone()
      if (Math.abs(p.x) > HALL.half - 1.1 || p.z < PORTAL.z + 2.2 || p.z > HALL.start - 1.2) out++
      zMin = Math.min(zMin, p.z); zMax = Math.max(zMax, p.z)
      for (const e of exhibits) if (e.kind === 'window') {
        const dx = p.x - e.at.x, dz = p.z - e.at.z
        const u = dx * Math.cos(e.turn) - dz * Math.sin(e.turn), v = dx * Math.sin(e.turn) + dz * Math.cos(e.turn)
        near = Math.min(near, Math.hypot(Math.max(0, Math.abs(u) - e.w / 2), v))
      }
      const t = window.__journey.getTime(); if (t < 117 || t > 163) tBad++
    }
    world.composer.render = draw
    return { out, near, jump, reach: [zMax - (HALL.start - 1.4), zMin - (PORTAL.z + 2.4)], tBad }
  })
  check(r.out === 0 && r.near > 0.4, `wander: never through a wall or a frame (closest ${r.near.toFixed(2)} m)`)
  check(r.jump < 0.6, `wander: never a jump (${r.jump.toFixed(2)} m at most)`)
  check(Math.abs(r.reach[0]) < 1 && Math.abs(r.reach[1]) < 1 && r.tBad === 0, `wander: from the door to the last frame (${r.reach.map((q) => q.toFixed(1)).join(', ')})`)
  check(w.errors.length === 0, `wander: no errors ${w.errors.join('; ')}`)
  await w.context.close()
}

/** The same with fingers: up and down is the flight until the visitor swipes sideways. */
async function strollPhone(browser) {
  const w = await open(browser, pocket, 'crafts')
  const { page } = w
  const cdp = await w.context.newCDPSession(page)
  const swipe = async (x, y, dx, dy) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let k = 1; k <= 10; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * k) / 10, y: y + (dy * k) / 10 }] }); await page.waitForTimeout(16) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(100)
  }
  const e = await empty(page)
  const t0 = await w.time()
  await swipe(e.x - 60, e.y, 0, -200); await page.waitForTimeout(700)
  check(!(await free(page)) && await w.time() > t0, 'stroll, phone: swiping up still flies on')
  await page.waitForTimeout(2500); await w.step(6)
  const e2 = await empty(page)
  const a = await where(page)
  await swipe(e2.x, e2.y, e2.x > 195 ? -160 : 160, 4); await w.step(5)
  const b = await where(page)
  check(await free(page) && Math.abs(turned(a.yaw, b.yaw)) > 0.2, `stroll, phone: a swipe sideways turns the view (${turned(a.yaw, b.yaw).toFixed(2)})`)
  await swipe(200, 700, 0, -170); await w.step(8)
  const c = await where(page)
  const along = -(c.x - b.x) * Math.sin(b.yaw) - (c.z - b.z) * Math.cos(b.yaw)
  check(along > 0.4, `stroll, phone: then a swipe up walks (${along.toFixed(2)} m)`)
  const go = page.getByRole('button', { name: 'Continue the Flow' })
  const box = await go.boundingBox()
  check(!!box && box.x >= 0 && box.x + box.width <= 390 && box.height >= 34, 'stroll, phone: the button is there and fits')
  await w.shot('strollPhone')
  await go.tap(); await page.waitForTimeout(300)
  check(!(await free(page)) && await page.evaluate(() => window.__journey.playing()), 'stroll, phone: and lets the flight continue')
  check(w.errors.length === 0, `stroll, phone: no errors ${w.errors.join('; ')}`)
  await w.context.close()
}

const laptop = { viewport: { width: 960, height: 540 } }
const pocket = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
const parts = {
  desktop, list, days, phone, stroll, wander, strollPhone,
  laptopFirst: (b) => stops(b, 'laptop, first half', laptop, false), laptopSecond: (b) => stops(b, 'laptop, second half', laptop, true),
  phoneFirst: (b) => stops(b, 'phone, first half', pocket, false), phoneSecond: (b) => stops(b, 'phone, second half', pocket, true),
}
const only = process.argv[4]
await Promise.all(Object.entries(parts).filter(([n]) => !only || n === only).map(async ([name, run]) => {
  const browser = await launch()
  try { await run(browser) } catch (e) { check(false, `${name}: ${e.message.split('\n')[0]}`) } finally { await browser.close() }
}))
console.log(failures ? `${failures} museum checks failed` : 'All museum checks passed')
process.exit(failures ? 1 : 0)
