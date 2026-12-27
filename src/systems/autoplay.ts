/**
 * Autoplay: flies the journey at a steady felt speed, slowing at each beat so the narrator can finish.
 * Any wheel, touch or key input pauses it and hands control back. The play button carries on from there.
 */
import gsap from 'gsap'
import { journeySettings } from '../config/journey'
import { narrationLeft, updateSound } from './audioDirector'
import { beatAt, beats } from './beats'
import { cancelTravel } from './chapterStops'
import { feltAt, feltLength, timeAt } from './pace'
import { driveTo, getFelt, inWalk, setDrive } from './scrollTimeline'
import { exhibits, stopAt, stops } from '../world/hall'

let playing = false
let speed = 0
const listeners = new Set<() => void>()
export const autoplayStore = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
  get: () => playing,
}
function set(p: boolean) {
  if (p === playing) return
  playing = p
  listeners.forEach((l) => l())
}

export function play() {
  cancelTravel()
  setDrive('auto')
  speed = 0
  set(true)
}
export function pause() {
  if (!playing) return
  set(false)
  setDrive('wheel')
}

/** Lets something else claim a tap on the picture, so it does not also play or pause. */
export const taps = { claimed: () => false }

/** Quiet seconds left after the last word of a beat before moving on. */
const BREATH = 0.9
const BREATH_QUIET = 3.5
let breath = 0
let lastBeat = -1
/** Seconds still to rest before the frame on show. */
let linger = 0
let lastStop = -1

function advance(dt: number) {
  const felt = getFelt()
  const t = timeAt(felt)
  const { museum } = journeySettings
  let target = inWalk(t) ? museum.autoplaySpeed : journeySettings.autoplaySpeed
  const i = beatAt(t)
  let wall = feltLength
  if (i !== lastBeat) { lastBeat = i; breath = i >= 0 ? (beats[i].quiet ? BREATH_QUIET : BREATH) : 0 }
  if (i >= 0) {
    const talk = narrationLeft(i)
    if (talk <= 0) breath = Math.max(0, breath - dt)
    const left = talk + breath
    const end = feltAt(beats[i].to)
    if (left > 0.05) {
      // Spread what is left of the view over what is left of the words.
      target = Math.min(target, Math.max(0, end - felt) / left)
      wall = end - 0.001
    }
  }
  // Every frame of the museum is given time, whether something is said there or not.
  const stop = inWalk(t) ? stopAt(t) : -1
  if (stop !== lastStop) { lastStop = stop; linger = stop < 0 ? 0 : exhibits[stop].quiet ? museum.lingerQuiet : museum.linger }
  if (stop >= 0) {
    linger = Math.max(0, linger - dt)
    if (linger > 0.05) {
      const end = feltAt(stops[stop][1])
      target = Math.min(target, Math.max(0, end - felt) / linger)
      wall = Math.min(wall, end - 0.001)
    }
  }
  speed += (target - speed) * (1 - Math.exp(-dt * 1.8))
  driveTo(Math.min(Math.max(felt, wall), felt + speed * dt))
  if (getFelt() >= feltLength - 0.002) pause()
}

export function initAutoplay(): () => void {
  const tick = (_: number, ms: number) => {
    const dt = Math.min(0.1, ms / 1000)
    if (document.hidden) return
    if (playing) advance(dt)
    updateSound(dt)
  }
  gsap.ticker.add(tick)

  const onKey = (e: KeyboardEvent) => {
    if (['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return
    // Pressing a focused button is meant for that button.
    if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement | null)?.closest('button')) return
    pause()
  }
  // A tap on the picture pauses or resumes; a drag scrolls, which also pauses.
  let down: { x: number; y: number; at: number; was: boolean } | null = null
  const onDown = (e: PointerEvent) => {
    down = e.pointerType === 'touch' && !(e.target as HTMLElement).closest('button, .chapterMenu, .enterScreen, .museumPanel') ? { x: e.clientX, y: e.clientY, at: e.timeStamp, was: playing } : null
  }
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10 || e.timeStamp - down.at > 350) return
    if (taps.claimed()) return
    if (down.was) pause()
    else if (getFelt() > feltAt(2)) play()
  }
  window.addEventListener('wheel', pause, { capture: true, passive: true })
  window.addEventListener('touchmove', pause, { capture: true, passive: true })
  window.addEventListener('keydown', onKey, { capture: true })
  window.addEventListener('pointerdown', onDown)
  window.addEventListener('pointerup', onUp)
  return () => {
    gsap.ticker.remove(tick)
    window.removeEventListener('wheel', pause, { capture: true })
    window.removeEventListener('touchmove', pause, { capture: true })
    window.removeEventListener('keydown', onKey, { capture: true })
    window.removeEventListener('pointerdown', onDown)
    window.removeEventListener('pointerup', onUp)
  }
}
