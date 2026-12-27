/**
 * The master timeline. Scroll, autoplay and the progress rail all move its playhead.
 * Each chapter owns a labelled segment: arrive, hold (the stop), leave.
 *
 * The playhead follows the scroll position through the pace map (pace.ts). It never runs faster than
 * `topSpeed`, and scrolling cannot pile up more than `maxLead` ahead of the picture, so the camera
 * moves when the wheel moves and rests soon after it stops.
 */
import gsap from 'gsap'
import Lenis from 'lenis'
import { chapters, journeySettings } from '../config/journey'
import { isReady, loadStore } from './preload'
import { stopAt, WALK } from '../world/hall'
import { feltAt, feltLength, timeAt, totalDuration } from './pace'

export { totalDuration }
export type Phase = 'arrive' | 'hold' | 'leave'

export interface Segment {
  index: number
  id: string
  start: number
  holdStart: number
  holdEnd: number
  end: number
}

export const segments: Segment[] = []
{
  let t = 0
  chapters.forEach((c, index) => {
    const start = t
    const holdStart = start + c.timing.arrive
    const holdEnd = holdStart + c.timing.hold
    const end = holdEnd + c.timing.leave
    segments.push({ index, id: c.id, start, holdStart, holdEnd, end })
    t = end
  })
}

export const masterTimeline = gsap.timeline({ paused: true })
masterTimeline.to({}, { duration: totalDuration }, 0)
for (const s of segments) {
  masterTimeline.addLabel(s.id, s.start)
  masterTimeline.addLabel(`${s.id}Hold`, s.holdStart)
}

/** Current playhead time in seconds: what is on screen now. */
export const getTime = () => masterTimeline.time()

/** Which chapter segment holds time t, and which part of it. */
export function locate(t: number): { index: number; phase: Phase; title: boolean } {
  let index = segments.findIndex((s) => t < s.end)
  if (index === -1) index = segments.length - 1
  const s = segments[index]
  const phase: Phase = t < s.holdStart ? 'arrive' : t <= s.holdEnd ? 'hold' : 'leave'
  const title = phase === 'hold' && t <= s.holdStart + (chapters[index].timing.titleFor ?? Infinity)
  return { index, phase, title }
}

// Small state store for React UI: notifies only when chapter or phase changes.
type Listener = () => void
const listeners = new Set<Listener>()
let state = locate(0)
function show(t: number) {
  masterTimeline.time(t)
  const next = locate(t)
  if (next.index !== state.index || next.phase !== state.phase || next.title !== state.title) {
    state = next
    listeners.forEach((l) => l())
  }
}
export const journeyStore = {
  subscribe(l: Listener) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  get: () => state,
}

/** Until everything has loaded the journey waits at its beginning, whatever the wheel or the scroll bar does. */
let waiting = !isReady()

let lenis: Lenis | null = null
export const getLenis = () => lenis

/** Where the picture is, in felt units. */
let shown = 0
export const getFelt = () => shown

/**
 * wheel: the visitor scrolls, at a held pace. travel: a jump to a chapter, free to move fast.
 * auto: autoplay moves the picture and the scroll bar follows. hold: a frame is open, and the journey waits.
 */
export type Drive = 'wheel' | 'travel' | 'auto' | 'hold'
let drive: Drive = 'wheel'
export const setDrive = (d: Drive) => { drive = d }
export const getDrive = () => drive

/** The scroll track is as long as the journey feels. */
export const trackPixels = Math.round((feltLength / journeySettings.feltPerNotch) * 100)

const feltOfScroll = (px: number) => (lenis && lenis.limit ? (px / lenis.limit) * feltLength : 0)
const scrollOfFelt = (f: number) => (lenis ? (f / feltLength) * lenis.limit : 0)

/** Along the frames of the museum. */
export const inWalk = (t: number) => t > WALK[0] && t < WALK[1]
/** The fastest the wheel may carry the picture here. Before a frame it is slow, so every frame is really seen. */
const wheelSpeed = () => {
  const t = getTime()
  if (!inWalk(t)) return journeySettings.topSpeed
  return stopAt(t) >= 0 ? journeySettings.museum.standSpeed : journeySettings.museum.walkSpeed
}

/** Autoplay: puts the picture at a felt position and brings the scroll bar along. */
export function driveTo(felt: number) {
  shown = Math.max(0, Math.min(feltLength, felt))
  lenis?.scrollTo(scrollOfFelt(shown), { immediate: true, force: true })
  show(timeAt(shown))
}

export function initScroll(): () => void {
  history.scrollRestoration = 'manual'
  window.scrollTo(0, 0)
  shown = 0

  const instance = new Lenis({
    autoRaf: false, smoothWheel: true, syncTouch: true, lerp: 0.11,
    virtualScroll: (e) => {
      // Scrolling further ahead than the picture can comfortably follow is let go, not saved up.
      const lead = feltOfScroll(instance.targetScroll) - shown
      const room = (inWalk(getTime()) ? journeySettings.museum.maxLead : journeySettings.maxLead) - lead * Math.sign(e.deltaY)
      const ask = (Math.abs(e.deltaY) / 100) * journeySettings.feltPerNotch
      if (room <= 0) { e.deltaY = 0; return true }
      if (ask > room) e.deltaY *= room / ask
      return true
    },
  })
  lenis = instance
  const begin = () => {
    if (!waiting || !isReady()) return
    waiting = false
    instance.start()
    seek(0)
  }
  if (waiting) instance.stop()
  const off = loadStore.subscribe(begin)
  const tick = (time: number, deltaMs: number) => {
    if (waiting) return
    instance.raf(time * 1000)
    if (drive === 'auto' || drive === 'hold') return
    const dt = Math.min(0.1, deltaMs / 1000)
    const gap = feltOfScroll(instance.scroll) - shown
    if (Math.abs(gap) < 1e-4) return
    let move = gap * (1 - Math.exp(-dt * (drive === 'travel' ? 12 : 5)))
    if (drive === 'wheel') move = Math.sign(move) * Math.min(Math.abs(move), wheelSpeed() * dt)
    shown += move
    show(timeAt(shown))
  }
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)

  return () => {
    off()
    gsap.ticker.remove(tick)
    instance.destroy()
    if (lenis === instance) lenis = null
  }
}

/** Converts between scroll position and timeline time. */
export const timeToScroll = (t: number) => scrollOfFelt(feltAt(t))
/** The time the scroll position asks for, which the picture may still be on its way to. */
export const scrollToTime = () => (lenis ? timeAt(feltOfScroll(lenis.targetScroll)) : 0)
/** Moves scroll and picture to time t at once. */
export function seek(t: number) {
  shown = feltAt(t)
  lenis?.scrollTo(scrollOfFelt(shown), { immediate: true, force: true })
  show(t)
}
