import * as THREE from 'three'

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** Repeatable random numbers, so the world is identical on every visit. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Smooth curve through [time, value] keys that never overshoots, so the camera never doubles back. */
export function track(keys: Array<[number, number]>) {
  const n = keys.length
  const x = keys.map((k) => k[0])
  const y = keys.map((k) => k[1])
  const d: number[] = []
  const m: number[] = new Array(n).fill(0)
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]))
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue
    const h0 = x[i] - x[i - 1]
    const h1 = x[i + 1] - x[i]
    const w1 = 2 * h1 + h0
    const w2 = h1 + 2 * h0
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
  }
  if (n > 1) {
    m[0] = d[0]
    m[n - 1] = d[n - 2]
  }
  return (t: number) => {
    if (t <= x[0]) return y[0]
    if (t >= x[n - 1]) return y[n - 1]
    let i = 0
    while (t > x[i + 1]) i++
    const h = x[i + 1] - x[i]
    const s = (t - x[i]) / h
    const s2 = s * s
    const s3 = s2 * s
    return y[i] * (2 * s3 - 3 * s2 + 1) + m[i] * h * (s3 - 2 * s2 + s) + y[i + 1] * (3 * s2 - 2 * s3) + m[i + 1] * h * (s3 - s2)
  }
}

// Value noise for building geometry on the processor.
const perm = new Uint8Array(512)
{
  const r = rng(7)
  const p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
}
export function noise2(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  let u = x - xi
  let v = y - yi
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  const h = (a: number, b: number) => perm[perm[a & 255] + (b & 255)] / 255
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v)
}
export function fbm2(x: number, y: number, oct = 4): number {
  let s = 0
  let a = 0.5
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x, y)
    x = x * 2.03 + 17.7
    y = y * 2.03 + 9.2
    a *= 0.5
  }
  return s
}

/** One tiling noise texture shared by clouds, nebulae, ground and mist. R soft noise, G finer, B cells, A grain. */
export const noiseTexture = (() => {
  const N = 256
  const r = rng(11)
  const data = new Uint8Array(N * N * 4)
  const grid = (cells: number) => {
    const g = Float32Array.from({ length: cells * cells }, () => r())
    return (x: number, y: number) => {
      const fx = (x / N) * cells
      const fy = (y / N) * cells
      const x0 = Math.floor(fx)
      const y0 = Math.floor(fy)
      let u = fx - x0
      let v = fy - y0
      u = u * u * u * (u * (u * 6 - 15) + 10)
      v = v * v * v * (v * (v * 6 - 15) + 10)
      const q = (a: number, b: number) => g[(b % cells) * cells + (a % cells)]
      return lerp(lerp(q(x0, y0), q(x0 + 1, y0), u), lerp(q(x0, y0 + 1), q(x0 + 1, y0 + 1), u), v)
    }
  }
  const low = [4, 8, 16, 32, 64].map(grid)
  const high = [16, 32, 64, 128].map(grid)
  const pts = Array.from({ length: 64 }, (_, i) => [((i % 8) + r()) * 32, (Math.floor(i / 8) + r()) * 32])
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let a = 0
      let b = 0
      low.forEach((f, i) => (a += f(x, y) * 0.5 ** (i + 1)))
      high.forEach((f, i) => (b += f(x, y) * 0.5 ** (i + 1)))
      let m = 1e9
      for (const [px, py] of pts) {
        let dx = Math.abs(px - x)
        let dy = Math.abs(py - y)
        if (dx > 128) dx = 256 - dx
        if (dy > 128) dy = 256 - dy
        m = Math.min(m, dx * dx + dy * dy)
      }
      const o = (y * N + x) * 4
      data[o] = clamp((a / 0.97 - 0.5) * 1.7 + 0.5) * 255
      data[o + 1] = clamp((b / 0.94 - 0.5) * 1.7 + 0.5) * 255
      data[o + 2] = clamp(1 - Math.sqrt(m) / 30) * 255
      data[o + 3] = r() * 255
    }
  const t = new THREE.DataTexture(data, N, N)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
})()

const texLoader = new THREE.TextureLoader()
export const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px), (pointer: coarse)').matches

/** Loads a picture for the 3D world. Phones get a half size copy to save memory. */
export function loadColour(url: string, srgb = true): THREE.Texture {
  const t = texLoader.load(url, (tx) => {
    const im = tx.image as HTMLImageElement
    if (mobile && im.width > 1024) {
      const c = document.createElement('canvas')
      c.width = im.width / 2
      c.height = im.height / 2
      c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height)
      tx.image = c as unknown as HTMLImageElement
      tx.needsUpdate = true
    }
  })
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = 8
  return t
}

export interface Raster { box: number[]; n: number; h: Float32Array }
/** Reads a baked elevation picture back into metres. */
export async function loadHeights(name: string, box: number[]): Promise<Raster> {
  const blob = await (await fetch(`/earth/${name}Height.png`)).blob()
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const c = document.createElement('canvas')
  c.width = bmp.width
  c.height = bmp.height
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(bmp, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height).data
  const h = new Float32Array(c.width * c.height)
  for (let i = 0; i < h.length; i++) h[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 8
  return { box, n: c.width, h }
}
export function sampleRaster(r: Raster, lon: number, lat: number): number {
  const [w, s, e, n] = r.box
  const N = r.n - 1
  const x = clamp((lon - w) / (e - w)) * N
  const y = clamp((n - lat) / (n - s)) * N
  const i = Math.min(N - 1, Math.floor(x))
  const j = Math.min(N - 1, Math.floor(y))
  const o = j * r.n + i
  return lerp(lerp(r.h[o], r.h[o + 1], x - i), lerp(r.h[o + r.n], r.h[o + r.n + 1], x - i), y - j)
}

/** Merges plain geometries that share the same attributes into one, to keep draw calls low. */
export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g))
  const out = new THREE.BufferGeometry()
  for (const name of Object.keys(parts[0].attributes)) {
    const size = parts[0].attributes[name].itemSize
    const arr = new Float32Array(parts.reduce((s, g) => s + g.attributes[name].count * size, 0))
    let o = 0
    for (const g of parts) {
      arr.set(g.attributes[name].array as Float32Array, o)
      o += g.attributes[name].count * size
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size))
  }
  return out
}
/** Gives a geometry one flat colour, or a colour by position. */
export function paint(g: THREE.BufferGeometry, c: string | ((x: number, y: number, z: number) => THREE.Color)): THREE.BufferGeometry {
  const p = g.attributes.position
  const a = new Float32Array(p.count * 3)
  const flat = typeof c === 'string' ? new THREE.Color(c) : null
  for (let i = 0; i < p.count; i++) (flat ?? (c as (x: number, y: number, z: number) => THREE.Color)(p.getX(i), p.getY(i), p.getZ(i))).toArray(a, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}
const M = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const E = new THREE.Euler()
const P = new THREE.Vector3()
const S = new THREE.Vector3()
export function mat(x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1, rx = 0, rz = 0): THREE.Matrix4 {
  if (typeof s === 'number') S.setScalar(s)
  else S.set(...s)
  return M.clone().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S)
}
export function instanced(g: THREE.BufferGeometry, m: THREE.Material, mats: THREE.Matrix4[], colours?: THREE.Color[]): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(g, m, Math.max(1, mats.length))
  mats.forEach((x, i) => im.setMatrixAt(i, x))
  colours?.forEach((c, i) => im.setColorAt(i, c))
  im.count = mats.length
  im.frustumCulled = false
  return im
}
