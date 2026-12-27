/** Shared solid objects: people, drums, baskets, trees, woven surfaces. */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { file } from '../systems/preload'
import { inAir } from './air'
import { instanced, mat, merge, paint, rng } from './util'

export type Parts = Record<string, THREE.BufferGeometry>
let partsPromise: Promise<Parts> | null = null
/** The sculpted figures, one geometry per limb with its origin at the joint. */
export function loadParts(): Promise<Parts> {
  return (partsPromise ??= file('/models/figures.glb').then((at) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(at)).then((gltf) => {
    const out: Parts = {}
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const src = m.geometry
      const g = new THREE.BufferGeometry()
      const copy = (name: string, size: number, read: (i: number, k: number) => number) => {
        const n = src.attributes.position.count
        const arr = new Float32Array(n * size)
        for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) arr[i * size + k] = read(i, k)
        g.setAttribute(name, new THREE.BufferAttribute(arr, size))
      }
      const { position, normal, color, uv } = src.attributes
      copy('position', 3, (i, k) => position.getComponent(i, k))
      // A point with no direction of its own faces forward: a zero here would turn the whole picture black.
      copy('normal', 3, (i, k) => (Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) < 0.05 ? (k === 2 ? 1 : 0) : normal.getComponent(i, k)))
      // Colours are stored as square roots, which keeps the dark tones smooth.
      copy('color', 3, (i, k) => color.getComponent(i, k) ** 2)
      // The fourth colour channel is the length of the hair, for the gorillas.
      if (m.name.startsWith('gorilla') || o.parent?.name.startsWith('gorilla')) copy('fur', 1, (i) => color.getComponent(i, 3))
      if (uv) copy('uv', 2, (i, k) => uv.getComponent(i, k))
      g.setIndex(src.index)
      g.applyMatrix4(m.matrixWorld)
      out[(m.name || o.parent!.name).replace(/_\d+$/, '')] = g
    })
    return out
  }))
}

/** One part of a rig, drawn for every figure at once. */
export class Limb {
  mesh: THREE.InstancedMesh
  constructor(g: THREE.BufferGeometry, m: THREE.Material, n: number, shadow = true) {
    this.mesh = new THREE.InstancedMesh(g, m, n)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = shadow
    this.mesh.receiveShadow = shadow
  }
  set(i: number, root: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    tmp.multiplyMatrices(root, mat(x, y, z, ry, 1, rx, rz))
    this.mesh.setMatrixAt(i, tmp)
  }
  put(i: number, m: THREE.Matrix4) { this.mesh.setMatrixAt(i, m) }
  done() { this.mesh.instanceMatrix.needsUpdate = true }
}
const tmp = new THREE.Matrix4()

export const vertexPaint = (o: { rough?: number; wind?: number; side?: THREE.Side; metal?: number; flat?: boolean } = {}) =>
  inAir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.85, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide, flatShading: o.flat ?? false }), { wind: o.wind })

export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...repeat)
  }
  return t
}
/** The zigzag of an agaseke, woven in natural fibre. */
export const basketTexture = (dark: string, light = '#cdb583', teeth = 9) =>
  canvas(1024, 512, (g) => {
    g.fillStyle = light
    g.fillRect(0, 0, 1024, 512)
    const w = 1024 / teeth
    for (let k = 0; k < 3; k++) {
      g.fillStyle = k === 1 ? '#8f3a1e' : dark
      for (let i = 0; i < teeth; i++) {
        const x = i * w
        const y = 70 + k * 150
        g.beginPath()
        g.moveTo(x, y + 100); g.lineTo(x + w / 2, y); g.lineTo(x + w, y + 100); g.lineTo(x + w, y + 62); g.lineTo(x + w / 2, y - 38); g.lineTo(x, y + 62)
        g.fill()
      }
    }
    const r = rng(4)
    for (let y = 0; y < 512; y += 5) {
      g.fillStyle = 'rgba(40,20,5,0.34)'
      g.fillRect(0, y, 1024, 1.6)
      for (let x = 0; x < 1024; x += 7) {
        g.fillStyle = `rgba(${r() < 0.5 ? '30,15,0' : '255,240,200'},${r() * 0.2})`
        g.fillRect(x + ((y / 5) % 2) * 3, y, 4, 4)
      }
    }
  })
export const strawTexture = (rep: [number, number], base = [186, 146, 84]) =>
  canvas(512, 512, (g) => {
    g.fillStyle = `rgb(${base.map((b) => b * 0.7).join()})`
    g.fillRect(0, 0, 512, 512)
    const r = rng(6)
    for (let i = 0; i < 5200; i++) {
      const k = 0.5 + r() * 0.75
      g.strokeStyle = `rgba(${base.map((b) => Math.round(b * k)).join()},0.75)`
      g.lineWidth = 0.7 + r() * 1.8
      const x = r() * 512
      const y = r() * 512
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + (r() - 0.5) * 14, y + 40 + r() * 90)
      g.stroke()
    }
  }, rep)
/** Woven reed screen with the bold triangles of a royal partition. */
export const screenTexture = (rep: [number, number]) =>
  canvas(512, 512, (g) => {
    g.fillStyle = '#c9a368'
    g.fillRect(0, 0, 512, 512)
    g.fillStyle = '#20140d'
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const x = i * 128
        const y = j * 256
        g.beginPath(); g.moveTo(x, y + 18); g.lineTo(x + 128, y + 18); g.lineTo(x + 64, y + 118); g.fill()
        g.beginPath(); g.moveTo(x, y + 238); g.lineTo(x + 128, y + 238); g.lineTo(x + 64, y + 138); g.fill()
      }
    const r = rng(3)
    for (let x = 0; x < 512; x += 6) {
      g.fillStyle = `rgba(30,15,5,${0.25 + r() * 0.25})`
      g.fillRect(x, 0, 1.6, 512)
    }
    for (let y = 0; y < 512; y += 32) { g.fillStyle = 'rgba(40,20,8,0.5)'; g.fillRect(0, y, 512, 3) }
  }, rep)

/** Outline of an agaseke: round body, then the tall pointed lid. */
export const basketBody: Array<[number, number]> = [[0.001, 0], [0.3, 0.0], [0.42, 0.06], [0.5, 0.2], [0.52, 0.36], [0.49, 0.52], [0.45, 0.6]]
export const basketLid: Array<[number, number]> = [[0.47, 0.6], [0.475, 0.63], [0.42, 0.7], [0.3, 0.86], [0.18, 1.06], [0.08, 1.28], [0.03, 1.42], [0.04, 1.46], [0.001, 1.5]]
export const lathe = (p: Array<[number, number]>, n = 40) => {
  const curve = new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  return new THREE.LatheGeometry(curve.getPoints(p.length * 5).map((v) => new THREE.Vector2(Math.max(v.x, 0.0005), v.y)), n)
}
/** A basket being woven: one long coil that follows the outline, revealed as it grows. */
export function coil(profile: Array<[number, number]>, turns: number, dark: THREE.Color, light: THREE.Color) {
  const curve = new THREE.CatmullRomCurve3(profile.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  const SEG = turns * 48
  const RAD = 6
  const pos: number[] = []
  const nor: number[] = []
  const col: number[] = []
  const idx: number[] = []
  const len = curve.getLength()
  const rad = (len / turns) * 0.56
  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG
    const a = u * turns * Math.PI * 2
    const p = curve.getPointAt(u)
    for (let j = 0; j < RAD; j++) {
      const b = (j / RAD) * Math.PI * 2
      const nr = Math.cos(b)
      const ny = Math.sin(b)
      const R = p.x + nr * rad
      pos.push(Math.cos(a) * R, p.y + ny * rad, Math.sin(a) * R)
      nor.push(Math.cos(a) * nr, ny, Math.sin(a) * nr)
      const z = Math.abs((((a / (Math.PI * 2)) * 8) % 1) - 0.5) * 2
      const band = (u * 5.5 + z * 0.55) % 1 < 0.42
      ;(band ? dark : light).toArray(col, col.length)
      if (i < SEG) {
        const q = i * RAD + j
        const w = i * RAD + ((j + 1) % RAD)
        idx.push(q, w, q + RAD, w, w + RAD, q + RAD)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

/** Ingoma: a tall carved body, a hide head, and close laced cords from rim to foot, as in the owner's dance video. */
export function drumGeometry() {
  const line: Array<[number, number]> = [[0.19, 0], [0.2, 0.03], [0.215, 0.12], [0.25, 0.4], [0.272, 0.66], [0.268, 0.84], [0.262, 0.9]]
  const at = (y: number) => { let i = 0; while (i < line.length - 2 && line[i + 1][0 + 1] < y) i++; const [a, b] = [line[i], line[i + 1]]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) }
  const wood = paint(lathe(line, 30), (_x, y) => new THREE.Color(y < 0.1 ? '#17110d' : '#5a3a20'))
  const top = paint(new THREE.CylinderGeometry(0.262, 0.27, 0.035, 30), '#dccba6').translate(0, 0.912, 0)
  const rim = paint(new THREE.TorusGeometry(0.272, 0.013, 6, 30).rotateX(Math.PI / 2).translate(0, 0.885, 0), '#6b4a2a')
  const foot = paint(new THREE.TorusGeometry(0.222, 0.013, 6, 30).rotateX(Math.PI / 2).translate(0, 0.12, 0), '#3a2818')
  const parts = [wood, top, rim, foot]
  const N = 44
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 6.2832
    const c = new THREE.CatmullRomCurve3([0.12, 0.35, 0.6, 0.885].map((y, k) => { const b = a + (i % 2 ? 0.035 : -0.035) * (k / 3 - 0.5) * 2; const r = at(y) + 0.008; return new THREE.Vector3(Math.cos(b) * r, y, Math.sin(b) * r) }))
    parts.push(paint(new THREE.TubeGeometry(c, 5, 0.0085, 4), ['#b98f5c', '#a67c4a', '#c9a572'][i % 3]))
  }
  return merge(parts)
}
/** The same part for the other side of the body. */
export function mirror(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const q = g.clone()
  for (const n of ['position', 'normal']) { const a = q.attributes[n]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)) }
  const ix = q.index!
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a) }
  return q
}

// Trees: soft clusters of leaf clumps over a trunk, one geometry each.
function blob(r: number, x: number, y: number, z: number, c: string, seed: number, squash = 0.75, detail = 2) {
  const g = new THREE.IcosahedronGeometry(r, detail)
  const p = g.attributes.position
  const n = g.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / r
    const b = p.getY(i) / r
    const d = p.getZ(i) / r
    const k = 1 + 0.16 * Math.sin(a * 7 + seed) * Math.sin(b * 6 + seed * 2) + 0.13 * Math.sin(d * 11 + seed * 3) * Math.cos(a * 9)
    n.setXYZ(i, a, b, d)
    p.setXYZ(i, a * r * k, b * r * k * squash, d * r * k)
  }
  const base = new THREE.Color(c)
  paint(g, (px, py, pz) => base.clone().multiplyScalar(0.55 + 0.55 * (py / r + 0.7) * (0.8 + 0.4 * Math.abs(Math.sin(px * 5 + pz * 7)))))
  return g.translate(x, y, z)
}
const trunk = (h: number, r0: number, r1: number, c: string, bend = 0) => {
  const g = new THREE.CylinderGeometry(r1, r0, h, 7, 4).translate(0, h / 2, 0)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend * (p.getY(i) / h) ** 2)
  return paint(g, c)
}
export function leafCards(n: number, R: number, h: number, size: number, cols: string[], seed: number, squash = 0.7) {
  const r = rng(seed)
  const pos: number[] = []
  const nor: number[] = []
  const col: number[] = []
  const c = new THREE.Color()
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    const d = new THREE.Vector3(r() - 0.5, r() - 0.42, r() - 0.5).normalize()
    const q = d.clone().multiplyScalar(R * (0.72 + 0.34 * r()))
    q.y = q.y * squash + h
    a.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(size * (0.6 + r()))
    b.crossVectors(a, d).normalize().multiplyScalar(size * 0.42)
    c.set(cols[Math.floor(r() * cols.length)]).multiplyScalar(0.55 + 0.6 * (d.y + 0.5) * (0.7 + 0.5 * r()))
    for (const v of [q.clone().sub(a), q.clone().add(b), q.clone().add(a), q.clone().sub(a), q.clone().add(a), q.clone().sub(b)]) {
      pos.push(v.x, v.y, v.z)
      nor.push(d.x, d.y, d.z)
      col.push(c.r, c.g, c.b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}
const strip = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q }

export const treeKinds = {
  /** Broad crown, like the old fig trees that mark a royal site. */
  fig: () => merge([trunk(4.2, 0.42, 0.26, '#5a4531'), blob(2.6, 0, 5.4, 0, '#2c4a1c', 1), blob(1.9, 1.9, 4.9, 0.6, '#2f5120', 2), blob(2.0, -1.7, 5.0, -0.8, '#284519', 3), blob(1.7, 0.3, 4.9, 1.9, '#33561f', 4), blob(1.8, 0.2, 5.0, -1.9, '#294a1b', 5),
    leafCards(1100, 3.5, 5.3, 0.25, ['#41691f', '#30561b', '#55802b'], 3)].map(strip)),
  /** Light versions for the distance. */
  figFar: () => merge([trunk(4.2, 0.42, 0.26, '#5a4531'), blob(2.7, 0, 5.4, 0, '#2c4a1c', 1, 0.75, 1), blob(2.0, 1.8, 4.9, 0.6, '#2f5120', 2, 0.75, 1), blob(2.0, -1.7, 5.0, -0.7, '#284519', 3, 0.75, 1), leafCards(110, 3.4, 5.2, 0.5, ['#41691f', '#30561b', '#55802b'], 3)].map(strip)),
  hageniaFar: () => merge([trunk(4.6, 0.5, 0.3, '#4d3d2c', 1.1), blob(2.0, 1.4, 5.3, 0, '#2a4a22', 1, 0.6, 1), blob(1.8, -1.5, 5.0, 0.6, '#2f5226', 2, 0.6, 1), blob(1.8, 2.2, 4.9, 1.6, '#294a20', 4, 0.55, 1), leafCards(150, 3.3, 5.2, 0.46, ['#4f7a3a', '#3f6930', '#5b8442'], 8, 0.5)].map(strip)),
  eucalyptus: () => merge([trunk(9, 0.16, 0.06, '#b5a68e', 0.5), blob(1.25, 0.35, 8.2, 0, '#35522f', 7, 1.7, 1), blob(0.95, 0.75, 6.4, 0.3, '#304b2b', 8, 1.3, 1), leafCards(120, 1.6, 7.6, 0.32, ['#4f6f42', '#3f6238'], 5, 1.5)].map(strip)),
  banana: () => {
    const parts: THREE.BufferGeometry[] = [trunk(2.1, 0.13, 0.09, '#7c8a3f')]
    for (let i = 0; i < 8; i++) {
      const g = new THREE.PlaneGeometry(0.62, 2.3, 2, 5).translate(0, 1.15, 0)
      const p = g.attributes.position
      for (let k = 0; k < p.count; k++) {
        const y = p.getY(k)
        const w = Math.sin(Math.min(1, y / 2.3 + 0.08) * 3.0)
        const b = y / 2.3
        p.setXYZ(k, p.getX(k) * w, 2.0 + Math.sin(b * 2.2) * 1.05, b * 2.0 + Math.abs(p.getX(k)) * 0.35)
      }
      g.rotateY((i / 8) * 6.28 + (i % 3) * 0.2)
      g.computeVertexNormals()
      parts.push(paint(g, (_x, y) => new THREE.Color('#5c8f2c').multiplyScalar(0.55 + 0.25 * (y - 1.6))))
    }
    return merge(parts.map(strip))
  },
  /** Hagenia: gnarled, mossy, of the high Virunga forest. */
  hagenia: () => merge([trunk(4.6, 0.5, 0.3, '#4d3d2c', 1.1), trunk(3, 0.24, 0.12, '#4d3d2c', -1.2).rotateZ(0.6).translate(0.4, 2.2, 0), trunk(3, 0.22, 0.12, '#51402d', 1.2).rotateZ(-0.7).rotateY(0.8).translate(0.6, 2.4, 0),
    blob(2.0, 1.4, 5.3, 0, '#2a4a22', 1, 0.6), blob(1.7, -1.5, 5.0, 0.6, '#2f5226', 2, 0.6), blob(1.8, 2.2, 4.9, 1.6, '#294a20', 4, 0.55), blob(1.3, 0.3, 5.8, -1.4, '#33592a', 6, 0.6), leafCards(950, 3.3, 5.2, 0.24, ['#4f7a3a', '#3f6930', '#65904a'], 8, 0.5)].map(strip)),
  bamboo: () => {
    const r = rng(12)
    const parts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 9; i++) {
      const h = 5 + r() * 3
      parts.push(trunk(h, 0.05, 0.03, ['#55702a', '#637a30', '#466024'][i % 3], 0.5 + r()).rotateY(r() * 6.28).translate((r() - 0.5) * 1.3, 0, (r() - 0.5) * 1.3))
    }
    parts.push(leafCards(330, 1.9, 5.6, 0.26, ['#46702a', '#386021', '#577f33'], 14, 1.5))
    return merge(parts.map(strip))
  },
  fern: () => {
    const parts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(0.34, 1.25, 1, 5).translate(0, 0.62, 0)
      const p = g.attributes.position
      for (let k = 0; k < p.count; k++) { const b = p.getY(k) / 1.25; p.setXYZ(k, p.getX(k) * (1 - b * 0.9), Math.sin(b * 2.3) * 0.62, b * 1.05) }
      g.rotateY((i / 9) * 6.28 + (i % 2) * 0.3).computeVertexNormals()
      parts.push(paint(g, (_x, y) => new THREE.Color('#35641f').multiplyScalar(0.4 + 0.9 * y)))
    }
    return merge(parts.map(strip))
  },
  grass: () => {
    const r = rng(21)
    const pos: number[] = []
    const nor: number[] = []
    const col: number[] = []
    for (let i = 0; i < 26; i++) {
      const x = (r() - 0.5) * 0.9
      const z = (r() - 0.5) * 0.9
      const a = r() * 6.28
      const h = 0.18 + 0.3 * r()
      const w = 0.018
      const lean = 0.16 * r()
      const k = 0.7 + 0.5 * r()
      pos.push(x - Math.cos(a) * w, 0, z - Math.sin(a) * w, x + Math.cos(a) * w, 0, z + Math.sin(a) * w, x + Math.sin(a) * lean, h, z + Math.cos(a) * lean)
      for (let j = 0; j < 3; j++) nor.push(0, 1, 0)
      col.push(0.03 * k, 0.07 * k, 0.015 * k, 0.03 * k, 0.07 * k, 0.015 * k, 0.09 * k, 0.17 * k, 0.03 * k)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    return g
  },
}

/** Scatters one kind of plant over the ground. */
export function scatter(g: THREE.BufferGeometry, n: number, seed: number, place: (r: () => number) => [number, number] | null, height: (x: number, z: number) => number, size: [number, number], wind: number, shadow = false) {
  const r = rng(seed)
  const mats: THREE.Matrix4[] = []
  const cols: THREE.Color[] = []
  for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) {
    const p = place(r)
    if (!p) continue
    mats.push(mat(p[0], height(p[0], p[1]) - 0.08, p[1], r() * 6.28, size[0] + (size[1] - size[0]) * r(), (r() - 0.5) * 0.08, (r() - 0.5) * 0.08))
    const k = 0.75 + 0.5 * r()
    cols.push(new THREE.Color(k * (0.92 + 0.2 * r()), k, k * 0.9))
    i++
  }
  const m = instanced(g, vertexPaint({ rough: 0.9, wind, side: THREE.DoubleSide }), mats, cols)
  m.castShadow = shadow
  m.receiveShadow = shadow
  return m
}
