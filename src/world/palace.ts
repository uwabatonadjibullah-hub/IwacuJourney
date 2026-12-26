/**
 * The ingoro of Nyanza, after the owner's photos: a wide thatched cone in thirty stepped rows over a wall of bound reeds,
 * a deep arched porch with its single post, the red earth terrace inside its white kerb, and high woven reed fences.
 */
import * as THREE from 'three'
import { inAir } from './air'
import { canvas, strawTexture, vertexPaint } from './props'
import { clamp, instanced, lerp, mat, merge, mobile, noise2, paint, rng, track } from './util'

/** The house stands here; its door faces south, toward the arriving camera. */
export const INGORO_Z = -32
export const INGORO_R = 7.6
export const DOOR = { w: 2.3, h: 3.1 }
const WALL = 1.95
const TOP = 8.55
const ROWS = 31

const std = (o: THREE.MeshStandardMaterialParameters) => inAir(new THREE.MeshStandardMaterial(o))
/** Outline of the roof: distance from the centre at each height. */
const roofAt = track([[WALL, 7.32], [2.7, 6.86], [3.6, 6.14], [4.6, 5.28], [5.6, 4.24], [6.6, 3.06], [7.5, 1.9], [8.15, 0.94], [TOP, 0.12]])

/** The room under the thatch, as seen from within. */
export function lining() {
  const pts = [new THREE.Vector2(INGORO_R - 0.45, 0), new THREE.Vector2(INGORO_R - 0.6, WALL)]
  for (let y = WALL + 0.3; y < TOP - 0.3; y += 0.3) pts.push(new THREE.Vector2(Math.max(0.02, roofAt(y) - 0.28), y - 0.12))
  return cut(new THREE.LatheGeometry(pts, 96), (x, y, z) => (z > 0 && Math.abs(x) < DOOR.w * 0.5 + 0.35 && y < DOOR.h + 0.6) || (z < 0 && Math.abs(x) < 2 && y < 3.9))
}

/** Bound reeds: fine upright stalks. */
const reeds = (rep: [number, number], base: [number, number, number], ties: number[] = []) => canvas(512, 256, (g) => {
  const r = rng(12)
  g.fillStyle = `rgb(${base.map((b) => b * 0.45).join()})`
  g.fillRect(0, 0, 512, 256)
  for (let x = 0; x < 512; x += 4 + r() * 3) {
    const k = 0.62 + r() * 0.55
    const w = 3 + r() * 3
    const c = g.createLinearGradient(x, 0, x + w, 0)
    const rgb = (m: number) => `rgb(${base.map((b) => Math.min(255, Math.round(b * k * m))).join()})`
    c.addColorStop(0, rgb(0.55)); c.addColorStop(0.45, rgb(1.12)); c.addColorStop(1, rgb(0.6))
    g.fillStyle = c
    g.fillRect(x, 0, w, 256)
    for (let q = 0; q < 2; q++) { g.fillStyle = `rgba(40,24,10,${0.25 + 0.3 * r()})`; g.fillRect(x, r() * 256, w, 2) }
  }
  for (const t of ties) { g.fillStyle = 'rgba(22,13,7,0.92)'; g.fillRect(0, t * 256 - 4, 512, 5); g.fillRect(0, t * 256 + 4, 512, 4) }
}, rep)

/** Removes the triangles of a surface that stand in a doorway. */
function cut(geo: THREE.BufferGeometry, away: (x: number, y: number, z: number) => boolean) {
  const q = geo.index ? geo.toNonIndexed() : geo
  const p = q.attributes.position
  const keep: number[] = []
  for (let i = 0; i < p.count; i += 3) if (!away((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)) keep.push(i, i + 1, i + 2)
  const out = new THREE.BufferGeometry()
  for (const n of Object.keys(q.attributes)) {
    const a = q.attributes[n]
    const arr = new Float32Array(keep.length * a.itemSize)
    keep.forEach((k, j) => { for (let c = 0; c < a.itemSize; c++) arr[j * a.itemSize + c] = a.array[k * a.itemSize + c] })
    out.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize))
  }
  return out
}
function grid(nu: number, nv: number, at: (u: number, v: number) => [number, number, number], shade?: (u: number, v: number) => number) {
  const pos: number[] = []
  const uv: number[] = []
  const col: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu; const v = j / nv; pos.push(...at(u, v)); uv.push(u, v); const k = shade?.(u, v) ?? 1; col.push(k, k, k) }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const tuft = (() => {
  // A short fringe of straw that hangs from each step of the thatch.
  const pos: number[] = []
  const nor: number[] = []
  const col: number[] = []
  const r = rng(3)
  for (let i = 0; i < 9; i++) {
    const x = (r() - 0.5) * 0.34
    const w = 0.012 + r() * 0.012
    const L = 0.2 + r() * 0.16
    const k = 0.55 + r() * 0.6
    pos.push(x - w, 0.04, 0, x + w, 0.04, 0, x + (r() - 0.5) * 0.05, -L, 0.05 + r() * 0.04)
    for (let j = 0; j < 3; j++) { nor.push(0, 0.45, 0.89); const m = j < 2 ? k * 1.1 : k * 0.55; col.push(m, m, m) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
})()

const STRAW: [number, number, number] = [178, 142, 100]
/** One thatched house. `scale` below one gives the small houses of the back court. */
export function house(opts: { inside?: THREE.Group; seed?: number; detail?: number } = {}) {
  const g = new THREE.Group()
  const R = INGORO_R
  const seed = opts.seed ?? 1
  const k = opts.detail ?? 1
  const door = (x: number, y: number, z: number) => z > 0 && Math.abs(x) < DOOR.w * 0.5 + 0.12 && y < DOOR.h + 0.35
  const back = (x: number, y: number, z: number) => !!opts.inside && z < 0 && Math.abs(x) < 2.0 && y < 3.9
  const gap = (x: number, y: number, z: number) => door(x, y, z) || back(x, y, z)

  // The roof. Every row of thatch ends in a soft step over the row below it.
  const rowH = (TOP - WALL) / ROWS
  const stepped = (y: number, a: number) => {
    const wob = (noise2(Math.cos(a) * 3 + 9 * seed, Math.sin(a) * 3 + y * 0.6) - 0.5) * 0.16
    const f = ((y - WALL + wob) / rowH) % 1
    const s = f < 0 ? f + 1 : f
    return roofAt(y) + 0.13 * (1 - s) ** 1.6 * clamp((TOP - y) / 1.2) + 0.05 * (noise2(a * 14, y * 5) - 0.5)
  }
  const dark = (y: number, a: number) => { const wob = (noise2(Math.cos(a) * 3 + 9 * seed, Math.sin(a) * 3 + y * 0.6) - 0.5) * 0.16; const f = (((y - WALL + wob) / rowH) % 1 + 1) % 1; return (0.5 + 0.62 * Math.sin(Math.min(1, f * 1.25) * Math.PI) ** 0.7) * (0.86 + 0.28 * noise2(a * 9 + 40, y * 1.7)) }
  const N = Math.round(200 * k)
  const roof = new THREE.Mesh(cut(grid(N, ROWS * 6, (u, v) => { const a = u * 6.28319; const y = lerp(WALL - 0.06, TOP, v); const r = stepped(y, a); return [Math.sin(a) * r, y, Math.cos(a) * r] }, (u, v) => dark(lerp(WALL - 0.06, TOP, v), u * 6.28319)), gap),
    std({ map: strawTexture([30, 9], STRAW), vertexColors: true, roughness: 1, side: THREE.DoubleSide }))
  roof.castShadow = roof.receiveShadow = true
  g.add(roof)
  const r = rng(8 + seed)
  const mats: THREE.Matrix4[] = []
  const cols: THREE.Color[] = []
  for (let j = 0; j < ROWS; j++) {
    const y = WALL + (j + 0.02) * rowH
    const rad = roofAt(y)
    const n = Math.round((rad * 6.283 * k * (mobile ? 0.6 : 1)) / 0.21)
    for (let i = 0; i < n; i++) {
      const a = ((i + r() * 0.8) / n) * 6.28319
      const [x, z] = [Math.sin(a), Math.cos(a)]
      const wob = (noise2(Math.cos(a) * 3 + 9 * seed, Math.sin(a) * 3 + y * 0.6) - 0.5) * 0.16
      if (gap(x * rad, y - 0.2, z * rad)) continue
      const slope = Math.atan2(roofAt(y - 0.2) - roofAt(y + 0.2), 0.4)
      mats.push(mat(x * (rad + 0.12), y - wob + 0.08, z * (rad + 0.12), a, [1.15, 0.75 + r() * 0.5, 1], -slope * 0.9))
      cols.push(new THREE.Color().setRGB(0.42, 0.3, 0.185).multiplyScalar(0.7 + 0.6 * r()))
    }
  }
  const fringe = instanced(tuft, std({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), mats, cols)
  fringe.receiveShadow = true
  g.add(fringe)

  // The wall: fat bundles of reed, side by side, each tied three times.
  const bundle = new THREE.CylinderGeometry(0.43, 0.5, WALL + 0.16, 12, 6)
  { const p = bundle.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / (WALL * 0.5); const s = 1 - 0.05 * Math.abs(Math.sin(y * 4.6)) + 0.03; p.setX(i, p.getX(i) * s * (0.97 + 0.06 * noise2(p.getX(i) * 9, y * 4))); p.setZ(i, p.getZ(i) * s * 0.62) } bundle.computeVertexNormals() }
  const bm: THREE.Matrix4[] = []
  const bc: THREE.Color[] = []
  const C = 50
  for (let i = 0; i < C; i++) {
    const a = ((i + 0.5) / C) * 6.28319
    const [x, z] = [Math.sin(a) * (R - 0.16), Math.cos(a) * (R - 0.16)]
    if ((z > 0 && Math.abs(x) < DOOR.w * 0.5 + 0.42) || back(x, 1, z)) continue
    bm.push(mat(x, WALL * 0.5 + 0.02, z, a, [1.02, 0.97 + r() * 0.07, 1], -0.075, (r() - 0.5) * 0.03))
    bc.push(new THREE.Color().setScalar(0.82 + 0.3 * r()))
  }
  const wall = instanced(bundle, std({ map: reeds([1.6, 1], [196, 176, 142], [0.18, 0.5, 0.82]), roughness: 1 }), bm, bc)
  wall.castShadow = wall.receiveShadow = true
  g.add(wall)

  // The porch: the thatch lifts into a deep pointed arch and runs back up into the roof.
  const zf = R + 0.55
  const arch = (w: number, h: number, a: number): [number, number] => [w * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.72, h * Math.sin(a) ** 0.86]
  const spring = 1.5
  const hood = (u: number, v: number): [number, number, number] => {
    const a = u * Math.PI
    const f = (v * 9) % 1
    const step = 0.1 * (1 - f) ** 1.5 * (v < 0.97 ? 1 : 0)
    const z = lerp(zf, 3.4, v ** 0.92)
    const [x, y] = arch(lerp(1.72, 0.62, v ** 0.9) + step, lerp(2.42, 1.5, v ** 1.2) + step, a)
    const base = lerp(spring, 4.75, v ** 0.86)
    return [x + 0.03 * Math.sin(u * 40 + v * 9), base + y + 0.03 * Math.sin(u * 23 + v * 31), z]
  }
  const porch = new THREE.Mesh(grid(48, 72, hood, (u, v) => (0.52 + 0.6 * Math.sin(Math.min(1, ((v * 9) % 1) * 1.25) * Math.PI) ** 0.7) * (0.85 + 0.3 * noise2(u * 9, v * 9))), std({ map: strawTexture([4, 7], STRAW), vertexColors: true, roughness: 1, side: THREE.DoubleSide }))
  porch.castShadow = porch.receiveShadow = true
  g.add(porch)
  const hm: THREE.Matrix4[] = []
  const hc: THREE.Color[] = []
  for (let j = 0; j < 9; j++) for (let i = 0; i < 46; i++) {
    const u = (i + r()) / 46
    const [x, y, z] = hood(u, (j + 0.01) / 9)
    const a = u * Math.PI
    // Lay each tuft along the ridge, pointing out over the door.
    hm.push(mat(x, y, z, 0, 1, 0, a - Math.PI / 2).multiply(mat(0, 0.03, 0.02, 0, [0.9, 0.8 + r() * 0.4, 1], -1.2)))
    hc.push(new THREE.Color().setRGB(0.42, 0.3, 0.185).multiplyScalar(0.7 + 0.6 * r()))
  }
  g.add(instanced(tuft, std({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), hm, hc))
  // The mouth of the arch, lined in clean golden straw, down to the ground on both sides.
  const mouth = (inset: number, z0: number, z1: number) => grid(60, 6, (u, v) => {
    const a = (u * 1.5 - 0.25) * Math.PI
    const w = 1.66 - inset - v * 0.16
    const z = lerp(z0, z1, v)
    if (a < 0) return [w, spring * (1 + a / (0.25 * Math.PI)), z]
    if (a > Math.PI) return [-w, spring * (1 - (a - Math.PI) / (0.25 * Math.PI)), z]
    const [x, y] = arch(w, 2.34 - inset - v * 0.14, a)
    return [x, spring + y, z]
  }, (_u, v) => 1.15 - 0.45 * v)
  const inner = new THREE.Mesh(mouth(0.0, zf + 0.02, zf - 1.5), std({ map: strawTexture([12, 1], [205, 150, 82]), vertexColors: true, roughness: 1, side: THREE.DoubleSide }))
  inner.receiveShadow = true
  g.add(inner)
  const ropes: THREE.BufferGeometry[] = []
  for (let i = 0; i < 4; i++) {
    const pts: THREE.Vector3[] = []
    const w = 1.72 - i * 0.085
    for (let q = 0; q <= 8; q++) pts.push(new THREE.Vector3(w, (q / 8) * spring, 0))
    for (let q = 1; q < 30; q++) { const [x, y] = arch(w, 2.42 - i * 0.085, (q / 30) * Math.PI); pts.push(new THREE.Vector3(x, spring + y, 0)) }
    for (let q = 8; q >= 0; q--) pts.push(new THREE.Vector3(-w, (q / 8) * spring, 0))
    ropes.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 110, 0.062, 7).translate(0, 0, zf + 0.03 - i * 0.05), (_x, y, _z) => new THREE.Color(['#8d6236', '#c08a48', '#a06c36', '#c99552'][i]).multiplyScalar(0.75 + 0.3 * Math.abs(Math.sin(y * 26)))))
  }
  const post = (x: number, z: number, h: number, rad: number) => paint(new THREE.CylinderGeometry(rad * 0.9, rad, h, 10).translate(x, h / 2, z), '#a8743c')
  ropes.push(post(0.66, zf - 0.05, 3.62, 0.075))
  // The finial, and the two slim rods that stand out of the roof above the porch.
  ropes.push(paint(new THREE.CylinderGeometry(0.012, 0.05, 1.5, 7).translate(0, TOP + 0.65, 0), '#8f8a80'), paint(new THREE.SphereGeometry(0.17, 10, 8).scale(1, 0.7, 1).translate(0, TOP + 0.02, 0), '#6d4f30'))
  for (const s of [-1, 1]) ropes.push(paint(new THREE.CylinderGeometry(0.03, 0.04, 1.1, 6).rotateX(0.35).rotateZ(-s * 0.08).translate(s * 1.05, 6.55, 3.35), '#d0c0a0'))
  const trim = new THREE.Mesh(merge(ropes.map((q) => { const n = q.index ? q.toNonIndexed() : q; n.deleteAttribute('uv'); return n })), vertexPaint({ rough: 0.95 }))
  trim.castShadow = trim.receiveShadow = true
  g.add(trim)
  // A plinth of pale earth under the wall.
  const plinth = new THREE.Mesh(cut(new THREE.RingGeometry(R - 0.5, R + 0.62, 80).rotateX(-Math.PI / 2).translate(0, 0.1, 0), door), std({ color: '#b3a287', roughness: 1 }))
  plinth.receiveShadow = true
  g.add(plinth)
  return g
}

export function terrace(z: number) {
  const g = new THREE.Group()
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 4.5, 0.2, 72).translate(0, 0.09, z), std({ color: '#8a3423', roughness: 0.78 }))
  disc.receiveShadow = true
  // The white kerb: a broad crescent, tapering as it nears the house.
  const pos: number[] = []
  const idx: number[] = []
  const n = 90
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const a = lerp(-2.05, 2.05, u)
    const w = 0.2 * Math.min(1, Math.sin(u * Math.PI) * 2.2 + 0.35)
    const h = 0.3 * Math.min(1, Math.sin(u * Math.PI) * 2.6 + 0.3)
    for (const [r, y] of [[3.72 + w, 0.18], [3.72 + w * 0.92, 0.18 + h], [3.72 - w * 0.92, 0.18 + h], [3.72 - w, 0.18]]) pos.push(Math.sin(a) * r, y, z + Math.cos(a) * r)
    if (i < n) for (let k = 0; k < 3; k++) { const o = i * 4 + k; idx.push(o, o + 4, o + 1, o + 1, o + 4, o + 5) }
  }
  const q = new THREE.BufferGeometry()
  q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  q.setIndex(idx)
  const flat = q.toNonIndexed()
  flat.computeVertexNormals()
  const kerb = new THREE.Mesh(flat, std({ color: '#e9e6dd', roughness: 0.8, side: THREE.DoubleSide }))
  kerb.castShadow = kerb.receiveShadow = true
  g.add(disc, kerb)
  return g
}

/** Woven reed fence along a line of points: close upright reeds, laced in four doubled rows. */
export function fence(lines: Array<Array<[number, number]>>, height = 2.45) {
  const g = new THREE.Group()
  const reed = new THREE.CylinderGeometry(0.022, 0.034, 1, 5, 1).translate(0, 0.5, 0)
  const mats: THREE.Matrix4[] = []
  const cols: THREE.Color[] = []
  const rails: THREE.BufferGeometry[] = []
  const walls: THREE.BufferGeometry[] = []
  const r = rng(17)
  for (const l of lines) {
    const c = new THREE.CatmullRomCurve3(l.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal')
    const len = c.getLength()
    const n = Math.round(len / (mobile ? 0.15 : 0.085))
    for (let i = 0; i <= n; i++) {
      const p = c.getPointAt(i / n)
      const t = c.getTangentAt(i / n)
      const side = i % 2 ? 0.05 : -0.05
      mats.push(mat(p.x - t.z * side, 0, p.z + t.x * side, r() * 6, [1, height * (0.93 + 0.13 * r()), 1], (r() - 0.5) * 0.07, (r() - 0.5) * 0.07))
      cols.push(new THREE.Color('#b99a70').multiplyScalar(0.55 + 0.6 * r()))
    }
    const at = (y: number, o: number) => new THREE.CatmullRomCurve3(Array.from({ length: Math.ceil(len / 0.7) + 1 }, (_, i) => { const u = i / Math.ceil(len / 0.7); const p = c.getPointAt(u); const t = c.getTangentAt(u); return new THREE.Vector3(p.x - t.z * o, y + 0.03 * Math.sin(i * 1.7 + y * 5), p.z + t.x * o) }))
    for (const y of [0.32, 0.85, 1.38, 1.88]) for (const o of [-0.1, 0.1]) for (const d of [0, 0.07]) rails.push(paint(new THREE.TubeGeometry(at(y + d, o), Math.ceil(len / 0.5), 0.026, 5), d ? '#6b4e30' : '#8a6840'))
    walls.push(grid(Math.ceil(len), 1, (u, v) => { const p = c.getPointAt(u); return [p.x, v * height * 0.93, p.z] }).toNonIndexed())
    const uv = walls[walls.length - 1].attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / 2.4)
  }
  const f = instanced(reed, vertexless(), mats, cols)
  f.castShadow = f.receiveShadow = true
  const solid = new THREE.Mesh(merge(walls), std({ map: reeds([1, 1], [168, 138, 98]), roughness: 1, side: THREE.DoubleSide }))
  solid.castShadow = solid.receiveShadow = true
  const lace = new THREE.Mesh(merge(rails), vertexPaint({ rough: 1 }))
  lace.receiveShadow = true
  g.add(f, solid, lace)
  return g
}
const vertexless = () => std({ roughness: 1 })
