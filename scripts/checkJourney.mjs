// Behaviour checks: wheel scrolling passes every chapter in order and comes to rest when the wheel does,
// the rail jumps to any chapter, and the keyboard controls work.
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const url = process.argv[2] ?? 'http://localhost:5173/'
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let failures = 0
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures++ }

/** A fresh page on chapter 1. */
async function open() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  // This checks behaviour, not looks, so the 3D world is not drawn. That keeps timing steady.
  await page.addInitScript(() => { window.__hold = true })
  const state = () => page.evaluate(() => window.__journey.state())
  const settle = (ms = 2600) => page.waitForTimeout(ms)

  await page.goto(url, { waitUntil: 'networkidle' })
  await settle(1000)
  check((await state()).index === 0, 'starts on chapter 1, the Enter screen')

  return { page, state, settle }
}

/** Wheel through a third of the journey in bursts, letting the page rest between them. */
async function scrolling(from, to) {
  const { page, state, settle } = await open()
  await page.mouse.move(700, 450)
  if (from) { await page.evaluate((t) => window.__journey.seek(t), from); await settle(300) }
  const rests = []
  let drift = 0
  for (let burst = 0; burst < 40; burst++) {
    for (let k = 0; k < 9; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(90) }
    await settle(3900) // the glide of the wheel, then settling into a stop close by
    const t0 = await page.evaluate(() => window.__journey.getTime())
    await settle(250)
    const t1 = await page.evaluate(() => window.__journey.getTime())
    drift = Math.max(drift, Math.abs(t1 - t0))
    const s = await state()
    rests.push(s)
    if (t1 >= to) break
  }
  console.log(`      rest points from ${from}:`, rests.map((r) => `${r.index + 1}${r.phase === 'hold' ? '' : '(' + r.phase + ')'}`).join(' '))
  check(drift < 0.03, `from ${from}: the flight is at rest after every pause (most drift ${drift.toFixed(2)} s)`)
  check(rests.every((r, i) => i === 0 || r.index >= rests[i - 1].index), `from ${from}: chapters are passed in order`)
  await page.close()
  return rests.filter((r) => r.phase === 'hold').map((r) => r.index + 1)
}

async function controls() {
  const { page, state, settle } = await open()
  // 2. Rail jumps. The rail is covered by the Enter screen, so step past that first.
  await page.evaluate(() => window.__journey.goToChapter(1)); await settle(6200)
  for (const target of [7, 2, 11, 0]) {
    if (target === 0) {
      await page.evaluate(() => window.__journey.goToChapter(0))
    } else {
      const dot = page.locator('.railDot').nth(target)
      await dot.click()
    }
    await settle(10200)
    const s = await state()
    check(s.index === target && s.phase === 'hold', `rail jump to chapter ${target + 1} (now ${s.index + 1}, ${s.phase})`)
  }

  // 3. Keyboard: Enter key on chapter 1, then down, space, up, Escape.
  await page.keyboard.press('Enter'); await settle(6200)
  check((await page.evaluate(() => window.__journey.playing())) && (await page.locator('.enterScreen.isHidden').count()) === 1, 'Enter key leaves the Enter screen and starts the journey')
  await page.evaluate(() => window.__journey.goToChapter(1)); await settle(400)
  await page.keyboard.press('ArrowDown'); await settle(6200)
  check((await state()).index === 2, 'down arrow moves to chapter 3')
  await page.locator('body').focus()
  await page.keyboard.press(' '); await settle(6200)
  check((await state()).index === 3, 'space moves to chapter 4')
  await page.keyboard.press('ArrowUp'); await settle(6200)
  check((await state()).index === 2, 'up arrow moves back to chapter 3')
  await page.keyboard.press('Escape'); await settle(600)
  check(await page.locator('.chapterMenu.isOpen').count() === 1, 'Escape opens the chapter menu')
  await page.locator('.menuItem').nth(9).click(); await settle(10200)
  check((await state()).index === 9 && (await page.locator('.chapterMenu.isOpen').count()) === 0, 'menu item travels to chapter 10 and closes the menu')

}

// The parts do not depend on each other, so they run side by side.
const [one, two, three, four] = await Promise.all([scrolling(0, 68), scrolling(68, 125), scrolling(125, 172), scrolling(172, 226), controls()])
const visited = new Set([...one, ...two, ...three, ...four])
const missing = Array.from({ length: 11 }, (_, i) => i + 2).filter((n) => !visited.has(n))
check(missing.length === 0, `ordinary scrolling rests at every chapter from 2 to 12${missing.length ? ', missing ' + missing.join(', ') : ''}`)

await browser.close()
console.log(failures ? `${failures} check(s) failed` : 'All behaviour checks passed')
process.exit(failures ? 1 : 0)
