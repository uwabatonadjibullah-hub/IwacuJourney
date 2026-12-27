/**
 * The hall behind the ingoro. Seven great frames stand along the walk, with smaller pictures on the walls
 * between them. After the sixth comes the walk of one hundred days: dim, still, in the order of the days.
 * The last frame is a real opening in the wall: the city beyond it is really there, and the camera flies through.
 */
import * as THREE from 'three'
import { hallwayFrames } from '../config/journey'
import { wallFrames } from '../config/museum'
import atlas from '../config/museumAtlas.json'
import { inAir } from './air'
import { screenTexture, strawTexture, vertexPaint } from './props'
import { picture } from '../systems/preload'
import { clamp, instanced, lerp, loadColour, mat, merge, paint, smooth, track } from './util'

/** Distance between one great window and the next. The pictures on the walls hang in between. */
const SPACING = 13
const FIRST = -54
/** Distance between two ribs of the roof. The pictures on the walls hang between ribs. */
const RIB = SPACING / 6
/** The walk of one hundred days, between the sixth and the seventh frame, is as long as its pictures need. */
const DAYS = (wallFrames.filter((f) => f.after === 6).length + 2) * RIB
export const frameZ = (i: number) => FIRST - Math.min(i, 5) * SPACING - Math.max(0, i - 5) * DAYS
export const HALL = { start: -37.5, end: frameZ(6) - 14.5, half: 4.3, height: 5.1 }
export const PORTAL = { x: 0, y: 2.45, z: HALL.end, w: 4.6, h: 2.9 }
/** When the camera stands before each great frame, in timeline seconds. */
export const frameTime = [120.4, 125.4, 130.4, 135.4, 140.4, 145.6, 156]
/** The visitor stands still before frame 6. */
export const QUIET: [number, number] = [143.6, 147.8]
/** The walk along the frames begins after a first look down the hall, and ends before the last frame. */
export const WALK: [number, number] = [117.2, 161.2]
/** How long the picture rests at a great frame, to either side of its time. */
const REST = 0.45
const greatStop = (i: number): [number, number] => (i === 5 ? QUIET : [frameTime[i] - REST, frameTime[i] + REST])
/** Every picture on the walls has its own stop too. They share the time between two great frames evenly. */
function wallStops(after: number): Array<[number, number]> {
  const n = wallFrames.filter((f) => f.after === after).length
  const from = after === 0 ? WALK[0] : greatStop(after - 1)[1]
  const to = after === 7 ? WALK[1] : greatStop(after)[0]
  const rest = (to - from) / 2 / n
  const walk = (to - from) / 2 / (n + 1)
  return Array.from({ length: n }, (_, k) => { const a = from + walk + k * (rest + walk); return [a, a + rest] })
}
/** The last picture before frame 6 is left, and the first one after it is reached. */
const HUSH = wallStops(5).at(-1)![1]
const DAYS_FROM = wallStops(6)[0][0]
/** From the way to frame 6 until the walk of one hundred days is behind the visitor. No music, no movement but the walk. */
export const REMEMBER: [number, number] = [HUSH, wallStops(6).at(-1)![1]]
/** The light in the hall. It lowers and stays still for frame 6, and stays low along the hundred days. */
export const hallLight = track([[112, 0.7], [116, 1], [HUSH, 1], [QUIET[0], 0.13], [QUIET[1], 0.13], [DAYS_FROM, 0.3], [REMEMBER[1], 0.3], [frameTime[6] - REST, 1], [176, 1]])
/** The light on the quiet pictures: lower while frame 6 is read, clear along the hundred days. */
const quietLight = track([[112, 0.8], [HUSH, 0.8], [QUIET[0], 0.4], [QUIET[1], 0.4], [DAYS_FROM, 0.95], [REMEMBER[1], 0.95], [frameTime[6] - REST, 0.8], [176, 0.8]])

/** Something in the hall that can be opened and read: a picture on the wall or one of the great windows. */
export interface Exhibit {
  id: string
  kind: 'wall' | 'window' | 'portal'
  /** The middle of what should be seen, the way it faces, and its size. */
  at: THREE.Vector3
  turn: number
  w: number
  h: number
  /** What a click may land on: a little larger, with the plaque. */
  hit: { y: number; w: number; h: number }
  quiet: boolean
}
type Cell = { u: number; v: number; w: number; h: number; ratio: number }
const cells = atlas.cells as Record<string, Cell>
const LEAN = 0.45
/** How far beyond a great frame the first picture hangs: between ribs. */
const HANG = 3.5
/** Where the pictures hang in each stretch of wall: side (seen from the last window) and distance on from it. */
const hang = (n: number, last: number): Array<[number, number]> => {
  if (last < 0) return [5, 4, 3, 2].map((k) => [k % 2 ? 1 : -1, FIRST + SPACING - HANG - (4 - k) * RIB])
  const s = last % 2 ? 1 : -1
  return Array.from({ length: n }, (_, k) => [k % 2 ? s : -s, frameZ(last) - HANG - k * RIB])
}
const PICTURE_Y = 2.32
/** Width and height of a picture on the wall, from its shape. All are about the same area. */
const pictureSize = (ratio: number): [number, number] => {
  const h = Math.min(1.45, Math.sqrt(1.85 / ratio), 1.95 / ratio)
  return [h * ratio, h]
}
const walls: Exhibit[] = []
for (let g = 0; g <= 7; g++) {
  const list = wallFrames.filter((f) => f.after === g)
  hang(list.length, g - 1).slice(0, list.length).forEach(([s, z], k) => {
    const f = list[k]
    const [w, h] = pictureSize(cells[f.id]?.ratio ?? 1.4)
    walls.push({ id: f.id, kind: 'wall', at: new THREE.Vector3(s * (HALL.half - 0.5), PICTURE_Y, z), turn: -s * (Math.PI / 2 - LEAN), w: w + 0.3, h: h + 0.3, hit: { y: -0.3, w: Math.max(w, 1.3) + 0.4, h: h + 1.1 }, quiet: !!f.quiet })
  })
}
const greatCells = atlas.great as Record<string, Cell>
/** Width and height of a great picture. */
const greatSize = (id: string): [number, number] => {
  const q = greatCells[id]?.ratio ?? 1.46
  const h = Math.min(2.05, 2.75 / q)
  return [h * q, h]
}
const windows: Exhibit[] = hallwayFrames.map((f, i) => {
  if (f.portal) return { id: f.id, kind: 'portal', at: new THREE.Vector3(PORTAL.x, PORTAL.y, PORTAL.z), turn: 0, w: PORTAL.w + 1, h: PORTAL.h + 1, hit: { y: 0, w: PORTAL.w + 1.3, h: PORTAL.h + 1.3 }, quiet: false }
  const s = i % 2 ? 1 : -1
  if (f.quiet) return { id: f.id, kind: 'window', at: new THREE.Vector3(s * 2.4, 2.12, frameZ(i)), turn: -s * 0.72, w: 3.25, h: 2.4, hit: { y: -0.15, w: 3.4, h: 2.9 }, quiet: true }
  const [w, h] = greatSize(f.id)
  return { id: f.id, kind: 'window', at: new THREE.Vector3(s * 2.4, 2.2, frameZ(i)), turn: -s * 0.72, w: w + 0.55, h: h + 0.55, hit: { y: -0.3, w: w + 0.7, h: h + 1.3 }, quiet: false }
})
/** Everything that opens, in the order the visitor meets it. */
export const exhibits: Exhibit[] = [...walls, ...windows].sort((a, b) => b.at.z - a.at.z)
/** Where in the timeline the visitor stands before each exhibit: from, to. In the same order as the exhibits. */
export const stops: Array<[number, number]> = exhibits.map((e) => {
  const g = windows.indexOf(e)
  if (e.kind === 'portal') return [WALK[1], 163]
  if (g >= 0) return greatStop(g)
  const f = wallFrames.find((q) => q.id === e.id)!
  return wallStops(f.after)[wallFrames.filter((q) => q.after === f.after).indexOf(f)]
})
/** The stop the visitor stands at, or minus one on the way between two. */
export const stopAt = (t: number) => stops.findIndex(([a, b]) => t >= a && t <= b)
/** The stop closest to time t. */
export function nearestStop(t: number): number {
  let best = 0
  let d = Infinity
  stops.forEach(([a, b], i) => { const q = Math.max(a - t, t - b, 0); if (q < d) { d = q; best = i } })
  return best
}

const std = (o: THREE.MeshStandardMaterialParameters) => inAir(new THREE.MeshStandardMaterial(o))
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c)

const fontsReady = () => Promise.all([document.fonts.load('600 40px Montserrat'), document.fonts.load('400 40px Montserrat')])
/** A title and a date in a box, with the small mark that says there is more to read. */
function lettering(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string, date: string | undefined, o: { size: number; quiet?: boolean; bg: string }) {
  g.fillStyle = o.bg
  g.fillRect(x, y, w, h)
  g.fillStyle = '#F4EFE6'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  let size = o.size
  let lines: string[] = []
  const room = w * 0.8
  for (;;) {
    g.font = `600 ${size}px Montserrat, sans-serif`
    lines = ['']
    for (const word of title.split(' ')) {
      const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word
      if (g.measureText(next).width > room && lines[lines.length - 1]) lines.push(word)
      else lines[lines.length - 1] = next
    }
    if (lines.length <= 2 || size < o.size * 0.5) break
    size -= 2
  }
  const extra = date ? 1 : 0
  const lh = size * 1.25
  const y0 = y + h / 2 - ((lines.length - 1 + extra * 0.8) * lh) / 2
  lines.forEach((l, i) => g.fillText(l, x + w / 2, y0 + i * lh))
  if (extra) {
    g.font = `400 ${Math.round(size * 0.72)}px Montserrat, sans-serif`
    g.fillStyle = 'rgba(244,239,230,0.7)'
    g.fillText(date!, x + w / 2, y0 + lines.length * lh * 0.97)
  }
  // The mark: an arrow pointing down, where the words will open.
  const r = w * 0.022
  const cx = x + w * 0.945
  const cy = y + h / 2
  g.strokeStyle = o.quiet ? 'rgba(244,239,230,0.55)' : '#FAD201'
  g.lineWidth = r * 0.34
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(cx - r, cy - r * 0.5)
  g.lineTo(cx, cy + r * 0.5)
  g.lineTo(cx + r, cy - r * 0.5)
  g.stroke()
}
function lettered(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  draw(g)
  void fontsReady().then(() => { draw(g); t.needsUpdate = true })
  return t
}
/** Pictures lit from above, a little brighter when the pointer rests on them. */
const pictureGlass = (file: string) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { map: { value: loadColour(file) }, uK: { value: 1 }, uQuiet: { value: 1 }, uHot: { value: -1 }, uWarm: { value: 0 } },
  vertexShader: 'attribute float aId, aQuiet; varying vec2 vUv; varying float vId, vQuiet; void main(){ vUv = uv; vId = aId; vQuiet = aQuiet; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D map; uniform float uK, uQuiet, uHot, uWarm; varying vec2 vUv; varying float vId, vQuiet; void main(){ vec3 c = texture2D(map, vUv).rgb; float on = abs(vId - uHot) < 0.5 ? uWarm : 0.0; gl_FragColor = vec4(c * mix(uK, uQuiet, step(0.5, vQuiet)) * (0.92 + 0.5 * on) + vec3(0.03, 0.02, 0.0) * on * uK, 1.0); }',
})
/** The words on the stone. The mark sits below them. */
const plaque = (title: string) => lettered(1024, 700, (g) => {
  lettering(g, 0, 0, 1024, 700, title, undefined, { size: 74, bg: '#0b0a0a', quiet: true })
  g.fillStyle = '#0b0a0a'
  g.fillRect(900, 280, 124, 140)
  g.beginPath()
  g.moveTo(490, 560)
  g.lineTo(512, 582)
  g.lineTo(534, 560)
  g.stroke()
})

/** The evening outside the door, too bright to make out from in here: sky, a far hill, the earth of the yard. Below it, its reflection. */
function daylight() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const g = c.getContext('2d')!
  const up = g.createLinearGradient(0, 0, 0, 256)
  const at: Array<[number, string]> = [[0, '#c98a4a'], [0.5, '#f1c886'], [0.66, '#f6dba6'], [0.7, '#a9764a'], [0.76, '#86512f'], [1, '#4a2a18']]
  for (const [k, colour] of at) { up.addColorStop(k / 2, colour); up.addColorStop(1 - k / 2, colour) }
  g.fillStyle = up
  g.fillRect(0, 0, 128, 256)
  const across = g.createLinearGradient(0, 0, 128, 0)
  for (const [k, a] of [[0, 0.75], [0.3, 0], [0.7, 0], [1, 0.75]]) across.addColorStop(k, `rgba(30,14,6,${a})`)
  g.fillStyle = across
  g.fillRect(0, 0, 128, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** A flat piece showing one part of a sheet of pictures. */
const quad = (w: number, h: number, u0: number, v0: number, u1: number, v1: number) => {
  const q = new THREE.PlaneGeometry(w, h)
  const uv = q.attributes.uv
  for (let k = 0; k < 4; k++) uv.setXY(k, lerp(u0, u1, uv.getX(k)), lerp(v0, v1, uv.getY(k)))
  return q
}

export class Hall {
  group = new THREE.Group()
  private lights: THREE.PointLight[] = []
  private hemi = new THREE.HemisphereLight('#ffe2b8', '#3a1d10', 1)
  private lamps: THREE.MeshBasicMaterial
  private glow: THREE.PointLight
  private sheet = new THREE.MeshBasicMaterial({ transparent: true })
  private sheetBelow = new THREE.MeshBasicMaterial()
  private door = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 7.6), new THREE.MeshBasicMaterial({ map: daylight() }))
  private mirror: THREE.Object3D
  private pictures!: THREE.ShaderMaterial
  private halo!: THREE.MeshBasicMaterial
  opened!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  /** Which exhibit the pointer is on, by its place in `exhibits`. */
  hot = -1
  private warmth = 0

  constructor() {
    const { start, end, half, height } = HALL
    const L = start - end
    const mid = (start + end) / 2
    const solid = new THREE.Group()
    // Earthen walls, and a lower band of imigongo in raised relief.
    const plaster = std({ color: '#9a5a38', roughness: 0.95 })
    const inner = plaster.onBeforeCompile
    plaster.onBeforeCompile = (s, r) => {
      inner.call(plaster, s, r)
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec2 wp = vec2(vAirP.z, vAirP.y); float wa = texture2D(uNoise, wp * 0.23).r, wb = texture2D(uNoise, wp * 1.9).g; diffuseColor.rgb *= 0.62 + 0.5 * wa + 0.22 * wb; diffuseColor.rgb *= smoothstep(-0.6, 1.7, vAirP.y) * (1.0 - 0.45 * smoothstep(3.2, 5.0, vAirP.y));`)
    }
    plaster.customProgramCacheKey = () => 'plaster'
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(L, height, 1, 1), plaster)
      w.position.set(s * half, height / 2, mid)
      w.rotation.y = (-s * Math.PI) / 2
      solid.add(w)
    }
    const ridge = paint(new THREE.CylinderGeometry(0.052, 0.052, 1, 5, 1).rotateX(Math.PI / 2), '#ffffff')
    const mats: THREE.Matrix4[] = []
    const cols: THREE.Color[] = []
    const pal = ['#17100c', '#efe4cc', '#a5301d', '#efe4cc', '#17100c'].map((c) => new THREE.Color(c))
    const step = 1.3
    for (const s of [-1, 1])
      for (let z = start; z > end + 0.4; z -= step)
        for (let k = 0; k < 5; k++)
          for (const q of [0, 1]) {
            const y = 0.42 + k * 0.105
            const len = Math.hypot(step / 2, 0.55)
            mats.push(mat(s * (half - 0.03), y + 0.275, z - step * (0.25 + q * 0.5), 0, [1, 1, len], (q ? 1 : -1) * Math.atan2(0.55, step / 2)))
            cols.push(pal[k])
          }
    for (const s of [-1, 1]) for (const y of [0.32, 1.3]) { mats.push(mat(s * (half - 0.03), y, mid, 0, [1.5, 1.5, L])); cols.push(pal[0]) }
    solid.add(instanced(ridge, vertexPaint({ rough: 0.6 }), mats, cols))
    // Ribs of bent wood, like the frame of a great woven house.
    const curve = new THREE.CatmullRomCurve3([[-half, 0], [-half * 0.985, 2.6], [-half * 0.8, 4.3], [-half * 0.42, 5.35], [0, 5.7], [half * 0.42, 5.35], [half * 0.8, 4.3], [half * 0.985, 2.6], [half, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)))
    const rib = paint(new THREE.TubeGeometry(curve, 60, 0.1, 8), '#5a3518')
    const ribs: THREE.Matrix4[] = []
    // None right behind a great window, where it would cut through the scene.
    const clear = (z: number) => hallwayFrames.every((f, i) => f.portal || Math.abs(z - frameZ(i)) > 1)
    for (let z = FIRST - HANG + RIB * 8.5; z > end; z -= RIB) if (clear(z)) ribs.push(mat(0, 0, z))
    solid.add(instanced(rib, vertexPaint({ rough: 0.55 }), ribs))
    // Ceiling of straw between the ribs.
    const roofPts = curve.getPoints(40).filter((p) => p.y > 2.6)
    const rp: number[] = []
    const ruv: number[] = []
    const rn: number[] = []
    for (let i = 0; i < roofPts.length - 1; i++) {
      const a = roofPts[i]
      const b = roofPts[i + 1]
      for (const [p, z] of [[a, start], [b, start], [b, end], [a, start], [b, end], [a, end]] as Array<[THREE.Vector3, number]>) {
        rp.push(p.x * 1.02, p.y + 0.08, z)
        ruv.push(z / 3, (i + (p === b ? 1 : 0)) / 8)
        rn.push(-p.x / 4, -1, 0)
      }
    }
    const rg = new THREE.BufferGeometry()
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3))
    rg.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2))
    rg.setAttribute('normal', new THREE.Float32BufferAttribute(rn, 3))
    solid.add(new THREE.Mesh(rg, std({ map: strawTexture([1, 1], [150, 106, 58]), side: THREE.DoubleSide, roughness: 1 })))
    // The first wall, with the opening we came through.
    const wall = (z: number, hw: number, y0: number, y1: number) => {
      const s = new THREE.Shape([new THREE.Vector2(-5, -0.2), new THREE.Vector2(5, -0.2), new THREE.Vector2(5, 6.2), new THREE.Vector2(-5, 6.2)])
      s.holes.push(new THREE.Path([new THREE.Vector2(-hw, y0), new THREE.Vector2(-hw, y1), new THREE.Vector2(hw, y1), new THREE.Vector2(hw, y0)]))
      return new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false }).translate(0, 0, z)
    }
    const ends = new THREE.Mesh(wall(end - 0.5, PORTAL.w / 2, PORTAL.y - PORTAL.h / 2, PORTAL.y + PORTAL.h / 2), plaster)
    const screen = screenTexture([0.42, 0.42])
    solid.add(ends, new THREE.Mesh(wall(start, 1.75, -0.1, 3.7), std({ map: screen, roughness: 0.9 })))
    // The great last frame: stepped, carved, gold leaf catching the light of the city.
    const steps: THREE.BufferGeometry[] = []
    for (let i = 0; i < 4; i++) {
      const w = PORTAL.w + 0.14 + i * 0.3
      const h = PORTAL.h + 0.14 + i * 0.3
      const c = ['#d8a648', '#1c120b', '#a5301d', '#d8a648'][i]
      const d = 0.62 - i * 0.12
      const z = end + d / 2 - 0.1
      steps.push(box(w + 0.16, 0.16, d, 0, PORTAL.y + h / 2, z, c), box(w + 0.16, 0.16, d, 0, PORTAL.y - h / 2, z, c), box(0.16, h, d, -w / 2, PORTAL.y, z, c), box(0.16, h, d, w / 2, PORTAL.y, z, c))
    }
    solid.add(new THREE.Mesh(merge(steps), vertexPaint({ rough: 0.35, metal: 0.35 })))

    // The gallery first: it makes the glow that the great frames share.
    solid.add(this.gallery(), this.great(), this.stone(), this.days())
    this.group.add(solid)

    // Lamps in the ribs.
    this.lamps = new THREE.MeshBasicMaterial({ color: '#ffffff' })
    const lampM: THREE.Matrix4[] = []
    for (let z = FIRST - HANG + RIB * 8; z > end; z -= RIB) for (const s of [-1, 1]) lampM.push(mat(s * 2.5, 4.55, z))
    solid.add(instanced(new THREE.SphereGeometry(0.055, 10, 8), this.lamps, lampM))

    // A polished floor: the hall is mirrored beneath it.
    const mirror = (this.mirror = solid.clone())
    mirror.scale.y = -1
    this.group.add(mirror)
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(PORTAL.w, PORTAL.h), this.sheetBelow)
    // Light waits at the far end of the hall, and clears to show the city as we come near.
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(PORTAL.w, PORTAL.h), this.sheet)
    veil.position.set(PORTAL.x, PORTAL.y, end - 0.3)
    this.group.add(veil)
    sheet.position.set(PORTAL.x, -PORTAL.y, end - 0.3)
    this.group.add(sheet)
    // Daylight in the doorway, for those who turn round. It reaches as far below the floor, as its reflection.
    this.door.rotation.y = Math.PI
    this.door.position.set(0, 0, start + 0.3)
    this.group.add(this.door)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(half * 2.2, L + 1).rotateX(-Math.PI / 2), std({ color: '#2a1812', roughness: 0.5, transparent: true, opacity: 0.86 }))
    floor.position.set(0, 0.0, mid)
    floor.renderOrder = 3
    this.group.add(floor)
    const under = new THREE.Mesh(new THREE.PlaneGeometry(half * 4, L + 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0a0503' }))
    under.position.set(0, -6.3, mid)
    this.group.add(under)

    for (let i = 0; i < 3; i++) { const p = new THREE.PointLight('#ffd9a0', 0, 13, 1.7); this.lights.push(p); this.group.add(p) }
    this.glow = new THREE.PointLight('#ffb066', 0, 26, 1.4)
    this.glow.position.set(0, PORTAL.y, end + 1.2)
    this.group.add(this.glow, this.hemi)
  }

  /** The pictures along the walls. However many there are, they are drawn in four strokes. */
  private gallery() {
    const g = new THREE.Group()
    const wood: THREE.BufferGeometry[] = []
    const glass: THREE.BufferGeometry[] = []
    const signs: THREE.BufferGeometry[] = []
    const glows: THREE.BufferGeometry[] = []
    const rows = Math.ceil(walls.length / 2)
    walls.forEach((e, n) => {
      const place = new THREE.Matrix4().makeRotationY(e.turn).setPosition(e.at)
      const w = e.w - 0.3
      const h = e.h - 0.3
      const trim = e.quiet ? '#3a3733' : '#c79a4e'
      const dark = e.quiet ? '#1a1917' : n % 3 === 1 ? '#7d2b1c' : '#24160d'
      const parts: THREE.BufferGeometry[] = []
      for (const [grow, d, c] of [[0.045, 0.1, trim], [0.15, 0.06, dark], [0.24, 0.035, trim]] as Array<[number, number, string]>) {
        const t = grow > 0.1 && grow < 0.2 ? 0.1 : 0.045
        const W = w + grow
        const H = h + grow
        parts.push(box(W + t, t, d, 0, H / 2, d / 2, c), box(W + t, t, d, 0, -H / 2, d / 2, c), box(t, H, d, -W / 2, 0, d / 2, c), box(t, H, d, W / 2, 0, d / 2, c))
      }
      // The case behind, let into the wall, and the board for the title.
      parts.push(box(w + 0.2, h + 0.2, 1.2, 0, 0, -0.62, '#6e4027'), box(1.42, 0.42, 0.9, 0, -h / 2 - 0.47, -0.44, '#24160d'))
      if (!e.quiet) parts.push(box(0.05, 0.05, 0.3, 0, h / 2 + 0.26, 0.13, '#c79a4e'), box(Math.min(0.9, w * 0.6), 0.055, 0.075, 0, h / 2 + 0.25, 0.3, '#c79a4e'))
      wood.push(merge(parts).applyMatrix4(place))
      const c = cells[e.id]
      const p = quad(w, h, c.u, c.v, c.u + c.w, c.v + c.h).translate(0, 0, 0.012).applyMatrix4(place)
      p.setAttribute('aId', new THREE.Float32BufferAttribute(new Array(4).fill(exhibits.indexOf(e)), 1))
      p.setAttribute('aQuiet', new THREE.Float32BufferAttribute(new Array(4).fill(e.quiet ? 1 : 0), 1))
      glass.push(p)
      const col = n % 2
      const row = Math.floor(n / 2)
      signs.push(quad(1.36, 0.36, col / 2, 1 - (row + 1) / rows, (col + 1) / 2, 1 - row / rows).translate(0, -h / 2 - 0.47, 0.014).applyMatrix4(place))
      if (!e.quiet) glows.push(new THREE.PlaneGeometry(w * 2.3, h * 2.4).translate(0, 0.1, -0.02).applyMatrix4(place))
    })
    this.pictures = pictureGlass('/museum/wall.webp')
    const sign = lettered(1024, rows * 136, (c) => walls.forEach((e, n) => {
      const f = wallFrames.find((q) => q.id === e.id)!
      lettering(c, (n % 2) * 512, Math.floor(n / 2) * 136, 512, 136, f.title, f.date, { size: 34, bg: '#1a120c', quiet: e.quiet })
    }))
    const signMat = std({ map: sign, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.9, emissiveMap: sign })
    this.signs = signMat
    const spot = document.createElement('canvas')
    spot.width = spot.height = 128
    const sg = spot.getContext('2d')!
    const gr = sg.createRadialGradient(64, 64, 6, 64, 64, 64)
    gr.addColorStop(0, 'rgba(255,190,110,0.75)')
    gr.addColorStop(0.5, 'rgba(255,170,90,0.2)')
    gr.addColorStop(1, 'rgba(255,160,80,0)')
    sg.fillStyle = gr
    sg.fillRect(0, 0, 128, 128)
    this.halo = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(spot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const glow = new THREE.Mesh(merge(glows), this.halo)
    glow.renderOrder = 1
    g.add(new THREE.Mesh(merge(wood), vertexPaint({ rough: 0.42, metal: 0.2 })), new THREE.Mesh(merge(glass), this.pictures), new THREE.Mesh(merge(signs), signMat), glow)
    // The full picture, laid over the small one while a frame is open.
    this.opened = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, map: new THREE.DataTexture(new Uint8Array(4), 1, 1) }))
    this.opened.visible = false
    this.group.add(this.opened)
    return g
  }
  private signs!: THREE.MeshStandardMaterial

  private sharp = new Map<string, THREE.Texture>()
  private want = ''
  /** Brings the full picture of an open frame, and lets go of old ones. */
  show(id: string | null) {
    this.want = id ?? ''
    const e = exhibits.find((q) => q.id === id && (q.kind === 'wall' || !!greatCells[q.id]))
    if (!e) return
    const lay = (t: THREE.Texture) => {
      if (this.want !== e.id) return
      this.opened.material.map = t
      this.opened.material.needsUpdate = true
      this.opened.material.opacity = 0
      const rim = e.kind === 'wall' ? 0.3 : 0.55
      this.opened.scale.set(e.w - rim, e.h - rim, 1)
      this.opened.rotation.y = e.turn
      this.opened.position.copy(e.at).add(new THREE.Vector3(Math.sin(e.turn), 0, Math.cos(e.turn)).multiplyScalar(0.016))
      this.opened.visible = true
    }
    const have = this.sharp.get(e.id)
    if (have) { lay(have); return }
    void picture(`/museum/${e.id}.webp`).then((im) => {
      const t = new THREE.Texture(im)
      t.needsUpdate = true
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      this.sharp.set(e.id, t)
      if (this.sharp.size > 4) { const [old, tex] = this.sharp.entries().next().value!; if (old !== this.want) { tex.dispose(); this.sharp.delete(old) } }
      lay(t)
    })
  }

  /** The great frames: the same carved wood and gilt as the pictures on the walls, three steps deep, standing free. */
  private great() {
    const g = new THREE.Group()
    const wood: THREE.BufferGeometry[] = []
    const glass: THREE.BufferGeometry[] = []
    const signs: THREE.BufferGeometry[] = []
    const glows: THREE.BufferGeometry[] = []
    const list = windows.filter((e) => e.kind === 'window' && !e.quiet)
    list.forEach((e, n) => {
      const place = new THREE.Matrix4().makeRotationY(e.turn).setPosition(e.at)
      const [w, h] = greatSize(e.id)
      const parts: THREE.BufferGeometry[] = []
      const dark = n % 2 ? '#7d2b1c' : '#24160d'
      // From the picture outward: a thin gilt lip, a deep slope of dark wood, a carved gilt border, a last dark edge.
      for (const [grow, t, d, c] of [[0.04, 0.05, 0.1, '#e0b45c'], [0.17, 0.09, 0.17, dark], [0.31, 0.06, 0.24, '#c79a4e'], [0.42, 0.055, 0.15, dark], [0.51, 0.04, 0.1, '#c79a4e']] as Array<[number, number, number, string]>) {
        const W = w + grow
        const H = h + grow
        parts.push(box(W + t, t, d, 0, H / 2, d / 2, c), box(W + t, t, d, 0, -H / 2, d / 2, c), box(t, H, d, -W / 2, 0, d / 2, c), box(t, H, d, W / 2, 0, d / 2, c))
      }
      // Small carved triangles run round the gilt border, like the patterns of imigongo.
      const tooth = (x: number, y: number, a: number, k: number) => parts.push(paint(new THREE.ConeGeometry(0.036, 0.06, 4).rotateX(Math.PI / 2).scale(1, 1, 0.6).rotateZ(a + Math.PI / 4).translate(x, y, 0.252), k % 2 ? '#24160d' : '#efe0ba'))
      const across = Math.round((w + 0.31) / 0.12)
      const upright = Math.round((h + 0.31) / 0.12)
      for (let k = 0; k <= across; k++) for (const q of [-1, 1]) tooth(((k / across) - 0.5) * (w + 0.31), (q * (h + 0.31)) / 2, 0, k)
      for (let k = 1; k < upright; k++) for (const q of [-1, 1]) tooth((q * (w + 0.31)) / 2, ((k / upright) - 0.5) * (h + 0.31), 0, k)
      // The case behind, the board for the title, two feet, and a lamp above.
      const foot = e.at.y - h / 2 - 0.2
      parts.push(
        box(w + 0.5, h + 0.5, 0.26, 0, 0, -0.14, '#8a5230'), box(2.12, 0.5, 0.16, 0, -h / 2 - 0.58, 0.0, '#24160d'), box(2.2, 0.035, 0.19, 0, -h / 2 - 0.31, 0.01, '#c79a4e'),
        box(0.12, foot, 0.16, -w * 0.36, -h / 2 - 0.2 - foot / 2, -0.14, '#24160d'), box(0.12, foot, 0.16, w * 0.36, -h / 2 - 0.2 - foot / 2, -0.14, '#24160d'),
        box(0.05, 0.05, 0.34, 0, h / 2 + 0.42, 0.15, '#c79a4e'), box(w * 0.55, 0.07, 0.09, 0, h / 2 + 0.41, 0.34, '#c79a4e'),
      )
      wood.push(merge(parts).applyMatrix4(place))
      const c = greatCells[e.id]
      const p = quad(w, h, c.u, c.v, c.u + c.w, c.v + c.h).translate(0, 0, 0.012).applyMatrix4(place)
      p.setAttribute('aId', new THREE.Float32BufferAttribute(new Array(4).fill(exhibits.indexOf(e)), 1))
      p.setAttribute('aQuiet', new THREE.Float32BufferAttribute(new Array(4).fill(0), 1))
      glass.push(p)
      signs.push(quad(2.0, 0.39, 0, 1 - (n + 1) / list.length, 1, 1 - n / list.length).translate(0, -h / 2 - 0.58, 0.086).applyMatrix4(place))
      glows.push(new THREE.PlaneGeometry(w * 1.9, h * 2).translate(0, 0.1, -0.28).applyMatrix4(place))
    })
    this.greatPictures = pictureGlass('/museum/great.webp')
    const sign = lettered(1024, list.length * 200, (c) => list.forEach((e, n) => {
      const f = hallwayFrames.find((q) => q.id === e.id)!
      lettering(c, 0, n * 200, 1024, 200, f.title, f.date, { size: 54, bg: '#1a120c' })
    }))
    this.greatSigns = std({ map: sign, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.9, emissiveMap: sign })
    const glow = new THREE.Mesh(merge(glows), this.halo)
    glow.renderOrder = 1
    g.add(new THREE.Mesh(merge(wood), vertexPaint({ rough: 0.42, metal: 0.2 })), new THREE.Mesh(merge(glass), this.greatPictures), new THREE.Mesh(merge(signs), this.greatSigns), glow)
    return g
  }
  private greatPictures!: THREE.ShaderMaterial
  private greatSigns!: THREE.MeshStandardMaterial

  /** Frame 6. Dark stone and words. Nothing moves. */
  private stone() {
    const i = hallwayFrames.findIndex((f) => f.quiet)
    const e = windows[i]
    const g = new THREE.Group()
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.75, 0.5).translate(0, -0.15, -0.26), std({ color: '#141210', roughness: 0.8 }))
    const text = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7 * (700 / 1024)).translate(0, 0, 0.004), new THREE.MeshBasicMaterial({ map: plaque(hallwayFrames[i].title), color: new THREE.Color(0.42, 0.42, 0.42) }))
    g.position.copy(e.at)
    g.rotation.y = e.turn
    g.add(slab, text)
    return g
  }

  /** One hundred small lights along the foot of the walls, one for each day. They do not move or flicker. */
  private days() {
    const from = frameZ(5) - 1.6
    const to = frameZ(6) + 1.6
    const at: THREE.Matrix4[] = []
    for (let k = 0; k < 100; k++) at.push(mat((k % 2 ? 1 : -1) * (HALL.half - 0.11), 1.47, lerp(from, to, k / 99)))
    this.dayLights = new THREE.MeshBasicMaterial({ color: '#ffffff' })
    const cups = instanced(paint(new THREE.CylinderGeometry(0.05, 0.036, 0.07, 10).translate(0, -0.055, 0), '#2a2622'), vertexPaint({ rough: 0.7 }), at)
    const ledge = new THREE.Mesh(merge([-1, 1].map((s) => box(0.2, 0.04, from - to + 0.8, s * (HALL.half - 0.1), 1.36, (from + to) / 2, '#1a1613'))), vertexPaint({ rough: 0.8 }))
    const g = new THREE.Group()
    g.add(instanced(new THREE.SphereGeometry(0.03, 10, 8).scale(1, 1.5, 1), this.dayLights, at), cups, ledge)
    return g
  }
  private dayLights!: THREE.MeshBasicMaterial

  update(t: number) {
    const k = hallLight(t)
    this.hemi.intensity = 0.85 * k
    this.warmth += ((this.hot >= 0 ? 1 : 0) - this.warmth) * 0.16
    for (const { uniforms: u } of [this.pictures, this.greatPictures]) {
      if (this.hot >= 0) u.uHot.value = this.hot
      u.uWarm.value = this.warmth
      u.uK.value = 0.12 + 0.88 * k
      u.uQuiet.value = quietLight(t)
    }
    this.halo.opacity = 0.55 * k
    this.signs.emissiveIntensity = this.greatSigns.emissiveIntensity = 0.2 + 0.7 * Math.max(k, t > QUIET[1] ? quietLight(t) * 0.8 : 0)
    const day = smooth(QUIET[1], DAYS_FROM, t)
    this.dayLights.color.setRGB(0.25 + 1.5 * day, 0.16 + 1.05 * day, 0.08 + 0.55 * day)
    if (this.opened.visible) {
      this.opened.material.color.setScalar(0.92 * (exhibits.find((e) => e.id === this.want)?.quiet ? quietLight(t) : 0.12 + 0.88 * k))
      const o = this.opened.material.opacity + (this.want ? 0.06 : -0.06)
      this.opened.material.opacity = clamp(o)
      if (o <= 0) this.opened.visible = false
    }
    this.lamps.color.setRGB(5 * k, 3.1 * k, 1.3 * k)
    this.sheet.color.setRGB(1.9 * k, 1.15 * k, 0.55 * k)
    this.sheetBelow.color.copy(this.sheet.color)
    this.sheet.opacity = 1 - smooth(155.5, 160.5, t)
    this.sheet.visible = this.sheet.opacity > 0.004
    this.door.visible = t > 117
    this.door.material.color.setScalar(0.95 * k)
    this.mirror.visible = t > 112.2
    // Three lamps take turns, each moving on only while it is dark.
    this.lights.forEach((l, j) => {
      let best = j
      for (let i = j; i < 7; i += 3) if (Math.abs(frameTime[i] - t) < Math.abs(frameTime[best] - t)) best = i
      const s = best % 2 ? 1 : -1
      l.position.set(s * 1.15, 3.5, frameZ(best) + 1.75)
      const a = 1 - smooth(5.5, 8.2, Math.abs(frameTime[best] - t))
      l.intensity = a * 30 * (best === 5 ? 0.16 : lerp(0.25, 1, k))
    })
    this.glow.intensity = lerp(60, 9, smooth(158, 168, t)) * smooth(140, 158, t) * k
  }
}
