/**
 * The master timeline. Scroll, autoplay and the progress rail all move its playhead.
 * Each chapter owns a labelled segment: arrive, hold (the stop), leave.
 */
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { chapters, journeySettings } from '../config/journey'

gsap.registerPlugin(ScrollTrigger)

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
export const totalDuration = segments[segments.length - 1].end

const playhead = { time: 0 }
export const masterTimeline = gsap.timeline({ paused: true })
masterTimeline.to(playhead, { time: totalDuration, duration: totalDuration, ease: 'none' }, 0)
for (const s of segments) {
  masterTimeline.addLabel(s.id, s.start)
  masterTimeline.addLabel(`${s.id}Hold`, s.holdStart)
}

/** Current playhead time in seconds (the visual time, after scrub smoothing). */
export const getTime = () => masterTimeline.time()

/** Which chapter segment holds time t, and which part of it. */
export function locate(t: number): { index: number; phase: Phase } {
  let index = segments.findIndex((s) => t < s.end)
  if (index === -1) index = segments.length - 1
  const s = segments[index]
  const phase: Phase = t < s.holdStart ? 'arrive' : t <= s.holdEnd ? 'hold' : 'leave'
  return { index, phase }
}

/**
 * How far through the transition into chapter i we are, 0 to 1.
 * The transition spans the previous chapter's leave and this chapter's arrive.
 * Returns 1 once chapter i has arrived, 0 before its transition starts.
 */
export function arrival(i: number, t: number): number {
  if (i === 0) return 1
  const from = segments[i - 1].holdEnd
  const to = segments[i].holdStart
  if (t <= from) return 0
  if (t >= to) return 1
  return (t - from) / (to - from)
}

/** 1 while chapter i is present, falling toward 0 as the next chapter arrives over it. */
export function departure(i: number, t: number): number {
  return i === segments.length - 1 ? 0 : arrival(i + 1, t)
}

// Small state store for React UI: notifies only when chapter or phase changes.
type Listener = () => void
const listeners = new Set<Listener>()
let state = locate(0)
masterTimeline.eventCallback('onUpdate', () => {
  const next = locate(masterTimeline.time())
  if (next.index !== state.index || next.phase !== state.phase) {
    state = next
    listeners.forEach((l) => l())
  }
})
export const journeyStore = {
  subscribe(l: Listener) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  get: () => state,
}

// Smooth scroll and the scroll to timeline binding.
let lenis: Lenis | null = null
export const getLenis = () => lenis

export function initScroll(track: HTMLElement): () => void {
  history.scrollRestoration = 'manual'
  window.scrollTo(0, 0)

  const instance = new Lenis({ autoRaf: false, smoothWheel: true, syncTouch: true, lerp: 0.09 })
  lenis = instance
  instance.on('scroll', ScrollTrigger.update)
  const raf = (time: number) => instance.raf(time * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)

  const trigger = ScrollTrigger.create({
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    animation: masterTimeline,
    scrub: journeySettings.scrub,
  })

  return () => {
    trigger.kill()
    gsap.ticker.remove(raf)
    instance.destroy()
    if (lenis === instance) lenis = null
  }
}

/** Converts between scroll position and timeline time (the target, before scrub smoothing). */
export function timeToScroll(t: number): number {
  return lenis ? (t / totalDuration) * lenis.limit : 0
}
export function scrollToTime(): number {
  if (!lenis || lenis.limit === 0) return 0
  return (lenis.targetScroll / lenis.limit) * totalDuration
}
