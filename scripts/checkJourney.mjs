// M2 behaviour checks: wheel scrolling passes every chapter in order and rests at each stop,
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

async function scrolling() {
  const { page, state, settle } = await open()
  // 1. Wheel from top to bottom in bursts, letting the page rest between them.
  await page.mouse.move(700, 450)
  const rests = []
  for (let burst = 0; burst < 80; burst++) {
    for (let k = 0; k < 4; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(40) }
    await settle(3600)
    const s = await state()
    rests.push(s)
    if (s.index === 11 && s.phase === 'hold') break
  }
  const order = rests.map((r) => r.index + 1)
  console.log('      rest points:', rests.map((r) => `${r.index + 1}${r.phase === 'hold' ? '' : '(' + r.phase + ')'}`).join(' '))
  check(rests.every((r) => r.phase === 'hold'), 'every rest point after a scroll burst is inside a chapter stop')
  check(order.every((v, i) => i === 0 || v >= order[i - 1]), 'chapters are passed in order')
  const visited = new Set(order)
  const missing = Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => n !== 1 && !visited.has(n))
  check(missing.length === 0, `rested at every chapter from 2 to 12${missing.length ? ', missing ' + missing.join(', ') : ''}`)

}

async function controls() {
  const { page, state, settle } = await open()
  // 2. Rail jumps. The rail is covered by the Enter screen, so step past that first.
  await page.keyboard.press('Enter'); await settle(5400)
  for (const target of [7, 2, 11, 0]) {
    if (target === 0) {
      await page.evaluate(() => window.__journey.goToChapter(0))
    } else {
      const dot = page.locator('.railDot').nth(target)
      await dot.click()
    }
    await settle(8600)
    const s = await state()
    check(s.index === target && s.phase === 'hold', `rail jump to chapter ${target + 1} (now ${s.index + 1}, ${s.phase})`)
  }

  // 3. Keyboard: Enter key on chapter 1, then down, space, up, Escape.
  await page.keyboard.press('Enter'); await settle(5400)
  check((await state()).index === 1, 'Enter key leaves the Enter screen for chapter 2')
  await page.keyboard.press('ArrowDown'); await settle(5400)
  check((await state()).index === 2, 'down arrow moves to chapter 3')
  await page.locator('body').focus()
  await page.keyboard.press(' '); await settle(5400)
  check((await state()).index === 3, 'space moves to chapter 4')
  await page.keyboard.press('ArrowUp'); await settle(5400)
  check((await state()).index === 2, 'up arrow moves back to chapter 3')
  await page.keyboard.press('Escape'); await settle(600)
  check(await page.locator('.chapterMenu.isOpen').count() === 1, 'Escape opens the chapter menu')
  await page.locator('.menuItem').nth(9).click(); await settle(8600)
  check((await state()).index === 9 && (await page.locator('.chapterMenu.isOpen').count()) === 0, 'menu item travels to chapter 10 and closes the menu')

}

// The two halves do not depend on each other, so they run side by side.
await Promise.all([scrolling(), controls()])
await browser.close()
console.log(failures ? `${failures} check(s) failed` : 'All M2 checks passed')
process.exit(failures ? 1 : 0)
