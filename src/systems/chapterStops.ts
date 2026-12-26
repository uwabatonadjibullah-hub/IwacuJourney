/**
 * Chapter stops: settling into a hold when the visitor pauses close to one, jumping between chapters,
 * and the keyboard controls. Between stops the picture stays where the visitor left it.
 */
import { chapters, journeySettings } from '../config/journey'
import { feltAt } from './pace'
import { getDrive, getLenis, segments, scrollToTime, setDrive, timeToScroll, totalDuration } from './scrollTimeline'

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
  const lenis = getLenis()
  if (!lenis) return
  const index = Math.max(0, Math.min(segments.length - 1, i))
  const from = scrollToTime()
  const to = stopTime(index)
  const duration = Math.min(
    journeySettings.jumpMaxDuration,
    Math.max(journeySettings.jumpMinDuration, Math.abs(feltAt(to) - feltAt(from)) / journeySettings.jumpSpeed),
  )
  setDrive('travel')
  programmatic = true
  pendingIndex = index
  lenis.scrollTo(timeToScroll(to), {
    duration,
    easing: easeInOutCubic,
    force: true,
    onComplete: () => {
      programmatic = false
      pendingIndex = null
      setDrive('wheel')
      onDone?.()
    },
  })
}

export const nextChapter = () => {
  const i = currentStopIndex()
  // Arrived but not yet at this chapter's view: go to the view before moving on.
  const short = pendingIndex === null && scrollToTime() < stopTime(i) - 1.5
  goToChapter(short ? i : i + 1)
}
export const previousChapter = () => {
  const t = scrollToTime()
  const i = currentStopIndex()
  // Deep inside a long hold, "previous" first returns to this stop.
  const atStop = pendingIndex !== null || t - stopTime(i) < 1.5
  goToChapter(atStop ? i - 1 : i)
}

/** Where to settle if scrolling stops at time t: the edge of a hold, but only when it is close by. */
function restingTime(t: number): number | null {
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
      const target = restingTime(scrollToTime())
      if (target === null) return
      programmatic = true
      lenis.scrollTo(timeToScroll(target), {
        duration: 0.6 + Math.abs(feltAt(target) - feltAt(scrollToTime())) / 1.5,
        easing: easeOutCubic,
        onComplete: () => { programmatic = false },
      })
    }, journeySettings.snapIdleMs)
  })
  // Fresh input cancels a snap in progress, so the visitor always stays in control.
  const cancel = () => {
    if (programmatic) { programmatic = false; pendingIndex = null; setDrive('wheel') }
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
