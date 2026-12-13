/**
 * The nested zoom maths. Every scene is drawn in its own frame, in viewport heights.
 * A transform maps a scene point x to the screen: x * s + (x, y).
 * During a transition the outgoing scene zooms exponentially around the point that brings
 * its anchor to the centre, and the incoming scene is placed through that same nesting,
 * so the dive is one continuous move with no cut.
 */
import { chapters, dives, previewInParent, type Dive } from '../config/journey'
import { segments } from './scrollTimeline'

export interface Sim { s: number; x: number; y: number }
const ID: Sim = { s: 1, x: 0, y: 0 }
const compose = (a: Sim, b: Sim): Sim => ({ s: a.s * b.s, x: a.s * b.x + a.x, y: a.s * b.y + a.y })
/** Inner scene coordinates into outer scene coordinates. */
const place = (d: Dive): Sim => ({ s: 1 / d.factor, x: d.anchor[0], y: d.anchor[1] })
/** Outer scene coordinates into inner scene coordinates. */
const unplace = (d: Dive): Sim => ({ s: d.factor, x: -d.anchor[0] * d.factor, y: -d.anchor[1] * d.factor })
/** Zoom of the outer scene, p from 0 to 1, ending with the anchor centred at scale factor. */
function zoom(d: Dive, p: number): Sim {
  const s = Math.pow(d.factor, p)
  const k = d.factor / (d.factor - 1)
  return { s, x: d.anchor[0] * k * (1 - s), y: d.anchor[1] * k * (1 - s) }
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const easeInOutSine = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x)

const n = chapters.length
const diveOf = (i: number): Dive => dives[chapters[i].id] ?? { anchor: [0, 0], factor: 10, direction: 'in' }
const previews = chapters.map((c) => previewInParent.includes(c.id))

export interface DiveState {
  transforms: Sim[]
  opacity: number[]
  /** Continuous depth: chapter index plus transition progress. */
  depth: number
}

let cacheT = NaN
let cache: DiveState = { transforms: chapters.map(() => ID), opacity: chapters.map(() => 0), depth: 0 }

/** Transforms and opacities for every chapter scene at timeline time t. Cached per time value. */
export function diveState(t: number): DiveState {
  if (t === cacheT) return cache
  const T: (Sim | null)[] = new Array(n).fill(null)
  const O: number[] = new Array(n).fill(0)
  let depth = 0

  // Which hold or transition are we in?
  let k = -1
  let p = 0
  for (let i = 0; i < n; i++) {
    const s = segments[i]
    if (t <= s.holdEnd || i === n - 1) {
      if (i > 0 && t < s.holdStart) {
        k = i - 1
        const from = segments[i - 1].holdEnd
        p = easeInOutSine((t - from) / (s.holdStart - from))
      } else {
        T[i] = ID
        O[i] = 1
        depth = i
        if (i < n - 1 && previews[i + 1] && diveOf(i).direction === 'in') O[i + 1] = 1
      }
      break
    }
  }

  if (k >= 0) {
    const d = diveOf(k)
    depth = k + p
    if (d.direction === 'in') {
      T[k] = zoom(d, p)
      T[k + 1] = compose(T[k]!, place(d))
      if (previews[k + 1]) {
        // A see through scene (galaxy, Earth, the last frame) is already in view: the old scene dissolves around it.
        O[k + 1] = 1
        O[k] = 1 - smooth(0.55, 0.95, p)
      } else {
        // The next scene appears once it has grown to about half the screen, so its edges are never seen.
        // Until then we are zooming into the small feature drawn at the anchor of this scene.
        O[k + 1] = d.fadeIn ? smooth(d.fadeIn[0], d.fadeIn[1], p) : smooth(0.45, 0.8, T[k + 1]!.s)
        O[k] = 1 - smooth(0.8, 1, p)
      }
      if (k + 2 < n && previews[k + 2] && diveOf(k + 1).direction === 'in') O[k + 2] = O[k + 1]
    } else {
      T[k + 1] = zoom(d, 1 - p)
      T[k] = compose(T[k + 1]!, place(d))
      // Pulling back: the wide scene settles in underneath while the inner one shrinks and dissolves.
      // The inner scene is gone before it shrinks below about half the screen, so its edges are never seen.
      O[k + 1] = smooth(0, 0.3, p)
      O[k] = smooth(0.45, 0.8, T[k]!.s)
    }
  }

  // Derive every other scene through the chain of anchors.
  const first = T.findIndex((x) => x !== null)
  let last = first
  while (last + 1 < n && T[last + 1] !== null) last++
  for (let j = last + 1; j < n; j++) {
    const d = diveOf(j - 1)
    T[j] = compose(T[j - 1]!, d.direction === 'in' ? place(d) : unplace(d))
  }
  for (let j = first - 1; j >= 0; j--) {
    const d = diveOf(j)
    T[j] = compose(T[j + 1]!, d.direction === 'in' ? unplace(d) : place(d))
  }

  cacheT = t
  cache = { transforms: T as Sim[], opacity: O, depth }
  return cache
}

/**
 * A layer with parallax weight w zooms as s to the power w around the same fixed point,
 * so near layers rush past faster than far ones. Weight 1 follows the scene exactly.
 */
export function weighted(b: Sim, w: number): Sim {
  // Parallax only while a scene swells past full size. A scene still growing toward us
  // stays flat, so its near layers never shrink away and open gaps.
  if (w === 1 || b.s <= 1) return b
  const sw = Math.pow(b.s, w)
  if (Math.abs(1 - b.s) < 1e-6) return { s: sw, x: b.x, y: b.y }
  const fx = b.x / (1 - b.s)
  const fy = b.y / (1 - b.s)
  return { s: sw, x: fx * (1 - sw), y: fy * (1 - sw) }
}

/** Render order: inner scenes draw over outer ones, so a pull back draws the inner chapter on top. */
export const sceneOrder: number[] = (() => {
  const order = chapters.map((_, i) => i * 20)
  for (let i = 1; i < n; i++) if (diveOf(i - 1).direction === 'out') order[i] = order[i - 1] - 10
  return order
})()
