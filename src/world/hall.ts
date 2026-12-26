/**
 * The hall behind the ingoro. Every frame is a deep window holding a small sculpted scene, and the last
 * one is a real opening in the wall: the city beyond it is really there, and the camera flies through.
 */
import * as THREE from 'three'
import { hallwayFrames } from '../config/journey'
import { wallFrames } from '../config/museum'
import atlas from '../config/museumAtlas.json'
import { inAir } from './air'
import { headSkin } from './dancers'
import { basketTexture, drumGeometry, type Parts, screenTexture, strawTexture, vertexPaint } from './props'
import { clamp, fbm2, instanced, lerp, loadColour, mat, merge, paint, type Raster, smooth, track } from './util'

/** Distance between one great window and the next. The pictures on the walls hang in between. */
const SPACING = 13
const FIRST = -54
export const HALL = { start: -37.5, end: FIRST - 6 * SPACING - 14.5, half: 4.3, height: 5.1 }
export const PORTAL = { x: 0, y: 2.45, z: HALL.end, w: 4.6, h: 2.9 }
export const frameZ = (i: number) => FIRST - i * SPACING
/** When the camera stands before each frame, in timeline seconds. */
export const frameTime = [120.8, 126.4, 132, 137.6, 143, 149, 156]
/** The light in the hall. It lowers and stays still for frame 6. */
export const hallLight = track([[112, 0.7], [116, 1], [144.6, 1], [146.8, 0.13], [151.6, 0.13], [154.4, 1], [176, 1]])
export const QUIET: [number, number] = [146.8, 151.6]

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
/** Distance between two ribs of the roof, and how far beyond a great window the first picture hangs: between ribs. */
const RIB = SPACING / 6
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
const windows: Exhibit[] = hallwayFrames.map((f, i) => {
  if (f.portal) return { id: f.id, kind: 'portal', at: new THREE.Vector3(PORTAL.x, PORTAL.y, PORTAL.z), turn: 0, w: PORTAL.w + 1, h: PORTAL.h + 1, hit: { y: 0, w: PORTAL.w + 1.3, h: PORTAL.h + 1.3 }, quiet: false }
  const s = i % 2 ? 1 : -1
  return { id: f.id, kind: 'window', at: new THREE.Vector3(s * 2.4, 2.12, frameZ(i)), turn: -s * 0.72, w: 3.25, h: 2.4, hit: { y: -0.15, w: 3.4, h: 2.9 }, quiet: !!f.quiet }
})
/** Everything that opens, in the order the visitor meets it. */
export const exhibits: Exhibit[] = [...walls, ...windows].sort((a, b) => b.at.z - a.at.z)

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
const plaque = (title: string, date: string | undefined, big: boolean) => big
  ? lettered(1024, 700, (g) => {
      lettering(g, 0, 0, 1024, 700, title, undefined, { size: 74, bg: '#0b0a0a', quiet: true })
      // On the stone the mark sits below the words.
      g.fillStyle = '#0b0a0a'
      g.fillRect(900, 280, 124, 140)
      g.beginPath()
      g.moveTo(490, 560)
      g.lineTo(512, 582)
      g.lineTo(534, 560)
      g.stroke()
    })
  : lettered(1024, 200, (g) => lettering(g, 0, 0, 1024, 200, title, date, { size: 54, bg: '#1a120c' }))

export class Hall {
  group = new THREE.Group()
  private lights: THREE.PointLight[] = []
  private hemi = new THREE.HemisphereLight('#ffe2b8', '#3a1d10', 1)
  private lamps: THREE.MeshBasicMaterial
  private glow: THREE.PointLight
  private sheet = new THREE.MeshBasicMaterial({ transparent: true })
  private sheetBelow = new THREE.MeshBasicMaterial()
  private mirror: THREE.Object3D
  private movers: Array<(time: number) => void> = []
  private pictures!: THREE.ShaderMaterial
  private halo!: THREE.MeshBasicMaterial
  private opened!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  /** Which exhibit the pointer is on, by its place in `exhibits`. */
  hot = -1
  private warmth = 0

  constructor(parts: Parts, rwanda: Raster) {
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

    // Seven windows, turned toward whoever is walking.
    for (let i = 0; i < 7; i++) {
      const s = i % 2 ? 1 : -1
      const g = new THREE.Group()
      g.position.set(s * 2.4, 2.12, frameZ(i))
      g.rotation.y = -s * 0.72
      g.add(this.window(i, parts, rwanda))
      solid.add(g)
    }
    solid.add(this.gallery())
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
    const quad = (w: number, h: number, u0: number, v0: number, u1: number, v1: number) => {
      const q = new THREE.PlaneGeometry(w, h)
      const uv = q.attributes.uv
      for (let k = 0; k < 4; k++) uv.setXY(k, lerp(u0, u1, uv.getX(k)), lerp(v0, v1, uv.getY(k)))
      return q
    }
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
      parts.push(box(w + 0.2, h + 0.2, 1.2, 0, 0, -0.62, '#3a2114'), box(1.42, 0.42, 0.9, 0, -h / 2 - 0.47, -0.44, '#24160d'))
      if (!e.quiet) parts.push(box(0.05, 0.05, 0.3, 0, h / 2 + 0.26, 0.13, '#c79a4e'), box(Math.min(0.9, w * 0.6), 0.055, 0.075, 0, h / 2 + 0.25, 0.3, '#c79a4e'))
      wood.push(merge(parts).applyMatrix4(place))
      const c = cells[e.id]
      const p = quad(w, h, c.u, c.v, c.u + c.w, c.v + c.h).translate(0, 0, 0.012).applyMatrix4(place)
      p.setAttribute('aId', new THREE.Float32BufferAttribute(new Array(4).fill(exhibits.indexOf(e)), 1))
      glass.push(p)
      const col = n % 2
      const row = Math.floor(n / 2)
      signs.push(quad(1.36, 0.36, col / 2, 1 - (row + 1) / rows, (col + 1) / 2, 1 - row / rows).translate(0, -h / 2 - 0.47, 0.014).applyMatrix4(place))
      if (!e.quiet) glows.push(new THREE.PlaneGeometry(w * 2.3, h * 2.4).translate(0, 0.1, -0.02).applyMatrix4(place))
    })
    this.pictures = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { map: { value: loadColour('/museum/wall.webp') }, uK: { value: 1 }, uHot: { value: -1 }, uWarm: { value: 0 } },
      vertexShader: 'attribute float aId; varying vec2 vUv; varying float vId; void main(){ vUv = uv; vId = aId; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform float uK, uHot, uWarm; varying vec2 vUv; varying float vId; void main(){ vec3 c = texture2D(map, vUv).rgb; float on = abs(vId - uHot) < 0.5 ? uWarm : 0.0; gl_FragColor = vec4(c * uK * (0.92 + 0.5 * on) + vec3(0.03, 0.02, 0.0) * on, 1.0); }',
    })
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
    this.opened = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }))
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
    const e = walls.find((q) => q.id === id)
    if (!e) return
    const lay = (t: THREE.Texture) => {
      if (this.want !== e.id) return
      this.opened.material.map = t
      this.opened.material.needsUpdate = true
      this.opened.material.opacity = 0
      this.opened.scale.set(e.w - 0.3, e.h - 0.3, 1)
      this.opened.rotation.y = e.turn
      this.opened.position.copy(e.at).add(new THREE.Vector3(Math.sin(e.turn), 0, Math.cos(e.turn)).multiplyScalar(0.016))
      this.opened.visible = true
    }
    const have = this.sharp.get(e.id)
    if (have) { lay(have); return }
    new THREE.TextureLoader().load(`/museum/${e.id}.webp`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      this.sharp.set(e.id, t)
      if (this.sharp.size > 4) { const [old, tex] = this.sharp.entries().next().value!; if (old !== this.want) { tex.dispose(); this.sharp.delete(old) } }
      lay(t)
    })
  }

  private window(i: number, parts: Parts, rwanda: Raster) {
    const g = new THREE.Group()
    const f = hallwayFrames[i]
    const W = 2.7
    const H = 1.85
    const D = 1.15
    const quiet = !!f.quiet
    if (quiet) {
      // Frame 6. Dark stone and words. Nothing moves.
      const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, H + 0.9, 0.5).translate(0, -0.15, -0.26), std({ color: '#141210', roughness: 0.8 }))
      const text = new THREE.Mesh(new THREE.PlaneGeometry(W, W * (700 / 1024)).translate(0, 0, 0.004), new THREE.MeshBasicMaterial({ map: plaque(f.title, undefined, true), color: new THREE.Color(0.42, 0.42, 0.42) }))
      g.add(slab, text)
      return g
    }
    const pal = [['#c79a4e', '#24160d'], ['#c79a4e', '#7d2b1c'], ['#c79a4e', '#1a120c'], ['#8d8778', '#1c1b19'], ['#c79a4e', '#24452e'], ['', ''], ['#c79a4e', '#24452e']][i]
    const bars: THREE.BufferGeometry[] = []
    for (let k = 0; k < 3; k++) {
      const w = W + 0.1 + k * 0.17
      const h = H + 0.1 + k * 0.17
      const d = 0.24 - k * 0.06
      const c = pal[k % 2]
      bars.push(box(w + 0.09, 0.09, d, 0, h / 2, d / 2 - 0.02, c), box(w + 0.09, 0.09, d, 0, -h / 2, d / 2 - 0.02, c), box(0.09, h, d, -w / 2, 0, d / 2 - 0.02, c), box(0.09, h, d, w / 2, 0, d / 2 - 0.02, c))
    }
    // Housing around the niche.
    const o = 0.32
    bars.push(box(W + o * 2, o, D, 0, H / 2 + o / 2, -D / 2, '#4a2a18'), box(W + o * 2, o + 0.35, D, 0, -H / 2 - o / 2 - 0.17, -D / 2, '#4a2a18'), box(o, H, D, -W / 2 - o / 2, 0, -D / 2, '#4a2a18'), box(o, H, D, W / 2 + o / 2, 0, -D / 2, '#4a2a18'))
    g.add(new THREE.Mesh(merge(bars), vertexPaint({ rough: 0.45, metal: 0.2 })))
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.39).translate(0, -H / 2 - 0.4, 0.012), std({ map: plaque(f.title, f.date, false), roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.9 }))
    ;(pl.material as THREE.MeshStandardMaterial).emissiveMap = (pl.material as THREE.MeshStandardMaterial).map
    g.add(pl)

    // Back of the niche: a softly glowing sky, deeper than the scene in front of it.
    const sky: Array<[string, string]> = [['#e8a25a', '#5b3550'], ['#f0c98a', '#4d6b86'], ['#e2783c', '#2b2338'], ['#9aa3a6', '#3a4146'], ['#ffd36a', '#3f8fb5'], ['#000', '#000'], ['#ffe3a0', '#3f93a8']]
    const back = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.62, W * 0.62, H * 1.2, 30, 8, true, Math.PI * 0.5, Math.PI).translate(0, 0, -D + 0.95), new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { a: { value: new THREE.Color(sky[i][0]) }, b: { value: new THREE.Color(sky[i][1]) }, uDim: { value: 1 } },
      vertexShader: 'varying float y; void main(){ y = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 a, b; varying float y; void main(){ gl_FragColor = vec4(mix(a, b, smoothstep(-0.35, 0.9, y)) * 1.7, 1.0); }',
    }))
    g.add(back)
    const m = vertexPaint({ rough: 0.8 })
    const land = (amp: number, seed: number, front: string, far: string, shape?: (x: number, z: number) => number) => {
      const q = new THREE.PlaneGeometry(W * 1.2, D * 1.25, 90, 50).rotateX(-Math.PI / 2).translate(0, -H / 2 + 0.02, -D / 2 - 0.02)
      const p = q.attributes.position
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k)
        const z = p.getZ(k)
        const depth = clamp(-z / D)
        p.setY(k, p.getY(k) + (shape ? shape(x, z) : amp * depth * fbm2(x * 1.9 + seed, z * 3 + seed, 4) * 1.7))
      }
      q.computeVertexNormals()
      const A = new THREE.Color(front)
      const B = new THREE.Color(far)
      paint(q, (x, y, z) => A.clone().lerp(B, clamp(-z / D)).multiplyScalar(0.7 + 0.6 * fbm2(x * 9, z * 9 + y * 6, 3)))
      const mesh = new THREE.Mesh(q, m)
      g.add(mesh)
      return (x: number, z: number) => -H / 2 + 0.02 + (shape ? shape(x, z) : amp * clamp(-z / D) * fbm2(x * 1.9 + seed, z * 3 + seed, 4) * 1.7)
    }
    const hut = (s = 1) => merge([paint(new THREE.CylinderGeometry(0.05, 0.052, 0.05, 12).translate(0, 0.025, 0), '#9a643a'), paint(new THREE.SphereGeometry(0.066, 14, 8, 0, 6.3, 0, 1.6).scale(1, 1.15, 1).translate(0, 0.04, 0), '#c59a55')]).scale(s, s, s)
    const crowd = (at: Array<[number, number, number]>, h: (x: number, z: number) => number, size: number, arms = 0) => {
      const bodies = instanced(parts.drummerBodyA, m, at.map(([x, z, a]) => mat(x, h(x, z), z, a, size)))
      const heads = instanced(parts.headMan, headSkin(), at.map(([x, z, a]) => mat(x, h(x, z), z, a, size).multiply(mat(0, 1.52, 0))))
      g.add(bodies, heads)
      const n = at.length * 2
      const am = new THREE.InstancedMesh(parts.weaverArmR, m, n)
      am.frustumCulled = false
      at.forEach(([x, z, a], k) => { for (const q of [0, 1]) am.setMatrixAt(k * 2 + q, mat(x, h(x, z), z, a, size).multiply(mat(q ? 0.19 : -0.19, 1.41, 0, q ? -0.4 : 0.6, 1, arms))) })
      g.add(am)
    }
    if (i === 0) {
      const h = land(0.85, 3, '#4f7a34', '#7a6a78')
      const at: THREE.Matrix4[] = []
      for (let k = 0; k < 26; k++) { const x = Math.sin(k * 2.4) * 1.1; const z = -0.12 - ((k * 0.618) % 1) * 0.8; at.push(mat(x, h(x, z) - 0.01, z, 0, 1.25 - 0.5 * (-z / D))) }
      g.add(instanced(hut(), m, at))
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.8, 0.7) }))
      sun.position.set(0.35, 0.18, -D + 0.12)
      this.movers.push((t) => { sun.position.y = 0.2 + 0.05 * Math.sin(t * 0.25) })
      g.add(sun)
    } else if (i === 1) {
      const h = land(0.25, 8, '#9b5d38', '#6f7a4a')
      const big = hut(7)
      g.add(new THREE.Mesh(big, m).translateX(0).translateY(h(0, -0.72)).translateZ(-0.72))
      const fence = paint(new THREE.CylinderGeometry(0.008, 0.009, 0.2, 4).translate(0, 0.1, 0), '#c59a55')
      const fm: THREE.Matrix4[] = []
      for (let k = 0; k < 130; k++) { const a = 0.35 + (k / 130) * 5.6 + Math.PI / 2 - 0.05; const x = Math.cos(a) * 1.15; const z = -0.6 + Math.sin(a) * 0.5; if (z < -0.02) fm.push(mat(x, h(x, z), z)) }
      g.add(instanced(fence, m, fm))
      crowd([[-0.75, -0.3, 1.2], [-0.55, -0.42, 1.0], [-0.9, -0.5, 1.2], [0.7, -0.32, -1.1], [0.92, -0.46, -1.2], [0.5, -0.5, -0.8], [0.1, -0.2, 3.0]], h, 0.26, -0.3)
    } else if (i === 2) {
      const h = land(0.6, 12, '#6d4a2a', '#5a2c25')
      const spear = paint(new THREE.CylinderGeometry(0.009, 0.009, 1.35, 6), '#5b351a')
      const tip = paint(new THREE.ConeGeometry(0.026, 0.17, 6).translate(0, 0.76, 0), '#c9c6bd')
      const sp = merge([spear, tip])
      const sm: THREE.Matrix4[] = []
      for (let k = 0; k < 15; k++) { const x = -1.12 + k * 0.16; sm.push(mat(x, -0.12 + 0.1 * Math.sin(k * 1.7), -0.62 - 0.12 * (k % 2), 0, 1, 0.05, (k - 7) * 0.03)) }
      sm.push(mat(-0.12, 0.0, -0.2, 0, 1.05, 0, 0.55), mat(0.12, 0.0, -0.22, 0, 1.05, 0, -0.55))
      g.add(instanced(sp, m, sm))
      const shield = paint(new THREE.SphereGeometry(1, 40, 24).scale(0.24, 0.42, 0.05), (x, y) => new THREE.Color(Math.abs(x) < 0.02 ? '#8f2a1c' : Math.abs(Math.abs(x) - Math.abs(y) * 0.45) < 0.03 ? '#17110d' : '#efe3c6'))
      const sh = new THREE.Mesh(shield, m)
      sh.position.set(0, 0.02, -0.12)
      this.movers.push((t) => { sh.rotation.y = 0.22 * Math.sin(t * 0.5) })
      g.add(sh)
      g.add(instanced(drumGeometry(), m, [mat(-0.85, h(-0.85, -0.25), -0.25, 0, 0.5), mat(0.85, h(0.85, -0.25), -0.25, 0, 0.5)]))
    } else if (i === 3) {
      // Rwanda itself, as a relief map under a cold light, with ruled lines laid across it.
      const N = 150
      const q = new THREE.PlaneGeometry(2.1, 1.75, N, N)
      const p = q.attributes.position
      for (let k = 0; k < p.count; k++) {
        const u = p.getX(k) / 2.1 + 0.5
        const v = 0.5 - p.getY(k) / 1.75
        const e = rwanda.h[Math.round(v * (rwanda.n - 1)) * rwanda.n + Math.round(u * (rwanda.n - 1))]
        p.setZ(k, (e - 900) / 7500)
      }
      q.computeVertexNormals()
      paint(q, (_x, _y, z) => new THREE.Color('#6f6d64').lerp(new THREE.Color('#d5cfbd'), clamp(z * 2.4)))
      const map = new THREE.Mesh(q, m)
      map.position.set(0, -0.18, -0.6)
      map.rotation.x = -0.85
      const lines = new THREE.Mesh(merge([-0.6, -0.15, 0.32, 0.75].map((x, k) => box(0.012, 1.9, 0.012, x, 0, 0.36, k === 1 ? '#8f2a1c' : '#1b1a18')).concat([-0.45, 0.1, 0.5].map((y) => box(2.2, 0.012, 0.012, 0, y, 0.36, '#1b1a18')))), m)
      map.add(lines)
      g.add(map)
    } else if (i === 4) {
      const h = land(0.55, 20, '#3f7a3a', '#7c8a5a')
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 2.9, 0.8) }))
      sun.position.set(0, 0.05, -D + 0.05)
      const rays = new THREE.Mesh(merge(Array.from({ length: 24 }, (_, k) => paint(new THREE.ConeGeometry(0.03, 0.62 + 0.2 * (k % 2), 4).translate(0, 0.74, 0).rotateZ((k / 24) * 6.2832), '#ffcf4a'))), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.35) }))
      rays.position.copy(sun.position)
      this.movers.push((t) => { rays.rotation.z = t * 0.05 })
      g.add(sun, rays)
      const at: Array<[number, number, number]> = []
      for (let k = 0; k < 16; k++) at.push([-1.1 + (k % 8) * 0.31 + (k > 7 ? 0.15 : 0), k > 7 ? -0.5 : -0.24, 3.14 + 0.3 * Math.sin(k * 2)])
      crowd(at, h, 0.24, -1.9)
    } else {
      const h = land(0.4, 31, '#4d8a3c', '#8aa07a')
      const at: Array<[number, number, number]> = []
      for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.2832; at.push([Math.sin(a) * 0.72, -0.55 + Math.cos(a) * 0.32, a + Math.PI]) }
      crowd(at, h, 0.24, -0.55)
      const tree = merge([paint(new THREE.CylinderGeometry(0.02, 0.034, 0.5, 8).translate(0, 0.25, 0), '#5b3a20'), ...[[0, 0.62, 0, 0.2], [0.15, 0.52, 0.03, 0.14], [-0.15, 0.53, 0, 0.14], [0, 0.55, 0.13, 0.13]].map(([x, y, z, s]) => paint(new THREE.IcosahedronGeometry(s, 2).translate(x, y, z), '#4f9a3c'))])
      const tm = new THREE.Mesh(tree, m)
      tm.position.set(0, h(0, -0.55), -0.55)
      this.movers.push((t) => { tm.scale.setScalar(1.1 + 0.08 * Math.sin(t * 0.5)) })
      g.add(tm)
    }
    return g
  }

  update(time: number, t: number) {
    const k = hallLight(t)
    const still = t > QUIET[0] - 1 && t < QUIET[1] + 1
    if (!still) this.movers.forEach((f) => f(time))
    this.hemi.intensity = 0.85 * k
    this.warmth += ((this.hot >= 0 ? 1 : 0) - this.warmth) * 0.16
    if (this.hot >= 0) this.pictures.uniforms.uHot.value = this.hot
    this.pictures.uniforms.uWarm.value = this.warmth
    this.pictures.uniforms.uK.value = 0.12 + 0.88 * k
    this.halo.opacity = 0.55 * k
    this.signs.emissiveIntensity = 0.2 + 0.7 * k
    if (this.opened.visible) {
      this.opened.material.color.setScalar(0.92 * (0.12 + 0.88 * k))
      const o = this.opened.material.opacity + (this.want ? 0.06 : -0.06)
      this.opened.material.opacity = clamp(o)
      if (o <= 0) this.opened.visible = false
    }
    this.lamps.color.setRGB(5 * k, 3.1 * k, 1.3 * k)
    this.sheet.color.setRGB(1.9 * k, 1.15 * k, 0.55 * k)
    this.sheetBelow.color.copy(this.sheet.color)
    this.sheet.opacity = 1 - smooth(155.5, 160.5, t)
    this.sheet.visible = this.sheet.opacity > 0.004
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
void basketTexture
