/**
 * PLACEHOLDER artwork, drawn in code. Every layer here is replaced by the owner's
 * photos and footage in M6. Shapes are simple on purpose; they exist so the pacing
 * and the dive can be judged. Each feature the dive aims for sits at its chapter's
 * anchor in journey.ts (dives).
 */
import type { ChapterId } from '../config/journey'
import { dives } from '../config/journey'
import type { Painter } from './layers'

export interface PaintedLayerDef {
  pos: [number, number]
  size: [number, number]
  weight?: number
  res?: number
  edge?: [number, number]
  opacity?: number
  drift?: [number, number, number]
  additive?: boolean
  round?: boolean
  paint: Painter
}

type Stops = Array<[number, string]>

// Small drawing helpers. u and v run 0 to 1 across the layer canvas, v downward.

function vertical(stops: Stops): Painter {
  return (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    stops.forEach(([o, col]) => g.addColorStop(o, col))
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  }
}

/** Deterministic pseudo random numbers, so the art is the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

interface RidgeOpts {
  top: number
  waves: Array<[number, number, number]> // frequency, phase, amplitude (all in v units)
  colour: string | ((c: CanvasRenderingContext2D, w: number, h: number) => CanvasGradient)
  bumps?: Array<[number, number, number]> // u centre, height (v units), width (u units)
}

function ridgeY(u: number, o: RidgeOpts) {
  let v = o.top
  for (const [f, ph, a] of o.waves) v += Math.sin(u * f * Math.PI * 2 + ph) * a
  for (const [bu, bh, bw] of o.bumps ?? []) v -= bh * Math.exp(-(((u - bu) / bw) ** 2))
  return v
}

function ridge(o: RidgeOpts): Painter {
  return (c, w, h) => {
    c.beginPath()
    c.moveTo(0, h)
    for (let x = 0; x <= w; x += Math.max(1, w / 400)) c.lineTo(x, ridgeY(x / w, o) * h)
    c.lineTo(w, h)
    c.closePath()
    c.fillStyle = typeof o.colour === 'string' ? o.colour : o.colour(c, w, h)
    c.fill()
  }
}

/**
 * A backdrop far larger than the screen, so an incoming scene covers the view as soon as
 * it starts to fade in, with no visible edge. The gradient is laid out over the central
 * core (4.2 by 3 viewport heights) and its end colours carry on beyond it.
 */
const BACK: [number, number] = [12, 9]
const CORE: [number, number] = [4.2, 3]
function backdrop(stops: Stops, kind: 'vertical' | 'radial' = 'vertical', cy = 0.5): PaintedLayerDef {
  return {
    pos: [0, 0], size: BACK, res: 24, weight: 0.85, edge: [0.4, 0.4], round: true,
    paint: (c, w, h) => {
      const cw = (CORE[0] / BACK[0]) * w
      const ch = (CORE[1] / BACK[1]) * h
      const y0 = (h - ch) / 2
      const g = kind === 'vertical'
        ? c.createLinearGradient(0, y0, 0, y0 + ch)
        : c.createRadialGradient(w / 2, y0 + ch * cy, 0, w / 2, y0 + ch * cy, Math.max(cw, ch) * 0.6)
      stops.forEach(([o, col]) => g.addColorStop(o, col))
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    },
  }
}

function layered(...painters: Painter[]): Painter {
  return (c, w, h) => painters.forEach((p) => p(c, w, h))
}

/** Converts a point in scene viewport heights into this layer's canvas pixels. */
function at(def: { pos: [number, number]; size: [number, number] }, w: number, h: number, X: number, Y: number) {
  return [((X - def.pos[0]) / def.size[0] + 0.5) * w, (0.5 - (Y - def.pos[1]) / def.size[1]) * h] as const
}
/** Converts a length in viewport heights into canvas pixels for this layer. */
const px = (def: { size: [number, number] }, h: number, len: number) => (len / def.size[1]) * h

function mistBand(alpha: number): Painter {
  return (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(244, 239, 230, 0)')
    g.addColorStop(0.5, `rgba(244, 239, 230, ${alpha})`)
    g.addColorStop(1, 'rgba(244, 239, 230, 0)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    const r = rng(7)
    for (let i = 0; i < 40; i++) {
      const x = r() * w
      const y = h * (0.35 + r() * 0.3)
      const rad = h * (0.2 + r() * 0.35)
      const gg = c.createRadialGradient(x, y, 0, x, y, rad)
      gg.addColorStop(0, `rgba(244, 239, 230, ${alpha * 0.5})`)
      gg.addColorStop(1, 'rgba(244, 239, 230, 0)')
      c.fillStyle = gg
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
  }
}

// Chapter 5, the thousand hills

const a5 = dives.ch05!.anchor
const hillsMid = { pos: [0, -0.7] as [number, number], size: [3.4, 1.4] as [number, number] }
const hills: PaintedLayerDef[] = [
  backdrop([[0, '#6E93B4'], [0.42, '#B9CFDA'], [0.5, '#F1E4C8'], [0.56, '#A9BFA0'], [1, '#2F5631']]),
  {
    pos: [0, -0.62], size: [3.6, 1.6], res: 500, weight: 0.92, edge: [0.12, 0.05],
    paint: layered(
      ridge({ top: 0.06, waves: [[3, 0.4, 0.02], [7, 1.2, 0.01], [13, 0.2, 0.005]], colour: '#8AA79A' }),
      ridge({ top: 0.12, waves: [[4, 2.1, 0.025], [9, 0.7, 0.01]], colour: '#719583' }),
    ),
  },
  { pos: [0, 0.0], size: [3.8, 0.36], res: 120, weight: 0.97, edge: [0.1, 0.0], drift: [0.05, 0, 40], paint: mistBand(0.55) },
  {
    ...hillsMid, res: 650, weight: 1, edge: [0.12, 0.04],
    paint: (c, w, h) => {
      const [ux] = at(hillsMid, w, h, a5[0], a5[1])
      const peak = ux / w
      const o: RidgeOpts = { top: 0.17, waves: [[2.5, 0.3, 0.03], [6, 1.7, 0.012], [15, 0.4, 0.004]], colour: '#557F47', bumps: [[peak, 0.11, 0.035]] }
      ridge(o)(c, w, h)
      // Terraces: soft lighter lines following the slope.
      c.strokeStyle = 'rgba(190, 214, 140, 0.18)'
      c.lineWidth = Math.max(1, h * 0.004)
      for (let k = 1; k < 18; k++) {
        c.beginPath()
        for (let x = 0; x <= w; x += w / 300) {
          const y = (ridgeY(x / w, o) + k * 0.035) * h
          x === 0 ? c.moveTo(x, y) : c.lineTo(x, y)
        }
        c.stroke()
      }
      // A few round houses on the hill top the dive aims for.
      const [hx, hy] = at(hillsMid, w, h, a5[0], a5[1])
      const r = px(hillsMid, h, 0.006)
      c.fillStyle = '#8A5A2B'
      for (const dx of [-2.6, 0, 2.4]) {
        c.beginPath()
        c.arc(hx + dx * r * 1.6, hy + r * 0.6, r, Math.PI, 0)
        c.fill()
      }
    },
  },
  {
    pos: [0, -0.78], size: [3.6, 0.8], res: 500, weight: 1.3, edge: [0.1, 0.04],
    paint: ridge({ top: 0.1, waves: [[2, 1.1, 0.05], [5, 0.2, 0.02], [19, 0.9, 0.004]], colour: '#2F5631' }),
  },
]

// Chapter 6, culture

const a6 = dives.ch06!.anchor
const distantHill = { pos: [a6[0], a6[1] - 0.04] as [number, number], size: [0.7, 0.24] as [number, number] }
function basket(c: CanvasRenderingContext2D, x: number, base: number, s: number, accent: string) {
  // Uduseke: a round woven body with a tall pointed lid.
  const bw = s * 0.42
  const bh = s * 0.34
  c.fillStyle = '#D8B47A'
  c.beginPath()
  c.moveTo(x - bw * 0.55, base)
  c.bezierCurveTo(x - bw, base - bh * 0.35, x - bw * 0.9, base - bh, x - bw * 0.45, base - bh)
  c.lineTo(x + bw * 0.45, base - bh)
  c.bezierCurveTo(x + bw * 0.9, base - bh, x + bw, base - bh * 0.35, x + bw * 0.55, base)
  c.closePath()
  c.fill()
  c.beginPath()
  c.moveTo(x - bw * 0.5, base - bh)
  c.quadraticCurveTo(x - bw * 0.15, base - bh - s * 0.25, x, base - bh - s * 0.66)
  c.quadraticCurveTo(x + bw * 0.15, base - bh - s * 0.25, x + bw * 0.5, base - bh)
  c.closePath()
  c.fill()
  // Woven zigzag bands.
  c.strokeStyle = accent
  c.lineWidth = s * 0.012
  for (const band of [0.35, 0.6, 0.82]) {
    const y = base - bh * band
    const half = bw * (0.95 - Math.abs(band - 0.5) * 0.6)
    c.beginPath()
    for (let i = 0; i <= 12; i++) {
      const xx = x - half + (i / 12) * half * 2
      c.lineTo(xx, y + (i % 2 ? -1 : 1) * s * 0.02)
    }
    c.stroke()
  }
  for (const band of [0.25, 0.5]) {
    const y = base - bh - s * 0.66 * band
    const half = bw * 0.5 * (1 - band * 0.9)
    c.beginPath()
    for (let i = 0; i <= 8; i++) c.lineTo(x - half + (i / 8) * half * 2, y + (i % 2 ? -1 : 1) * s * 0.015)
    c.stroke()
  }
}

function drum(c: CanvasRenderingContext2D, x: number, base: number, s: number) {
  // Ingoma: a tall wooden drum, wider at the top, with a laced skin.
  const top = base - s
  const wt = s * 0.36
  const wb = s * 0.24
  c.fillStyle = '#5A3418'
  c.beginPath()
  c.moveTo(x - wt, top)
  c.lineTo(x + wt, top)
  c.lineTo(x + wb, base)
  c.lineTo(x - wb, base)
  c.closePath()
  c.fill()
  c.strokeStyle = 'rgba(236, 220, 190, 0.7)'
  c.lineWidth = s * 0.012
  for (let i = 0; i <= 10; i++) {
    const k = i / 10
    c.beginPath()
    c.moveTo(x - wt + k * wt * 2, top + s * 0.03)
    c.lineTo(x - wb * 0.9 + ((k + 0.05) % 1) * wb * 1.8, top + s * 0.55)
    c.stroke()
  }
  c.fillStyle = '#E8D6B0'
  c.beginPath()
  c.ellipse(x, top, wt, s * 0.07, 0, 0, Math.PI * 2)
  c.fill()
}

const culture: PaintedLayerDef[] = [
  backdrop([[0, '#C9824A'], [0.35, '#8E4A22'], [1, '#2E160A']], 'radial', 0.45),
  {
    pos: [0, 0.36], size: [3.6, 0.22], res: 500, weight: 0.9, edge: [0.12, 0.2], opacity: 0.35,
    paint: (c, w, h) => {
      // A geometric band of triangles, in black and ivory.
      const n = 48
      for (let i = 0; i < n; i++) {
        c.fillStyle = i % 2 ? '#F4EFE6' : '#1A0F08'
        c.beginPath()
        c.moveTo((i / n) * w, h)
        c.lineTo(((i + 0.5) / n) * w, 0)
        c.lineTo(((i + 1) / n) * w, h)
        c.fill()
      }
    },
  },
  {
    ...distantHill, res: 900, weight: 0.95, edge: [0.25, 0.15],
    paint: (c, w, h) => {
      ridge({ top: 0.55, waves: [[1.2, 0.4, 0.02]], colour: '#5E3A20', bumps: [[0.5, 0.28, 0.22]] })(c, w, h)
      const [x, y] = at(distantHill, w, h, a6[0], a6[1])
      const r = px(distantHill, h, 0.018)
      c.fillStyle = '#2A1609'
      c.beginPath()
      c.moveTo(x - r * 1.4, y + r * 0.9)
      c.quadraticCurveTo(x - r * 1.3, y - r, x, y - r * 1.6)
      c.quadraticCurveTo(x + r * 1.3, y - r, x + r * 1.4, y + r * 0.9)
      c.fill()
    },
  },
  {
    pos: [0, -0.2], size: [1.6, 0.6], res: 900, weight: 1.05, edge: [0.1, 0.06],
    paint: (c, w, h) => {
      const base = h * 0.9
      basket(c, w * 0.32, base, h * 0.62, '#2A1609')
      basket(c, w * 0.5, base, h * 0.85, '#9E2B1E')
      basket(c, w * 0.68, base, h * 0.55, '#2A1609')
    },
  },
  {
    pos: [0, -0.3], size: [3.2, 0.7], res: 600, weight: 1.22, edge: [0.08, 0.06],
    paint: (c, w, h) => {
      const base = h * 0.95
      drum(c, w * 0.29, base, h * 0.55)
      drum(c, w * 0.34, base, h * 0.45)
      drum(c, w * 0.66, base, h * 0.5)
      drum(c, w * 0.71, base, h * 0.42)
    },
  },
]

// Chapter 7, the ingoro

const a7 = dives.ch07!.anchor
const palace = { pos: [0, 0] as [number, number], size: [0.9, 0.75] as [number, number] }
const ingoro: PaintedLayerDef[] = [
  backdrop([[0, '#3D3358'], [0.36, '#8C5E6E'], [0.47, '#E9A867'], [0.52, '#F2C27E'], [0.6, '#5B6A2E'], [1, '#4A3015']]),
  {
    pos: [0, -0.75], size: [3.6, 1.2], res: 500, weight: 0.97, edge: [0.12, 0.04],
    paint: ridge({ top: 0.42, waves: [[1, 0.8, 0.04], [4, 0.2, 0.01]], colour: '#5B6A2E', bumps: [[0.5, 0.36, 0.2]] }),
  },
  {
    ...palace, res: 1100, weight: 1, edge: [0.06, 0.02],
    paint: (c, w, h) => {
      // A tall thatched dome with a spire, as at the King's Palace in Nyanza.
      const [cx, baseY] = at(palace, w, h, 0, -0.285)
      const [, apexY] = at(palace, w, h, 0, 0.27)
      const half = px(palace, h, 0.3)
      c.fillStyle = '#A97E45'
      c.beginPath()
      c.moveTo(cx - half, baseY)
      c.bezierCurveTo(cx - half * 1.05, baseY - (baseY - apexY) * 0.55, cx - half * 0.45, apexY + (baseY - apexY) * 0.12, cx, apexY)
      c.bezierCurveTo(cx + half * 0.45, apexY + (baseY - apexY) * 0.12, cx + half * 1.05, baseY - (baseY - apexY) * 0.55, cx + half, baseY)
      c.closePath()
      c.fill()
      // Thatch lines.
      c.save()
      c.clip()
      c.strokeStyle = 'rgba(70, 45, 20, 0.35)'
      c.lineWidth = Math.max(1, h * 0.003)
      for (let i = -24; i <= 24; i++) {
        c.beginPath()
        c.moveTo(cx, apexY)
        c.quadraticCurveTo(cx + i * half * 0.04, baseY - (baseY - apexY) * 0.5, cx + i * half * 0.05, baseY)
        c.stroke()
      }
      const g = c.createLinearGradient(cx - half, 0, cx + half, 0)
      g.addColorStop(0, 'rgba(255, 220, 160, 0.25)')
      g.addColorStop(1, 'rgba(40, 20, 10, 0.35)')
      c.fillStyle = g
      c.fillRect(cx - half, apexY, half * 2, baseY - apexY)
      c.restore()
      // Spire.
      c.strokeStyle = '#4A3015'
      c.lineWidth = Math.max(2, h * 0.008)
      c.beginPath()
      c.moveTo(cx, apexY + h * 0.01)
      c.lineTo(cx, apexY - px(palace, h, 0.05))
      c.stroke()
      // The doorway the dive enters: dark, arched.
      const [dx, dy] = at(palace, w, h, a7[0], a7[1])
      const dw = px(palace, h, 0.045)
      const dh = px(palace, h, 0.09)
      c.fillStyle = '#120A05'
      c.beginPath()
      c.moveTo(dx - dw, dy + dh * 0.5)
      c.lineTo(dx - dw, dy - dh * 0.2)
      c.quadraticCurveTo(dx, dy - dh * 0.75, dx + dw, dy - dh * 0.2)
      c.lineTo(dx + dw, dy + dh * 0.5)
      c.closePath()
      c.fill()
    },
  },
  {
    pos: [0, -0.43], size: [3.4, 0.36], res: 500, weight: 1.25, edge: [0.08, 0.05],
    paint: (c, w, h) => {
      // A woven reed fence, open in the middle for the path to the door.
      for (let x = 0; x < w; x += w / 220) {
        const u = x / w
        if (u > 0.43 && u < 0.57) continue
        c.fillStyle = u * 7 % 1 > 0.5 ? '#6B4A22' : '#7C5A2C'
        c.fillRect(x, h * 0.35, w / 260, h * 0.65)
      }
      c.fillStyle = '#4A3015'
      c.fillRect(0, h * 0.5, w * 0.43, h * 0.03)
      c.fillRect(w * 0.57, h * 0.5, w * 0.43, h * 0.03)
    },
  },
]

// Chapter 8, the museum hallway

const a8 = dives.ch08!.anchor
const hall = { pos: [0, 0] as [number, number], size: [2.6, 1.5] as [number, number] }
const hallway: PaintedLayerDef[] = [
  backdrop([[0, '#140C07'], [1, '#1E120A']]),
  {
    ...hall, res: 900, weight: 1, edge: [0.08, 0.08],
    paint: (c, w, h) => {
      const [vx, vy] = at(hall, w, h, a8[0], a8[1])
      const ew = px(hall, h, 0.2)
      const eh = px(hall, h, 0.14)
      const L = vx - ew, R = vx + ew, T = vy - eh, B = vy + eh
      const poly = (pts: Array<[number, number]>, fill: string | CanvasGradient) => {
        c.fillStyle = fill
        c.beginPath()
        pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
        c.closePath()
        c.fill()
      }
      const wallL = c.createLinearGradient(0, 0, L, 0)
      wallL.addColorStop(0, '#3A2414')
      wallL.addColorStop(1, '#22150B')
      const wallR = c.createLinearGradient(w, 0, R, 0)
      wallR.addColorStop(0, '#3A2414')
      wallR.addColorStop(1, '#22150B')
      poly([[0, 0], [L, T], [L, B], [0, h]], wallL)
      poly([[w, 0], [R, T], [R, B], [w, h]], wallR)
      poly([[0, 0], [w, 0], [R, T], [L, T]], '#1A0F07')
      const floor = c.createLinearGradient(0, h, 0, B)
      floor.addColorStop(0, '#5C3A1E')
      floor.addColorStop(1, '#2A190C')
      poly([[0, h], [w, h], [R, B], [L, B]], floor)
      poly([[L, T], [R, T], [R, B], [L, B]], '#2C1B0E')
      // Ceiling beams.
      c.strokeStyle = 'rgba(181, 121, 63, 0.35)'
      c.lineWidth = Math.max(1, h * 0.004)
      for (let k = 0; k < 9; k++) {
        const f = Math.pow(k / 9, 1.6)
        c.beginPath()
        c.moveTo(f * L, f * T)
        c.lineTo(w - f * (w - R), f * T)
        c.stroke()
      }
      // Seven frames along the walls, nearest first. Frame 6 stays plain and dark.
      const frameAt = (side: -1 | 1, k: number, quiet: boolean) => {
        const f0 = 0.12 + k * 0.22
        const f1 = f0 + 0.12
        const xa = side < 0 ? f0 * L : w - f0 * (w - R)
        const xb = side < 0 ? f1 * L : w - f1 * (w - R)
        const ya = f0 * T + (1 - f0) * h * 0.22
        const yb = f1 * T + (1 - f1) * h * 0.22
        const ya2 = h - (f0 * (h - B) + (1 - f0) * h * 0.38)
        const yb2 = h - (f1 * (h - B) + (1 - f1) * h * 0.38)
        poly([[xa, ya], [xb, yb], [xb, yb2], [xa, ya2]], '#B5793F')
        const inset = 0.12
        const lerp = (p: number, q: number, s: number) => p + (q - p) * s
        poly(
          [
            [lerp(xa, xb, inset), lerp(ya, yb, inset) + (ya2 - ya) * inset],
            [lerp(xa, xb, 1 - inset), lerp(ya, yb, 1 - inset) + (yb2 - yb) * inset],
            [lerp(xa, xb, 1 - inset), lerp(yb2, ya2, inset) - (yb2 - yb) * inset],
            [lerp(xa, xb, inset), lerp(ya2, yb2, inset) - (ya2 - ya) * inset],
          ],
          quiet ? '#3A3632' : '#6E5A44',
        )
      }
      const order: Array<[-1 | 1, number, boolean]> = [[-1, 0, false], [1, 0, false], [-1, 1, false], [1, 1, false], [-1, 2, false], [1, 2, true], [-1, 3, false]]
      order.forEach(([s, k, q]) => frameAt(s, k, q))
      // Pools of warm light on the floor.
      for (let k = 0; k < 4; k++) {
        const f = 0.2 + k * 0.22
        const y = h - f * (h - B)
        const rx = (1 - f) * w * 0.25 + ew * 0.6
        const g = c.createRadialGradient(vx, y, 0, vx, y, rx)
        g.addColorStop(0, 'rgba(250, 210, 1, 0.08)')
        g.addColorStop(1, 'rgba(250, 210, 1, 0)')
        c.fillStyle = g
        c.fillRect(vx - rx, y - rx * 0.3, rx * 2, rx * 0.6)
      }
    },
  },
]

// Chapter 9, the last frame. It fills the screen, and it is what sits at the end of the hall.

const framePainting = { pos: [0, 0] as [number, number], size: [1.9, 1.1] as [number, number] }
const lastFrame: PaintedLayerDef[] = [
  {
    ...framePainting, res: 900, weight: 1, edge: [0, 0],
    paint: (c, w, h) => {
      const b = px(framePainting, h, 0.06)
      c.fillStyle = '#B5793F'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#7A4E24'
      c.fillRect(b * 0.35, b * 0.35, w - b * 0.7, h - b * 0.7)
      c.save()
      c.translate(b, b)
      const iw = w - b * 2
      const ih = h - b * 2
      vertical([[0, '#5B4A7A'], [0.45, '#E8A060'], [0.58, '#F6CF7A'], [1, '#C7843E']])(c, iw, ih)
      const sun = c.createRadialGradient(iw * 0.5, ih * 0.56, 0, iw * 0.5, ih * 0.56, ih * 0.3)
      sun.addColorStop(0, 'rgba(255, 244, 214, 1)')
      sun.addColorStop(0.15, 'rgba(255, 230, 170, 0.9)')
      sun.addColorStop(1, 'rgba(255, 210, 120, 0)')
      c.fillStyle = sun
      c.fillRect(0, 0, iw, ih)
      ridge({ top: 0.62, waves: [[2, 0.5, 0.03], [5, 1.3, 0.01]], colour: '#7A5A6A' })(c, iw, ih)
      ridge({ top: 0.72, waves: [[1.5, 2.2, 0.04], [6, 0.1, 0.01]], colour: '#4D3A3E' })(c, iw, ih)
      c.restore()
    },
  },
]

// Chapter 10, modern Rwanda at golden hour

const a10 = dives.ch10!.anchor
const farHills10 = { pos: [0, -0.45] as [number, number], size: [3.4, 1.2] as [number, number] }
const city = { pos: [0, -0.22] as [number, number], size: [2.4, 0.6] as [number, number] }
const modern: PaintedLayerDef[] = [
  backdrop([[0, '#3E3466'], [0.34, '#B8645A'], [0.47, '#F2B366'], [0.53, '#F8D58C'], [0.6, '#6B4E4A'], [1, '#1E1510']]),
  {
    ...farHills10, res: 700, weight: 0.93, edge: [0.12, 0.04],
    paint: (c, w, h) => {
      ridge({ top: 0.08, waves: [[2, 0.3, 0.015], [7, 1.1, 0.006]], colour: '#8F6E7E' })(c, w, h)
      // Tiny volcano cones on the horizon, where the dive heads next.
      const [vx, vy] = at(farHills10, w, h, a10[0], a10[1])
      c.fillStyle = '#7A5E72'
      for (const [dx, s] of [[-0.035, 0.6], [0, 1], [0.03, 0.75]] as const) {
        const x = vx + px(farHills10, h, dx)
        const r = px(farHills10, h, 0.03 * s)
        c.beginPath()
        c.moveTo(x - r * 1.4, vy + r * 0.6)
        c.lineTo(x - r * 0.12, vy - r * 0.55)
        c.lineTo(x + r * 0.12, vy - r * 0.55)
        c.lineTo(x + r * 1.4, vy + r * 0.6)
        c.fill()
      }
      ridge({ top: 0.2, waves: [[3, 2.3, 0.02], [9, 0.4, 0.006]], colour: '#6B4E4A' })(c, w, h)
    },
  },
  {
    ...city, res: 900, weight: 1, edge: [0.1, 0.05],
    paint: (c, w, h) => {
      const ground = h * 0.82
      const dark = '#2A1C16'
      const windows = (x: number, y: number, bw: number, bh: number) => {
        const r = rng(Math.round(x * 13 + y))
        c.fillStyle = 'rgba(255, 214, 140, 0.8)'
        for (let yy = y + bh * 0.08; yy < y + bh * 0.95; yy += bh * 0.08) {
          for (let xx = x + bw * 0.1; xx < x + bw * 0.9; xx += bw * 0.12) if (r() > 0.45) c.fillRect(xx, yy, bw * 0.05, bh * 0.03)
        }
      }
      // Towers.
      const r = rng(11)
      for (let i = 0; i < 26; i++) {
        const bw = w * (0.015 + r() * 0.025)
        const bh = h * (0.12 + r() * 0.32)
        const x = w * (0.05 + r() * 0.9)
        c.fillStyle = dark
        c.fillRect(x, ground - bh, bw, bh)
        windows(x, ground - bh, bw, bh)
      }
      // Kigali Convention Centre: a tall dome, lit in bands.
      const [kx] = at(city, w, h, -0.13, 0)
      const kr = px(city, h, 0.11)
      c.fillStyle = '#3A2A20'
      c.beginPath()
      c.moveTo(kx - kr * 0.75, ground)
      c.quadraticCurveTo(kx - kr * 0.7, ground - kr * 1.9, kx, ground - kr * 2.05)
      c.quadraticCurveTo(kx + kr * 0.7, ground - kr * 1.9, kx + kr * 0.75, ground)
      c.fill()
      c.save()
      c.clip()
      for (let k = 0; k < 7; k++) {
        c.fillStyle = k % 2 ? 'rgba(0, 161, 222, 0.55)' : 'rgba(250, 210, 1, 0.5)'
        c.fillRect(kx - kr, ground - kr * 2.05 + k * kr * 0.3, kr * 2, kr * 0.12)
      }
      c.restore()
      // BK Arena: a long low hall with a curved roof.
      const [bx] = at(city, w, h, -0.46, 0)
      const bw = px(city, h, 0.24)
      c.fillStyle = '#33241C'
      c.beginPath()
      c.moveTo(bx - bw / 2, ground)
      c.lineTo(bx - bw / 2, ground - h * 0.12)
      c.quadraticCurveTo(bx, ground - h * 0.22, bx + bw / 2, ground - h * 0.12)
      c.lineTo(bx + bw / 2, ground)
      c.fill()
      c.fillStyle = 'rgba(255, 214, 140, 0.5)'
      c.fillRect(bx - bw * 0.4, ground - h * 0.08, bw * 0.8, h * 0.015)
      // Amahoro Stadium: a wide bowl with floodlights.
      const [sx] = at(city, w, h, 0.32, 0)
      const sw = px(city, h, 0.3)
      c.fillStyle = '#30221A'
      c.beginPath()
      c.ellipse(sx, ground - h * 0.03, sw / 2, h * 0.09, 0, Math.PI, 0)
      c.fill()
      c.fillRect(sx - sw / 2, ground - h * 0.03, sw, h * 0.03)
      for (const fx of [-0.45, 0.45]) {
        c.fillStyle = '#30221A'
        c.fillRect(sx + fx * sw - 2, ground - h * 0.28, 4, h * 0.25)
        const g = c.createRadialGradient(sx + fx * sw, ground - h * 0.28, 0, sx + fx * sw, ground - h * 0.28, h * 0.06)
        g.addColorStop(0, 'rgba(255, 250, 230, 0.95)')
        g.addColorStop(1, 'rgba(255, 250, 230, 0)')
        c.fillStyle = g
        c.fillRect(sx + fx * sw - h * 0.06, ground - h * 0.34, h * 0.12, h * 0.12)
      }
      c.fillStyle = dark
      c.fillRect(0, ground, w, h - ground)
    },
  },
  {
    pos: [0, -0.62], size: [3.4, 0.55], res: 500, weight: 1.28, edge: [0.08, 0.04],
    paint: layered(
      ridge({ top: 0.25, waves: [[2.5, 0.6, 0.06], [11, 0.2, 0.01]], colour: '#1E1510' }),
      (c, w, h) => {
        const r = rng(5)
        c.fillStyle = '#1E1510'
        for (let i = 0; i < 40; i++) {
          const x = r() * w
          const y = h * (0.1 + r() * 0.2)
          c.beginPath()
          c.arc(x, y, h * (0.03 + r() * 0.06), 0, Math.PI * 2)
          c.fill()
        }
      },
    ),
  },
]

// Chapter 11, the Virunga

const virunga: PaintedLayerDef[] = [
  backdrop([[0, '#5A6E7E'], [0.42, '#A9B7BC'], [0.5, '#D9DDD6'], [0.6, '#4A6650'], [1, '#1F3A22']]),
  {
    pos: [0, -0.45], size: [3.4, 1.3], res: 600, weight: 0.93, edge: [0.12, 0.04],
    paint: (c, w, h) => {
      // Volcano cones, the tallest in the middle.
      const cones: Array<[number, number, number, string]> = [[0.28, 0.38, 0.1, '#7D8C96'], [0.4, 0.3, 0.14, '#6C7C86'], [0.5, 0.2, 0.16, '#5D6D78'], [0.62, 0.28, 0.12, '#6C7C86'], [0.74, 0.36, 0.1, '#7D8C96']]
      for (const [u, top, half, col] of cones) {
        c.fillStyle = col
        c.beginPath()
        c.moveTo((u - half * 2.2) * w, h)
        c.quadraticCurveTo((u - half * 0.6) * w, top * h + h * 0.05, (u - 0.008) * w, top * h)
        c.lineTo((u + 0.008) * w, top * h)
        c.quadraticCurveTo((u + half * 0.6) * w, top * h + h * 0.05, (u + half * 2.2) * w, h)
        c.fill()
      }
    },
  },
  { pos: [0, -0.04], size: [3.8, 0.34], res: 120, weight: 0.98, edge: [0.1, 0], drift: [0.06, 0, 46], paint: mistBand(0.6) },
  {
    pos: [0, -0.58], size: [3.6, 0.9], res: 500, weight: 1.15, edge: [0.1, 0.04],
    paint: (c, w, h) => {
      const r = rng(21)
      c.fillStyle = '#1F3A22'
      c.fillRect(0, h * 0.4, w, h * 0.6)
      for (let i = 0; i < 220; i++) {
        const x = r() * w
        const y = h * (0.22 + r() * 0.3)
        c.fillStyle = r() > 0.5 ? '#25452A' : '#1A3220'
        c.beginPath()
        c.arc(x, y, h * (0.04 + r() * 0.06), 0, Math.PI * 2)
        c.fill()
      }
    },
  },
  {
    pos: [0.0, -0.33], size: [0.26, 0.22], res: 900, weight: 1.2, edge: [0.02, 0.02],
    paint: (c, w, h) => {
      // A seated gorilla, in silhouette.
      c.fillStyle = '#141614'
      c.beginPath()
      c.ellipse(w * 0.5, h * 0.66, w * 0.3, h * 0.32, 0, 0, Math.PI * 2)
      c.fill()
      c.beginPath()
      c.ellipse(w * 0.5, h * 0.3, w * 0.13, h * 0.16, 0, 0, Math.PI * 2)
      c.fill()
      c.beginPath()
      c.ellipse(w * 0.5, h * 0.2, w * 0.1, h * 0.1, 0, 0, Math.PI * 2)
      c.fill()
      c.beginPath()
      c.ellipse(w * 0.24, h * 0.7, w * 0.1, h * 0.27, 0.15, 0, Math.PI * 2)
      c.ellipse(w * 0.76, h * 0.7, w * 0.1, h * 0.27, -0.15, 0, Math.PI * 2)
      c.fill()
    },
  },
]

// Chapter 12, closing: the camera pulls back over the hills

const closing: PaintedLayerDef[] = [
  backdrop([[0, '#20303A'], [0.4, '#6E7E6A'], [0.5, '#B9B08A'], [0.58, '#3E6A45'], [1, '#163A22']]),
  ...[0.1, 0.18, 0.27, 0.37].map((top, i): PaintedLayerDef => ({
    pos: [0, -0.55 - i * 0.05],
    size: [3.6, 1.2],
    res: 400,
    weight: 0.95 + i * 0.08,
    edge: [0.12, 0.04],
    paint: ridge({ top, waves: [[2 + i, i * 1.3, 0.03], [7 + i * 2, i, 0.01]], colour: ['#4F7A55', '#3E6A45', '#2E5A38', '#20603D'][i] }),
  })),
  { pos: [0, -0.1], size: [3.8, 0.3], res: 120, weight: 1, edge: [0.1, 0], drift: [0.04, 0, 50], paint: mistBand(0.4) },
]

export const placeholderScenes: Partial<Record<ChapterId, PaintedLayerDef[]>> = {
  ch05: hills,
  ch06: culture,
  ch07: ingoro,
  ch08: hallway,
  ch09: lastFrame,
  ch10: modern,
  ch11: virunga,
  ch12: closing,
}
