/**
 * One flight. Where the camera is, and which way it looks, for every moment of the journey.
 * Heights run on a logarithmic scale, so falling from the Moon and landing on a hill are the same smooth move.
 */
import * as THREE from 'three'
import { EARTH_R } from './air'
import { exhibits, PORTAL, stopAt, stops, WALK } from './hall'
import { clamp, lerp, smooth, track } from './util'

/** Distance to the Sun in the space stage. */
export const spaceDistance = (() => {
  const f = track([[0, Math.log(1500)], [5, Math.log(900)], [8, Math.log(560)], [18, Math.log(170)], [22, Math.log(52)], [25, Math.log(33)], [35, Math.log(15.5)], [37.2, Math.log(0.6)], [39, Math.log(0.002)]])
  return (t: number) => Math.exp(f(t))
})()
/** 0 looks at the Sun, 1 looks at the heart of the galaxy. */
export const galaxyGaze = track([[14, 0], [22, 0.75], [25, 0.9], [31, 0.62], [36, 0]])
export const spaceRoll = track([[0, -0.5], [18, -0.12], [25, 0.1], [35, 0.42], [42, 0]])

/** Nyanza stage: height, east, south. */
const alt = track([
  [35, Math.log(6e11)], [36.6, Math.log(3e11)], [37.6, Math.log(1.72e11)], [38.2, Math.log(1.56e11)], [39.3, Math.log(6.2e8)], [41, Math.log(4.02e8)], [42.3, Math.log(5.5e7)], [44, Math.log(2.9e7)],
  [48, Math.log(2.05e7)], [53, Math.log(8.5e6)], [55, Math.log(1.7e6)], [57, Math.log(2.1e5)], [58.3, Math.log(3.2e4)], [59.3, Math.log(7600)], [60.3, Math.log(2600)],
  [64, Math.log(620)], [70, Math.log(240)], [74, Math.log(95)], [77, Math.log(5.2)], [79.4, Math.log(1.62)], [83, Math.log(1.38)], [86.5, Math.log(1.62)], [91, Math.log(1.8)], [98, Math.log(2.5)], [105, Math.log(2.1)], [109, Math.log(1.75)], [178, Math.log(1.75)],
])
const east = track([[35, -5.8e6], [43, -5.4e6], [48, -3.2e6], [53, -7e5], [55, -8e4], [57, -6000], [59.3, -3300], [60.3, -3000], [64, -2300], [70, -950], [74, -130], [77, 0], [83, 0.2], [86.5, 0], [91, 0], [178, 0]])
const south = track([[35, 1.6e6], [43, 1.5e6], [48, 1.1e6], [53, 5.5e5], [55, 2.6e5], [57, 1.0e5], [58.3, 3.0e4], [59.3, 1.25e4], [60.3, 7600], [64, 4300], [70, 2000], [74, 520], [77, 44], [79.4, 27.6], [83, 23.4], [86.5, 16.5], [91, 5], [95, -2.5], [98, -5.5], [105, -13], [109, -18], [111, -23.8], [113, -30], [116, -39.5]])
const gaze = {
  x: track([[57, 0], [64, 300], [70, 60], [74, 0], [77, 0], [79.4, -1.5], [83, -1.3], [86.5, 0], [178, 0]]),
  y: track([[57, 0], [60.3, -150], [64, 10], [70, 60], [74, 6], [77, 1.6], [79.4, 0.75], [83, 1.0], [86.5, 1.35], [91, 2.6], [95, 4.2], [98, 4.5], [105, 3.6], [109, 2.0], [113, 1.9], [116, 2.1]]),
  z: track([[57, 0], [60.3, -1200], [64, -900], [70, -320], [74, -40], [77, 5], [79.4, 20], [83, 16.5], [86.5, 0], [91, -22], [95, -32], [109, -34], [113, -50], [116, -60]]),
}

// Walking the hall: a stop before every single picture, face to face, then out through the last frame.
/** The angle of view for a screen of this shape, before speed widens it. */
export const baseFov = (aspect: number) => (aspect < 0.8 ? 74 : lerp(68, 58, clamp((aspect - 0.8) / 0.9)))
interface Stand { x: number; y: number; z: number; yaw: number; d: number }
/** Where to stand so that a picture and its plaque fill the view comfortably on this screen. */
function standBefore(i: number, aspect: number): Stand {
  const e = exhibits[i]
  if (e.kind === 'portal') return { x: 0, y: 1.98, z: PORTAL.z + 7.5, yaw: 0, d: 7.5 }
  const tan = Math.tan((baseFov(aspect) * Math.PI) / 360)
  const d = Math.max((e.h + 0.85) / (2 * tan * 0.76), e.w / (2 * tan * aspect * 0.86))
  // Not quite square on to the pictures on the walls, so there is less turning from side to side.
  const s = Math.sign(e.at.x)
  const yaw = s * (e.kind === 'wall' ? Math.abs(e.turn) - 0.2 : Math.abs(e.turn))
  const x = clamp(e.at.x - Math.sin(yaw) * d, -2.6, 2.6)
  return { x, y: e.at.y + e.hit.y, z: e.at.z + Math.cos(yaw) * d, yaw, d }
}
let stands: Stand[] = []
/** Set by the world when the screen changes shape. */
export function setScreen(aspect: number) { stands = exhibits.map((_, i) => standBefore(i, aspect)) }
setScreen(1.6)
/** The place before an exhibit, on this screen. */
export const standAt = (i: number) => stands[i]
/** The time of the walk that belongs to a place along the hall, for a visitor who walks freely. */
export function timeInHall(z: number): number {
  let za = ENTRY.z
  let ta = WALK[0] + 0.1
  if (z >= za) return ta
  for (let i = 0; i < stands.length; i++) {
    // The stands go a little back and forth, but the way through the hall only leads on.
    const zb = Math.min(za - 0.01, stands[i].z)
    const tb = (stops[i][0] + stops[i][1]) / 2
    if (z >= zb) return lerp(ta, tb, (za - z) / (za - zb))
    za = zb
    ta = tb
  }
  return ta
}
const ENTRY: Stand = { x: 0, y: 1.95, z: -39.5, yaw: 0, d: 0 }
const PUSH = 0.05
const outZ = track([[WALK[1], PORTAL.z + 7.5], [164, PORTAL.z + 6.4], [169, PORTAL.z + 3.6], [173.4, PORTAL.z + 0.5], [175, PORTAL.z - 2.2]])
const outY = track([[WALK[1], 1.98], [168, PORTAL.y], [178, PORTAL.y]])
const glide = (x: number) => x * x * x * (x * (x * 6 - 15) + 10)
function walk(t: number): Stand {
  if (t >= WALK[1]) return { x: 0, y: outY(t), z: outZ(t), yaw: 0, d: 0 }
  if (t <= WALK[0]) { const k = clamp((t - 116) / (WALK[0] - 116)); return { ...ENTRY, z: ENTRY.z - 0.35 * k } }
  const at = stopAt(t)
  // A slow step closer while standing there, except along the hundred days, where nothing moves.
  const near = (i: number, k: number): Stand => {
    const s = stands[i]
    const p = exhibits[i].quiet || exhibits[i].kind === 'portal' ? 0 : (k - 0.5) * PUSH * s.d
    return { ...s, x: s.x + Math.sin(s.yaw) * p, z: s.z - Math.cos(s.yaw) * p }
  }
  if (at >= 0) return near(at, (t - stops[at][0]) / (stops[at][1] - stops[at][0]))
  const next = stops.findIndex(([a]) => a > t)
  const from = next === 0 ? { ...ENTRY, z: ENTRY.z - 0.35 } : near(next - 1, 1)
  const to = near(next, 0)
  const a = next === 0 ? WALK[0] : stops[next - 1][1]
  const k = glide((t - a) / (stops[next][0] - a))
  return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k), z: lerp(from.z, to.z, k), yaw: lerp(from.yaw, to.yaw, k), d: 0 }
}
const doorY = track([[109, 1.75], [116, 1.95]])

export const KIGALI_SITE = { lat: -1.9546, lon: 30.0925 }
export const VIRUNGA_SITE = { lat: -1.475, lon: 29.505 }
export const NYANZA_SITE = { lat: -2.321, lon: 29.7153 }
/** Where the last frame opens over Kigali, and how much larger that world is. */
const OPEN = new THREE.Vector3(-560, 118, 95)
const GROW = 13
const TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2 - 0.12)
export const PORTAL_CROSS = 173.9
export const STAGE_SWAP = 199.3

/** Set once the two terrains are loaded: Virunga coordinates to Kigali coordinates. */
let shift = new THREE.Vector3(65300, 1400, 53300)
let vEast = (_t: number) => 0
let vUp = (_t: number) => 0
let vSouth = (_t: number) => 0
let kx = vEast
let ky = vEast
let kz = vEast
let KL = { x: vEast, y: vEast, z: vEast }
let VL = { x: vEast, y: vEast, z: vEast }

export function linkStages(kigaliInVirunga: THREE.Vector3, forest: (x: number, z: number) => number) {
  shift = kigaliInVirunga
  const S = shift
  // Before the crossing, Kigali is seen from inside the hall.
  const keys: Array<[number, THREE.Vector3]> = []
  for (let t = 156; t <= 174; t += 0.5) keys.push([t, hallToKigali(hallPoint(t))])
  const add = (t: number, x: number, y: number, z: number) => keys.push([t, new THREE.Vector3(x, y, z)])
  add(176, -430, 104, 116); add(178, -300, 92, 132); add(181, -120, 74, 158); add(184.5, 90, 72, 176); add(187.5, 560, 92, 120); add(190, 1010, 96, 10); add(193, 1235, 104, -10); add(195, 1330, 240, -260); add(197, 1000, 1150, -1700)
  // Then up and away to the north west.
  add(198.3, S.x * -0.16 - 200, 4600, S.z * -0.16 - 900)
  const over = (t: number, k: number, y: number) => add(t, lerp(0, -S.x, k), y - 0, lerp(0, -S.z, k))
  over(199.3, 0.42, 7400)
  over(200.6, 0.74, 5600)
  kx = track(keys.map(([t, p]) => [t, p.x])); ky = track(keys.map(([t, p]) => [t, p.y])); kz = track(keys.map(([t, p]) => [t, p.z]))
  KL = {
    x: track([[176, 160], [178, 0], [181, 20], [184.5, 420], [187.5, 1300], [190, 1500], [193, 1560], [195, 1100], [197, -6000], [198.3, -S.x]]),
    y: track([[176, 60], [178, 42], [184.5, 40], [187.5, 40], [193, 30], [195, 400], [197, 900], [198.3, 2600]]),
    z: track([[176, 40], [178, 0], [181, 0], [184.5, -20], [187.5, 0], [190, 0], [193, -20], [195, -900], [197, -6500], [198.3, -S.z]]),
  }
  const ground = (a: number, up: number) => forest(-VIEWX * a, -VIEWZ * a) + up
  const v: Array<[number, number, number, number]> = [
    [198.3, S.x * 0.84 - 200, 4600 + S.y, S.z * 0.84 - 900], [199.3, S.x * 0.58, 7400 + S.y, S.z * 0.58], [200.6, S.x * 0.26, 5600 + S.y, S.z * 0.26],
    [202, 8600, 1250, 7600], [204.6, 3300, 420, 2900], [206.4, 850, 170, 740],
    [208, -VIEWX * 70, ground(70, 15), -VIEWZ * 70], [209.2, -VIEWX * 20, ground(20, 2.6), -VIEWZ * 20], [211, -VIEWX * 5.2, ground(5.2, 1.3), -VIEWZ * 5.2], [212.6, -VIEWX * 4.0, ground(4.0, 1.2), -VIEWZ * 4.0],
    [214.6, -VIEWX * 11, ground(11, 5), -VIEWZ * 11], [216.4, -VIEWX * 120, 90, -VIEWZ * 120], [218.2, -VIEWX * 1300, 1100, -VIEWZ * 1300], [220, -VIEWX * 7600, 4600, -VIEWZ * 7600], [223, -VIEWX * 42000, 24000, -VIEWZ * 42000], [228, -VIEWX * 260000, 170000, -VIEWZ * 260000],
  ]
  // Heights and distances again run on a stretched scale.
  const wide = (i: number) => { const f = track(v.map((k) => [k[0], Math.asinh((k[i] as number) / 20)])); return (t: number) => 20 * Math.sinh(f(t)) }
  vEast = wide(1); vUp = wide(2); vSouth = wide(3)
  VL = {
    x: track([[198.3, 0], [204.4, -1600], [207.4, -300], [209.2, VIEWX * 4], [211, VIEWX], [214, VIEWX * 4], [217, VIEWX * 1200], [220, VIEWX * 4000], [223, 9000], [228, 420000]]),
    y: track([[198.3, 1000], [202, 780], [204.4, 620], [207.4, 90], [209.2, 1.1], [211, 0.95], [214, 1.5], [217, 60], [220, 700], [223, 6000], [228, 62000]]),
    z: track([[198.3, 0], [204.4, -1500], [207.4, -250], [209.2, VIEWZ * 4], [211, VIEWZ], [214, VIEWZ * 4], [217, VIEWZ * 1200], [220, VIEWZ * 4000], [223, -32000], [228, -140000]]),
  }
}
const VIEWX = -0.76
const VIEWZ = -0.65

export function hallPoint(t: number, out = new THREE.Vector3()) {
  const w = walk(t)
  return out.set(w.x, w.y, w.z)
}
export function hallToKigali(p: THREE.Vector3) {
  return p.clone().sub(new THREE.Vector3(PORTAL.x, PORTAL.y, PORTAL.z)).multiplyScalar(GROW).applyQuaternion(TURN).add(OPEN)
}

/** The middle of the visitor's stop before each exhibit. */
export const exhibitTime = stops.map(([a, b]) => (a + b) / 2)
/** How the page is laid out while a frame is open: how much of the picture is left for the frame, and where. */
export interface Room { fov: number; aspect: number; below: number; beside: number }
/** Straight in front of an exhibit, set so that it fills the free part of the screen. */
export function exhibitPose(i: number, room: Room, pos: THREE.Vector3, quat: THREE.Quaternion) {
  const e = exhibits[i]
  if (e.quiet && e.kind === 'window') {
    // Frame 6 is read from where the visitor already stands. Nothing moves.
    const at = nyanzaPose(exhibitTime[i], 0, () => 0)
    pos.copy(at.pos)
    quat.copy(at.quat)
    return
  }
  const tan = Math.tan((room.fov * Math.PI) / 360)
  const free = { w: 1 - room.beside, h: 1 - room.below }
  const d = Math.max(e.h / (2 * tan * free.h * 0.8), e.w / (2 * tan * room.aspect * free.w * 0.88))
  const n = pa.set(Math.sin(e.turn), 0, Math.cos(e.turn))
  const right = pb.set(Math.cos(e.turn), 0, -Math.sin(e.turn))
  pos.copy(e.at).addScaledVector(n, d).addScaledVector(right, room.beside * tan * room.aspect * d)
  // A little room is kept at the top for the buttons.
  pos.y = Math.max(0.35, pos.y - (room.below - (room.below ? 0.05 : 0)) * tan * d)
  quat.setFromAxisAngle(UP, e.turn)
}

const UP = new THREE.Vector3(0, 1, 0)
const m4 = new THREE.Matrix4()
const O = new THREE.Vector3()
function aim(dir: THREE.Vector3, up: THREE.Vector3, q: THREE.Quaternion) {
  m4.lookAt(O, dir, up)
  return q.setFromRotationMatrix(m4)
}

export type StageName = 'nyanza' | 'kigali' | 'virunga'
export interface Pose { stage: StageName; pos: THREE.Vector3; quat: THREE.Quaternion; alt: number }

const pa = new THREE.Vector3()
const pb = new THREE.Vector3()
const up = new THREE.Vector3()
/** The camera over Nyanza, from deep in the solar system to the hall. */
export function nyanzaPose(t: number, ground: number, height: (x: number, z: number) => number): Pose {
  const pos = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  if (t >= 116) {
    const w = walk(t)
    pos.set(w.x, w.y, w.z)
    pa.set(Math.sin(w.yaw), 0, -Math.cos(w.yaw))
    aim(pa, UP, quat)
    return { stage: 'nyanza', pos, quat, alt: pos.y }
  }
  let a = Math.exp(alt(t))
  const e = east(t)
  const s = south(t)
  const d = Math.hypot(e, s)
  const phi = d / EARTH_R
  const R = EARTH_R + ground
  if (t > 59 && t < 77) {
    // Never closer to the hills than a kite would fly.
    const floor = height(e, s) + lerp(130, 5, smooth(69, 76.5, t))
    const k = lerp(60, 1, smooth(69, 76, t))
    a = floor + k * Math.log(1 + Math.exp(clamp((a - floor) / k, -30, 30))) + Math.max(0, a - floor - 30 * k)
  }
  const nx = d > 0 ? e / d : 0
  const nz = d > 0 ? s / d : 0
  pos.set(nx * (R + a) * Math.sin(phi), a * Math.cos(phi) - 2 * R * Math.sin(phi / 2) ** 2, nz * (R + a) * Math.sin(phi))
  pa.set(-pos.x, -(pos.y + R), -pos.z).normalize()
  pb.set(gaze.x(t), gaze.y(t), gaze.z(t)).sub(pos).normalize()
  if (t < 57) pb.set(0, 0, 0).sub(pos).normalize()
  pa.lerp(pb, smooth(49, 55, t)).normalize()
  if (t > 113) {
    const yaw = 0
    pb.set(Math.sin(yaw), 0, -1)
    pa.lerp(pb, smooth(113, 116, t)).normalize()
    pos.y = doorY(t)
  }
  // Looking straight down, north is up. Looking ahead, the sky is up. The change between them is gradual.
  const flat = Math.hypot(pa.x, pa.z)
  up.set(pa.x, 0, pa.z - (1 - flat) ** 2 * 1.5).normalize().multiplyScalar(0.35)
  up.y += flat * 1.2
  aim(pa, up.normalize(), quat)
  return { stage: 'nyanza', pos, quat, alt: a }
}
export function kigaliPose(t: number, hallQuat?: THREE.Quaternion): Pose {
  const pos = new THREE.Vector3(kx(t), ky(t), kz(t))
  const quat = new THREE.Quaternion()
  pb.set(KL.x(t), KL.y(t), KL.z(t)).sub(pos).normalize()
  aim(pb, UP, quat)
  if (hallQuat) {
    const q = TURN.clone().multiply(hallQuat)
    quat.copy(q.slerp(quat, smooth(PORTAL_CROSS - 0.4, 178, t)))
  }
  return { stage: 'kigali', pos, quat, alt: Math.max(1, pos.y) }
}
export function virungaPose(t: number): Pose {
  const pos = new THREE.Vector3(vEast(t), vUp(t), vSouth(t))
  // Follow the curve of the Earth when far from the site.
  const d2 = pos.x * pos.x + pos.z * pos.z
  pos.y -= d2 / (2 * EARTH_R)
  const quat = new THREE.Quaternion()
  pb.set(VL.x(t), VL.y(t), VL.z(t)).sub(pos).normalize()
  aim(pb, UP, quat)
  return { stage: 'virunga', pos, quat, alt: Math.max(1, vUp(t)) }
}
/** Banking into turns. */
export const bank = track([[57, 0], [61, 0.12], [66, -0.1], [72, 0], [178, 0], [183, 0.1], [188, -0.08], [193, 0], [196, 0.34], [199, 0.06], [203, -0.1], [206, 0], [228, 0]])
/** Height of the sun, and its direction round the compass, for every moment. */
export const sunHeight = track([[36, 0.95], [45, 0.85], [53, 0.62], [58, 0.42], [70, 0.36], [100, 0.34], [156, 0.34]])
export const sunEast = track([[36, -0.75], [45, -0.45], [53, 0.55], [58, 0.9], [156, 0.9]])
