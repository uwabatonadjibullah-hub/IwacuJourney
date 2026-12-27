// M4 checks: sound only after a click, the narrator speaks every line at its stop, the piano ducks and falls silent
// for frame 6, autoplay runs to the end, input pauses it, and the pace follows the wheel.
// Runs in real time with real audio, so the journey is split into stretches that play side by side.
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] ?? 'http://localhost:5173/'
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let failures = 0
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures++ }
// Loading is heavy work, so the stretches wait for one another and begin together, on a quiet machine.
const PARTS = 12
let loaded = 0
let begin
const together = new Promise((r) => { begin = r })
async function open() {
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } })
  page.on('pageerror', (e) => check(false, `page error: ${e.message}`))
  await page.addInitScript(() => { window.__hold = true })
  await page.goto(url)
  await page.waitForFunction(() => window.__journey?.ready(), null, { timeout: 90000 })
  if (++loaded === PARTS) begin()
  await together
  return page
}
const cues = (await (await fetch(new URL('captions/narrationCues.json', url))).json()).beats

async function stretch(from, to, viaEnter) {
  const page = await open()
  if (viaEnter) {
    await page.waitForTimeout(700)
    check(!(await page.evaluate(() => window.__journey.soundReport().unlocked)), 'silent before Enter is pressed')
    await page.locator('.enterScreen .enterButton').click()
  } else {
    await page.locator('.control').first().click() // sound on, by a click
    await page.evaluate((t) => { window.__journey.seek(t); window.__journey.play() }, from)
  }
  await page.waitForFunction(() => window.__world?.info.ready, null, { timeout: 90000 })
  const log = await page.evaluate(async (to) => {
    const sums = [0]
    for (let i = 0; i < 2281; i++) sums.push(sums[i] + (0.12 + window.__world.flow(Math.min(227.9, i / 10)) ** 0.65) / 10)
    const felt = (t) => { const i = Math.floor(t * 10); return sums[i] + (t * 10 - i) * (sums[i + 1] - sums[i]) }
    const out = []; const start = performance.now()
    while (performance.now() - start < 110000) {
      const J = window.__journey
      out.push({ at: performance.now() - start, t: J.getTime(), felt: felt(J.getTime()), ...J.soundReport(), caption: J.sound().caption, playing: J.playing() })
      if (J.getTime() >= to || !J.playing()) break
      await new Promise((r) => setTimeout(r, 100))
    }
    return out
  }, to)
  const seconds = log.at(-1).at / 1000
  const name = `${from} to ${to}`
  let quickest = 0, where = 0
  for (let i = 8; i < log.length; i++) { const v = ((log[i].felt - log[i - 8].felt) / (log[i].at - log[i - 8].at)) * 1000; if (v > quickest) { quickest = v; where = log[i].t } }
  check(quickest < 2.4, `autoplay keeps an even pace from ${name} (fastest ${quickest.toFixed(1)} felt units a second, at ${where.toFixed(0)})`)
  check(log.at(-1).t >= to - 0.1, `autoplay flew ${name} in ${seconds.toFixed(0)} s`)
  const said = {}
  for (const s of log) if (s.speaking) { const b = (said[s.beat] ??= { end: 0, voice: 0, n: 0, captions: new Set(), t0: s.t, t1: s.t }); b.end = s.clock; b.n++; b.t1 = s.t; if (s.voicePlaying) b.voice++; if (s.caption) b.captions.add(s.caption) }
  for (const [id, b] of Object.entries(said)) {
    if (b === Object.values(said).at(-1) && log.at(-1).speaking) continue // still talking where the stretch ends
    const c = cues[id]
    const ok = b.end > c.end - 0.35 && b.voice / b.n > 0.85 && b.captions.size === c.lines.length
    check(ok, `${id} spoken in full at its stop (picture ${b.t0.toFixed(1)} to ${b.t1.toFixed(1)}, ${b.captions.size} of ${c.lines.length} captions${ok ? '' : `, ended ${b.end.toFixed(2)} of ${c.end}, voice ${b.voice} of ${b.n}`})`)
  }
  await page.close()
  return { log, said }
}
async function wheel() {
  const page = await open()
  await page.waitForTimeout(500)
  await page.mouse.move(500, 300)
  const run = (n, gap) => page.evaluate(() => { window.__log = []; const id = setInterval(() => window.__log.push([performance.now(), window.__journey.getTime()]), 40); window.__stop = () => { clearInterval(id); return window.__log } }).then(async () => {
    for (let i = 0; i < n; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(gap) }
  })
  await page.waitForFunction(() => window.__world?.info.ready, null, { timeout: 90000 })
  // Measured from the camera itself, not from the pace map, so a wrong map cannot pass.
  await page.evaluate(() => {
    const sums = [0]
    for (let i = 0; i < 2280; i++) sums.push(sums[i] + (0.12 + window.__world.flow(i / 10) ** 0.65) / 10)
    window.__felt = (t) => { const i = Math.min(2279, Math.floor(t * 10)); return sums[i] + (t * 10 - i) * (sums[i + 1] - sums[i]) }
  })
  const felt = (t) => page.evaluate((t) => window.__felt(t), t)
  const now = () => page.evaluate(() => window.__journey.getTime())
  const moved = []
  for (const from of [28, 55, 73, 188, 206, 218]) { // calm, falling to Earth, into the village, Kigali (the museum has a pace of its own), into the forest, back up
    await page.evaluate((t) => window.__journey.seek(t), from)
    await page.waitForTimeout(200)
    const a = await felt(await now())
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(280) }
    await page.waitForTimeout(150)
    moved.push((await felt(await now())) - a)
    await page.waitForTimeout(900)
  }
  check(Math.max(...moved) / Math.min(...moved) < 1.35, `the same four notches carry the flight equally far everywhere (${moved.map((m) => m.toFixed(1)).join(', ')} felt units)`)
  await page.evaluate(() => window.__journey.seek(56))
  await run(30, 25) // a wild spin
  const t1 = await now(); await page.waitForTimeout(1300); const t2 = await now(); await page.waitForTimeout(1200); const t3 = await now()
  const log = await page.evaluate(() => window.__stop())
  let top = 0
  for (let i = 6; i < log.length; i++) { const d = (await felt(log[i][1])) - (await felt(log[i - 6][1])); top = Math.max(top, (d / (log[i][0] - log[i - 6][0])) * 1000) }
  check(top < 3.8, `a wild spin never flies faster than the set top speed (${top.toFixed(1)} felt units a second)`)
  check((await felt(t2)) - (await felt(t1)) < 3 && (await felt(t3)) - (await felt(t2)) < 0.4, 'the camera comes to rest within about a second of the wheel stopping')
  check(!(await page.evaluate(() => window.__journey.soundReport().unlocked)), 'scrolling alone never starts sound')
  await page.evaluate(() => window.__journey.play()); await page.waitForTimeout(400)
  await page.mouse.wheel(0, 100); await page.waitForTimeout(100)
  check(!(await page.evaluate(() => window.__journey.playing())), 'the wheel pauses autoplay')
  await page.locator('.control').first().click(); await page.waitForTimeout(200)
  check(await page.evaluate(() => window.__journey.playing()), 'the play button carries on')
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(100)
  check(!(await page.evaluate(() => window.__journey.playing())), 'a key pauses autoplay')
  await page.close()
}
// The museum rests at 45 frames, so only the places where something is said are played there, and the end of the silence.
// Each starts a little before the words, so the sound is awake when they begin.
const spoken = [[114.2, 118.5], [119.8, 121], [124.8, 126], [129.8, 131], [134.8, 136], [139.8, 141], [143, 149.4], [155.3, 157]]
const [, , , ...hall] = await Promise.all([stretch(0, 58, true), stretch(58, 117, false), stretch(161, 227.9, false), ...spoken.map(([a, b]) => stretch(a, b, false)), wheel()])
const all = hall.filter(Boolean).flatMap((h) => h.log)
const settled = (s) => s.beat === 'frame03' && s.speaking && s.clock > cues.frame03.start + 1.5
const loudest = (f) => Math.max(...all.filter(f).map((s) => s.piano), 0)
check(all.some((s) => s.beat === 'frame06' && s.speaking) && loudest((s) => s.beat === 'frame06' && s.speaking) === 0 && all.filter((s) => s.beat === 'frame06' && s.speaking).every((s) => Object.values(s.scenes).every((v) => v < 0.001)), 'frame 6: no piano and no scene sound under the words')
const tail = all.filter((s) => s.beat === 'frame06' && !s.speaking); check(tail.length > 20, `frame 6: the camera stays on in silence (${(tail.length / 10).toFixed(1)} s)`)
check(loudest(settled) < 0.3, `piano ducks under the voice (${loudest(settled).toFixed(2)} of 0.42)`)
await browser.close()
console.log(failures ? `${failures} check(s) failed` : 'All M4 checks passed')
process.exit(failures ? 1 : 0)
