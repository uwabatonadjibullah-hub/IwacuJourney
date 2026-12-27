/**
 * The museum: opening a frame in the hall, reading it, moving to the next one, and going back to the walk.
 * The world tells this file what lies under a click; the panel and the hint listen to its state.
 */
import { wallFrames, windowStories, type MuseumFrame } from '../config/museum'
import { hallwayFrames } from '../config/journey'
import { exhibits } from '../world/hall'
import { exhibitTime } from '../world/path'
import { setReading } from './audioDirector'
import { autoplayStore, pause, play, taps } from './autoplay'
import { cancelTravel } from './chapterStops'
import { strollStore } from './stroll'
import { getLenis, getTime, seek, setDrive } from './scrollTimeline'

/** The words of every exhibit, in the order they are met. */
export const stories: MuseumFrame[] = exhibits.map((e) => {
  const wall = wallFrames.find((f) => f.id === e.id)
  if (wall) return wall
  const f = hallwayFrames.find((q) => q.id === e.id)!
  return { id: f.id, title: f.title, date: f.date, ...windowStories[f.id] }
})

/** Between these moments the visitor stands in the hall and frames can be opened. */
const HALL_FROM = 115.2
const HALL_TO = 166
export const inHall = (t = getTime()) => t > HALL_FROM && t < HALL_TO

interface MuseumState { open: number }
let state: MuseumState = { open: -1 }
const listeners = new Set<() => void>()
const set = (open: number) => { state = { open }; listeners.forEach((l) => l()) }
export const museumStore = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
  get: () => state,
}

/** The share of the screen the panel takes: below the frame, or beside it on short wide screens. */
export function panelRoom(w: number, h: number): { below: number; beside: number } {
  if (h < 560 && w > h) return { below: 0, beside: 0.5 }
  return { below: w < 768 ? 0.54 : 0.47, beside: 0 }
}

/** Set by the world: which exhibit lies under this point of the window, or none. */
export const picker = { at: (_x: number, _y: number): number => -1, view: () => '' }

let resume = false
let openedAt = 0

export function openExhibit(i: number) {
  if (i < 0 || i >= exhibits.length || i === state.open) return
  if (state.open < 0) {
    resume = autoplayStore.get()
    pause()
    cancelTravel()
    setDrive('hold')
    getLenis()?.stop()
  }
  openedAt = performance.now()
  setReading(exhibits[i].quiet ? 'quiet' : 'soft')
  set(i)
}
/** Back to the walk. If the journey was playing when the frame was opened, it plays on. */
export function closeExhibit(carryOn = true) {
  const i = state.open
  if (i < 0) return
  set(-1)
  setReading(null, exhibits[i].kind !== 'wall')
  // Whoever was walking freely goes on doing so.
  if (strollStore.get()) return
  seek(exhibitTime[i])
  getLenis()?.start()
  setDrive('wheel')
  if (resume && carryOn) play()
  resume = false
}
export const stepExhibit = (by: number) => openExhibit(state.open + by)

/** The exhibit closest to where the visitor stands, for those who use the keyboard. */
export function nearestExhibit(): number {
  const t = getTime()
  let best = 0
  exhibitTime.forEach((q, i) => { if (Math.abs(q - t) < Math.abs(exhibitTime[best] - t)) best = i })
  return best
}

export function initMuseum(): () => void {
  const UI = 'button, a, .museumPanel, .museumIndex, .chapterMenu, .enterScreen, .controls, .progressRail'
  let down: { x: number; y: number; at: number } | null = null
  let mine = false
  const onDown = (e: PointerEvent) => {
    mine = strollStore.get() || state.open >= 0 || picker.at(e.clientX, e.clientY) >= 0
    down = e.button === 0 && !(e.target as HTMLElement).closest(UI) ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null
  }
  const onUp = (e: PointerEvent) => {
    const d = down
    down = null
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || e.timeStamp - d.at > 600) return
    const i = picker.at(e.clientX, e.clientY)
    if (i >= 0 && i !== state.open) openExhibit(i)
    else if (i < 0) closeExhibit()
  }
  // Scrolling away from an open frame closes it and carries on with the walk.
  const onWheel = (e: WheelEvent) => {
    if (state.open < 0 || (e.target as HTMLElement).closest(UI) || performance.now() - openedAt < 1200 || Math.abs(e.deltaY) < 8) return
    closeExhibit()
  }
  const onKey = (e: KeyboardEvent) => {
    if (state.open < 0) return
    if (e.key === 'ArrowRight') { e.preventDefault(); stepExhibit(1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepExhibit(-1) }
  }
  taps.claimed = () => mine
  window.addEventListener('pointerdown', onDown)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('wheel', onWheel, { passive: true })
  window.addEventListener('keydown', onKey)
  return () => {
    window.removeEventListener('pointerdown', onDown)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('keydown', onKey)
  }
}
