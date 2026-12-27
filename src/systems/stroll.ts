/**
 * Walking freely in the museum. The flight goes on by itself until the visitor takes hold of the picture:
 * dragging any place that is not a frame turns the view, and from then on the wheel walks where the visitor looks.
 * On a touch screen a swipe sideways turns and a swipe up or down walks. "Continue the Flow" gives the way back.
 * This file listens to the hands. world/stroller.ts moves the camera.
 */
import { journeySettings } from '../config/journey'
import { clamp } from '../world/util'
import { setStrolling, unlock } from './audioDirector'
import { pause, play } from './autoplay'
import { cancelTravel } from './chapterStops'
import { getLenis, setDrive } from './scrollTimeline'

let free = false
const listeners = new Set<() => void>()
export const strollStore = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
  get: () => free,
}
const set = (f: boolean) => { free = f; document.body.classList.toggle('isStrolling', f); listeners.forEach((l) => l()) }

/** What the hands have asked for and the camera has not done yet: radians to turn and tilt, metres to walk. */
export const asked = { turn: 0, tilt: 0, walk: 0, dragging: false }

function begin() {
  if (free) return
  pause()
  cancelTravel()
  setDrive('hold')
  getLenis()?.stop()
  asked.turn = asked.tilt = asked.walk = 0
  setStrolling(true)
  set(true)
}
/** Ends the free walk. The camera finds its own way back to the path of the flight. */
export function endStroll() {
  if (!free) return
  set(false)
  asked.dragging = false
  setStrolling(false)
  getLenis()?.start()
  setDrive('wheel')
}
export function continueFlow() {
  endStroll()
  unlock()
  play()
}

const walk = (metres: number) => {
  const most = journeySettings.museum.strollLead
  asked.walk = clamp(asked.walk + metres, -most, most)
}

interface Hands {
  /** The visitor stands in the hall and nothing is open over it. */
  able: () => boolean
  /** There is a frame under this point of the window. */
  onFrame: (x: number, y: number) => boolean
}

export function initStroll({ able, onFrame }: Hands): () => void {
  const UI = 'button, a, .museumPanel, .museumIndex, .chapterMenu, .enterScreen, .controls, .progressRail'
  const S = journeySettings.museum
  let hold: { id: number; x: number; y: number; touch: boolean; moving: boolean } | null = null
  const release = () => { hold = null; asked.dragging = false; document.body.classList.remove('isLooking') }

  const onDown = (e: PointerEvent) => {
    if (hold || e.button !== 0 || !able() || (e.target as HTMLElement).closest(UI)) return
    const touch = e.pointerType !== 'mouse'
    // A frame is there to be clicked. Only fingers, which have no wheel, may also walk on from it.
    if (onFrame(e.clientX, e.clientY) && !(touch && free)) return
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, touch, moving: false }
  }
  const onMove = (e: PointerEvent) => {
    if (!hold || e.pointerId !== hold.id) return
    if (!able() || (!hold.touch && !(e.buttons & 1))) { release(); return }
    const dx = e.clientX - hold.x
    const dy = e.clientY - hold.y
    if (!hold.moving) {
      if (Math.hypot(dx, dy) < (hold.touch ? 12 : 6)) return
      // On a touch screen, swiping up or down still belongs to the flight until the visitor has turned.
      if (hold.touch && !free && Math.abs(dx) < Math.abs(dy) * 1.3) { hold = null; return }
      begin()
      hold.moving = asked.dragging = true
      document.body.classList.add('isLooking')
    }
    const perPixel = S.turnPerScreen / window.innerHeight
    asked.turn += dx * perPixel
    if (hold.touch) walk((-dy / window.innerHeight) * S.strollPerSwipe)
    else asked.tilt += dy * perPixel
    hold.x = e.clientX
    hold.y = e.clientY
  }
  const onUp = (e: PointerEvent) => { if (hold && e.pointerId === hold.id) release() }
  const onWheel = (e: WheelEvent) => {
    if (!free || !able() || e.ctrlKey || (e.target as HTMLElement).closest('.museumPanel, .museumIndex, .chapterMenu')) return
    const pixels = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? window.innerHeight : 1)
    walk((pixels / 100) * S.strollPerNotch)
  }
  // The arrow keys do the same for those without a mouse: left and right turn, then up and down walk.
  const onKey = (e: KeyboardEvent) => {
    if (!able() || e.altKey || e.ctrlKey || e.metaKey) return
    const side = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0
    const ahead = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
    if (side) { e.preventDefault(); begin(); asked.turn += side * 0.22 }
    else if (ahead && free) { e.preventDefault(); walk(ahead * S.strollPerNotch) }
  }
  window.addEventListener('pointerdown', onDown)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  window.addEventListener('wheel', onWheel, { passive: true })
  window.addEventListener('keydown', onKey)
  return () => {
    endStroll()
    release()
    window.removeEventListener('pointerdown', onDown)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('keydown', onKey)
  }
}
