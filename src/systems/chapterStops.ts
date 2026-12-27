/**
 * Chapter stops: settling into a hold when the visitor pauses close to one, jumping between chapters,
 * and the keyboard controls. Between stops the picture stays where the visitor left it.
 */
import { chapters, journeySettings } from '../config/journey'
import { feltAt } from './pace'
import { stopAt, stops } from '../world/hall'
import { getDrive, getLenis, inWalk, segments, scrollToTime, setDrive, timeToScroll, totalDuration } from './scrollTimeline'

const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3)

/** A tiny offset so a stop lands just inside its hold, not on the boundary. */
const INSIDE = 0.05

let programmatic = false
let pendingIndex: number | null = null

/** The time of chapter i's stop. */
export const stopTime = (i: number) => Math.min(segments[i].holdStart + chapters[i].timing.rest, totalDuration - INSIDE)

/** Forgets any jump under way, when autoplay takes over. */
export function cancelTravel() {
  programmatic = false
  pendingIndex = null
  frameAhead = null
}

/** Index of the stop the visitor is at or heading to. */
export function currentStopIndex(): number {
  if (pendingIndex !== null) return pendingIndex
  const t = scrollToTime()
  let best = 0
  for (const s of segments) if (s.holdStart <= t + INSIDE * 2) best = s.index
  return best
}

export function goToChapter(i: number, onDone?: () => void) {
  const index = Math.max(0, Math.min(segments.length - 1, i))
  travel(stopTime(index), index, journeySettings.jumpMinDuration, onDone)
}
/** To the middle of a frame's stop in the museum. */
const goToFrame = (i: number) => {
  frameAhead = i
  travel((stops[i][0] + stops[i][1]) / 2, null, 3)
}
/** The frame a key press is on its way to. */
let frameAhead: number | null = null

function travel(to: number, index: number | null, shortest: number, onDone?: () => void) {
  const lenis = getLenis()
  if (!lenis) return
  if (index !== null) frameAhead = null
  const from = scrollToTime()
  const duration = Math.min(
    journeySettings.jumpMaxDuration,
    Math.max(shortest, Math.abs(feltAt(to) - feltAt(from)) / journeySettings.jumpSpeed),
  )
  setDrive('travel')
  programmatic = true
  pendingIndex = index
  lenis.scrollTo(timeToScroll(to), {
    duration,
    // The walk between two frames already starts and ends softly by itself.
    easing: index === null ? (x) => x : easeInOutCubic,
    force: true,
    onComplete: () => {
      programmatic = false
      pendingIndex = null
      frameAhead = null
      setDrive('wheel')
      onDone?.()
    },
  })
}

/** The frame before or after the one the visitor stands at, or null outside the museum walk. */
function frameBeside(by: 1 | -1): number | null {
  const t = scrollToTime()
  if (pendingIndex !== null || segments[currentStopIndex()].id !== 'ch08') return null
  const at = frameAhead ?? stopAt(t)
  const i = at >= 0 ? at + by : by > 0 ? stops.findIndex(([a]) => a > t) : stops.filter(([, b]) => b < t).length - 1
  return i >= 0 && i < stops.length ? i : null
}

/** In the museum the keys go from frame to frame; everywhere else from chapter to chapter. */
export const nextChapter = () => {
  const frame = frameBeside(1)
  if (frame !== null) { goToFrame(frame); return }
  const i = currentStopIndex()
  // Arrived but not yet at this chapter's view: go to the view before moving on.
  const short = pendingIndex === null && scrollToTime() < stopTime(i) - 1.5
  goToChapter(short ? i : i + 1)
}
export const previousChapter = () => {
  const frame = frameBeside(-1)
  if (frame !== null) { goToFrame(frame); return }
  const t = scrollToTime()
  const i = currentStopIndex()
  // Deep inside a long hold, "previous" first returns to this stop.
  const atStop = pendingIndex !== null || t - stopTime(i) < 1.5
  goToChapter(atStop ? i - 1 : i)
}

/** Where to settle if scrolling stops at time t: the edge of a hold, but only when it is close by. */
function restingTime(t: number, onward: boolean): number | null {
  if (inWalk(t)) {
    // Between two frames there is nothing to rest at: carry on to the one the visitor was turning to.
    if (stopAt(t) >= 0) return null
    const next = stops.findIndex(([a]) => a > t)
    if (next <= 0) return stops[0][0] + INSIDE
    const a = feltAt(stops[next - 1][1])
    const share = (feltAt(t) - a) / (feltAt(stops[next][0]) - a)
    return share > (onward ? 0.15 : 0.85) ? stops[next][0] + INSIDE : stops[next - 1][1] - INSIDE
  }
  let best: number | null = null
  let nearest = journeySettings.settleWithin
  for (const s of segments) {
    if (t >= s.holdStart && t <= s.holdEnd) return null
    for (const e of [s.holdStart + INSIDE, Math.max(s.holdStart + INSIDE, s.holdEnd - INSIDE)]) {
      const d = Math.abs(feltAt(e) - feltAt(t))
      if (d < nearest) { nearest = d; best = e }
    }
  }
  return best
}

/** Settles the page into a stop when scroll input pauses just short of it, or just past it. */
export function initChapterStops(): () => void {
  const lenis = getLenis()
  if (!lenis) return () => {}
  let timer = 0
  const off = lenis.on('scroll', () => {
    if (programmatic || getDrive() === 'auto' || getDrive() === 'hold') return
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      if (programmatic || getDrive() === 'auto' || getDrive() === 'hold') return
      const target = restingTime(scrollToTime(), lenis.direction >= 0)
      if (target === null) return
      programmatic = true
      lenis.scrollTo(timeToScroll(target), {
        duration: 0.6 + Math.abs(feltAt(target) - feltAt(scrollToTime())) / (inWalk(target) ? 2.2 : 1.5),
        easing: easeOutCubic,
        onComplete: () => { programmatic = false },
      })
    }, journeySettings.snapIdleMs)
  })
  // Fresh input cancels a snap in progress, so the visitor always stays in control.
  const cancel = () => {
    if (programmatic) { cancelTravel(); setDrive('wheel') }
  }
  window.addEventListener('wheel', cancel, { passive: true })
  window.addEventListener('touchstart', cancel, { passive: true })
  return () => {
    off()
    window.clearTimeout(timer)
    window.removeEventListener('wheel', cancel)
    window.removeEventListener('touchstart', cancel)
  }
}

interface KeyHandlers {
  onEscape: () => void
  onEnterKey: () => void
  isMenuOpen: () => boolean
}

/** Space or down arrow: next chapter. Up arrow: previous. Escape: chapter menu. */
export function initKeyboard({ onEscape, onEnterKey, isMenuOpen }: KeyHandlers): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onEscape(); return }
    if (isMenuOpen() || e.altKey || e.ctrlKey || e.metaKey) return
    const target = e.target as HTMLElement | null
    const onControl = !!target?.closest('button, a, input, select, textarea')
    switch (e.key) {
      case ' ':
        if (onControl) return
        e.preventDefault(); nextChapter(); break
      case 'ArrowDown':
      case 'PageDown':
        e.preventDefault(); nextChapter(); break
      case 'ArrowUp':
      case 'PageUp':
        e.preventDefault(); previousChapter(); break
      case 'Home':
        e.preventDefault(); goToChapter(0); break
      case 'End':
        e.preventDefault(); goToChapter(segments.length - 1); break
      case 'Enter':
        if (onControl) return
        onEnterKey(); break
    }
  }
  window.addEventListener('keydown', onKey)
  return () => window.removeEventListener('keydown', onKey)
}
