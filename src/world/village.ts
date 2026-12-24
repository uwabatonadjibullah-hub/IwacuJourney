/** The hilltop at Nyanza: baskets, intore, ingoma, and the ingoro whose door leads into the hall. */
import * as THREE from 'three'
import { inAir } from './air'
import { basketBody, basketLid, basketTexture, coil, drumGeometry, lathe, Limb, type Parts, scatter, screenTexture, strawTexture, treeKinds, vertexPaint } from './props'
import type { Terrain } from './terrain'
import { clamp, fbm2, instanced, lerp, mat, merge, mobile, paint, rng, smooth } from './util'

/** The ingoro stands here; its door faces south, toward the arriving camera. */
export const INGORO_Z = -32
export const INGORO_R = 7.6
export const DOOR = { w: 1.5, h: 2.75 }

const std = (o: THREE.MeshStandardMaterialParameters, wind = 0) => inAir(new THREE.MeshStandardMaterial(o), { wind })

export class Village {
  group = new THREE.Group()
  inside = new THREE.Group()
  /** Everything but the palace. Gone from sight once we are through its door. */
  outside = new THREE.Group()
  private limbs: Record<string, Limb> = {}
  private weave: THREE.Mesh
  private fire: THREE.PointLight
  private dancers: Array<[number, number, number]> = []
  private drummers: Array<[number, number, number]> = []
  private weavers: Array<[number, number, number]> = [[-3.0, 24.6, 1.15], [-3.5, 22.3, 0.75], [3.3, 23.4, -1.0]]

  constructor(t: Terrain, parts: Parts) {
    const h = (x: number, z: number) => t.height(x, z)
    this.ground()
    this.trees(h)
    this.palace()
    this.baskets()
    this.people(parts)
    this.fence()
    this.rugo(h)
    this.fire = new THREE.PointLight('#ff9a4a', 60, 16, 1.6)
    this.fire.position.set(1.6, 1.0, INGORO_Z + 1.5)
    this.inside.add(this.fire)
    this.group.add(this.inside, this.outside)
    this.weave = new THREE.Mesh(coil(basketBody.concat(basketLid.slice(2)), 46, new THREE.Color('#1d1310'), new THREE.Color('#b8965a')), vertexPaint({ rough: 0.7 }))
    this.weave.position.set(-1.75, 0.05, 21.6)
    this.weave.scale.setScalar(1.15)
    this.weave.castShadow = true
    this.outside.add(this.weave)
  }

  private ground() {
    // Swept earth, softening into grass at its edge.
    const g = new THREE.CircleGeometry(44, 96, 0, Math.PI * 2).rotateX(-Math.PI / 2)
    const m = inAir(new THREE.MeshStandardMaterial({ color: '#a8683f', roughness: 1, transparent: true }), {
      key: 'yard',
      extra: (s) => {
        s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', /* glsl */ `
          vec2 yp = vAirP.xz; float na = texture2D(uNoise, yp * 0.021).r, nb = texture2D(uNoise, yp * 0.13).g, nc = texture2D(uNoise, yp * 0.9).g;
          float edge = length(vec2(yp.x * 1.25, yp.y + 3.0)) + (na - 0.5) * 16.0 + (nb - 0.5) * 5.0;
          float bare = smoothstep(30.0, 21.0, edge); vec3 grass = mix(vec3(0.045, 0.10, 0.02), vec3(0.12, 0.17, 0.04), nb) * (0.6 + 0.8 * nc);
          vec3 dirt = mix(vec3(0.33, 0.15, 0.065), vec3(0.46, 0.25, 0.12), na * 0.6 + nb * 0.5) * (0.72 + 0.5 * nc);
          diffuseColor.rgb = mix(grass, dirt, bare); diffuseColor.a = smoothstep(43.0, 34.0, length(yp) + (nb - 0.5) * 6.0);`)
      },
    })
    const y = new THREE.Mesh(g, m)
    y.position.y = 0.06
    y.receiveShadow = true
    y.renderOrder = 1
    this.outside.add(y)
  }

  private trees(h: (x: number, z: number) => number) {
    const clear = (x: number, z: number) => (Math.abs(x) < 10 && z < -18 && z > -125) || Math.abs(x) < 9 + Math.max(0, z) * 0.16 && z > -10 && z < 260
    const ring = (a: number, b: number, need = 0.4) => (r: () => number): [number, number] | null => {
      const an = r() * 6.2832
      const d = Math.sqrt(lerp(a * a, b * b, r()))
      const x = Math.cos(an) * d
      const z = Math.sin(an) * d
      if (clear(x, z) || fbm2(x * 0.006 + 5, z * 0.006, 3) < need) return null
      return [x, z]
    }
    const k = mobile ? 0.4 : 1
    this.outside.add(
      scatter(treeKinds.fig(), 9, 3, (r) => { const a = 2.6 + r() * 4.2; const d = 31 + r() * 9; const x = Math.cos(a) * d; const z = Math.sin(a) * d - 6; return clear(x, z) ? null : [x, z] }, h, [1.1, 1.7], 0.012, true),
      scatter(treeKinds.figFar(), 420 * k, 33, ring(75, 900, 0.42), h, [0.7, 1.3], 0.012),
      scatter(treeKinds.eucalyptus(), 900 * k, 4, ring(60, 1500, 0.52), h, [0.9, 1.7], 0.014),
      scatter(treeKinds.banana(), 1100 * k, 5, ring(46, 700, 0.44), h, [0.9, 1.5], 0.03),
      scatter(treeKinds.grass(), 9000 * k, 6, (r) => { const a = r() * 6.2832; const d = 19 + 62 * r(); const x = Math.cos(a) * d; const z = Math.sin(a) * d; return Math.hypot(x * 1.25, z + 3) < 25 || (Math.abs(x) < 9.5 && z < -20) || (Math.abs(x) < 8 && z > 0 && z < 31) ? null : [x, z] }, h, [1.0, 2.3], 0.35),
    )
  }

  private palace() {
    const g = this.group
    const [zc, R] = [INGORO_Z, INGORO_R]
    const H = 9.4
    // Beehive outline of the royal house.
    const prof = (u: number): [number, number] => {
      const a = u * Math.PI * 0.5
      return [R * Math.pow(Math.cos(a), 0.82), H * Math.pow(Math.sin(a), 0.92) + (u > 0.93 ? (u - 0.93) * 9 : 0)]
    }
    const pts: THREE.Vector2[] = []
    for (let i = 0; i <= 40; i++) { const [x, y] = prof(i / 40); pts.push(new THREE.Vector2(Math.max(0.02, x), y)) }
    // Leave an opening for the door: the wall is a lathe with a gap, closed above the door by the porch.
    const half = Math.asin((DOOR.w * 0.5 + 0.35) / R)
    const doorTop = 3.1
    const cut = (geo: THREE.BufferGeometry) => {
      const q = geo.toNonIndexed()
      const p = q.attributes.position
      const keep: number[] = []
      for (let i = 0; i < p.count; i += 3) {
        const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3
        const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3
        const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3
        const front = cz > 0 && Math.abs(cx) < DOOR.w * 0.5 + 0.3 && cy < doorTop
        const back = cz < 0 && Math.abs(cx) < 2.0 && cy < 3.9
        if (!front && !back) keep.push(i, i + 1, i + 2)
      }
      const out = new THREE.BufferGeometry()
      for (const n of ['position', 'normal', 'uv']) {
        const a = q.attributes[n]
        const arr = new Float32Array(keep.length * a.itemSize)
        keep.forEach((k, j) => { for (let c = 0; c < a.itemSize; c++) arr[j * a.itemSize + c] = a.array[k * a.itemSize + c] })
        out.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize))
      }
      return out
    }
    void half
    const dome = new THREE.Mesh(cut(new THREE.LatheGeometry(pts, 160)), std({ map: strawTexture([26, 5]), roughness: 1 }))
    dome.position.z = zc
    dome.castShadow = dome.receiveShadow = true
    g.add(dome)
    // Thatch: thousands of straw blades lying down the curve.
    const blade = new THREE.BufferGeometry()
    blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.028, 0, 0, 0.028, 0, 0, 0.02, -0.55, 0.06, -0.028, 0, 0, 0.02, -0.55, 0.06, -0.02, -0.55, 0.06, -0.02, -0.55, 0.06, 0.02, -0.55, 0.06, 0, -1.05, 0.02], 3))
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 9 }, () => [0, 0.35, 0.94]).flat(), 3))
    const mats: THREE.Matrix4[] = []
    const cols: THREE.Color[] = []
    const r = rng(8)
    const N = mobile ? 7000 : 20000
    for (let i = 0; i < N; i++) {
      const u = 1 - Math.pow(r(), 0.7)
      const [x0, y0] = prof(u)
      const [x1, y1] = prof(Math.min(1, u + 0.01))
      const a = r() * 6.2832
      const tilt = Math.atan2(x0 - x1, y1 - y0)
      const x = Math.sin(a) * (x0 + 0.05)
      const z = Math.cos(a) * (x0 + 0.05)
      if (z > 0 && Math.abs(x) < DOOR.w * 0.5 + 0.45 && y0 < doorTop + 1.0) continue
      if (z < 0 && Math.abs(x) < 2.6 && y0 < 5) continue
      if (y0 < 0.35) continue
      mats.push(mat(x, y0 + 0.06, z + zc, a, [1, 0.7 + r() * 0.6, 1], -tilt * 0.94 - 0.06 - r() * 0.1, (r() - 0.5) * 0.3))
      const ring = Math.sin(y0 * 5.2) * 0.12
      cols.push(new THREE.Color('#c9a365').multiplyScalar(0.42 + ring + 0.6 * r()))
    }
    const thatch = instanced(blade, std({ roughness: 1, side: THREE.DoubleSide }), mats, cols)
    thatch.castShadow = false
    thatch.receiveShadow = true
    g.add(thatch)
    // Woven bands around the house, and the finial spears.
    const band = (y: number, k: number, c: string) => paint(new THREE.TorusGeometry(k, 0.09, 6, 90).rotateX(Math.PI / 2).translate(0, y, 0), c)
    const rAt = (y: number) => { for (let i = 0; i <= 200; i++) { const [x, yy] = prof(i / 200); if (yy >= y) return x } return 0 }
    const bands = [4.6, 6.1, 7.4, 8.4].map((y) => band(y, rAt(y) + 0.12, '#7a5128'))
    bands.push(paint(new THREE.ConeGeometry(0.2, 1.5, 8).translate(0, H + 1.0, 0), '#5a3a1c'), paint(new THREE.SphereGeometry(0.24, 12, 8).translate(0, H + 0.42, 0), '#8a5f30'))
    const trims = new THREE.Mesh(merge(bands), vertexPaint())
    trims.position.z = zc
    trims.castShadow = true
    g.add(trims)
    // The porch: a thatched brow on posts over the doorway.
    const zf = zc + R
    const brow: THREE.BufferGeometry[] = []
    const arch = (rad: number, tube: number, z: number, c: string) => {
      const curve = new THREE.CatmullRomCurve3([-1, -0.86, -0.5, 0, 0.5, 0.86, 1].map((k) => new THREE.Vector3(k * rad, k === -1 || k === 1 ? 0 : 1.35 + Math.sqrt(1 - k * k) * (DOOR.h - 1.05), 0)), false, 'centripetal')
      return paint(new THREE.TubeGeometry(curve, 40, tube, 8).translate(0, 0, z), c)
    }
    for (let i = 0; i < 7; i++) brow.push(arch(DOOR.w * 0.5 + 0.12 + i * 0.075, 0.085, zf + 0.5 - i * 0.16, ['#4a2d14', '#c79d59', '#1d130c', '#c79d59', '#8f3a1e', '#c79d59', '#4a2d14'][i]))
    const door = new THREE.Mesh(merge(brow), vertexPaint())
    door.castShadow = door.receiveShadow = true
    g.add(door)
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.25, 2.3, 40, 6, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 1.85, zf - 0.65), std({ map: strawTexture([5, 2], [205, 160, 92]), side: THREE.DoubleSide, roughness: 1 }))
    hood.scale.set(1, 1, 1)
    hood.castShadow = true
    g.add(hood)
    const hoodBlades = instanced(blade, std({ roughness: 1, side: THREE.DoubleSide }), Array.from({ length: 1500 }, () => {
      const a = (r() - 0.5) * 3.0
      const d = r()
      const rad = lerp(1.32, 2.05, d)
      return mat(Math.sin(a) * rad, 1.85 + Math.cos(a) * rad, zf + 0.5 - d * 2.2, 0, [1, 0.5 + r() * 0.3, 1], -1.35, 0).multiply(mat(0, 0, 0, 0, 1, 0, 0))
    }), Array.from({ length: 1500 }, () => new THREE.Color('#d6ab66').multiplyScalar(0.5 + 0.6 * r())))
    g.add(hoodBlades)

    // Inside: woven walls, tall partition screens, a hearth, then the way on into the hall.
    const inner = new THREE.Mesh(cut(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p.x * 0.965, p.y * 0.965)), 96)), std({ map: strawTexture([20, 6], [150, 104, 56]), side: THREE.BackSide, roughness: 1 }))
    inner.position.z = zc
    this.inside.add(inner)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2).translate(0, 0.075, zc), std({ map: strawTexture([5, 5], [176, 132, 74]), roughness: 1 }))
    floor.receiveShadow = true
    this.inside.add(floor)
    const scr = screenTexture([3, 1.6])
    const sm = std({ map: scr, side: THREE.DoubleSide, roughness: 0.9 })
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 3.7, 40, 1, true, s > 0 ? 0.52 : Math.PI - 0.95 + Math.PI - 0.0, 1.0).translate(0, 1.9, zc), sm)
      this.inside.add(w)
      const posts = merge([0, 1, 2].map((i) => paint(new THREE.CylinderGeometry(0.13, 0.17, 7.6 - i * 0.3, 10).translate(s * (2.5 + i * 0.35), 3.7, zc + 3 - i * 2.9), '#4b2f18')))
      this.inside.add(new THREE.Mesh(posts, vertexPaint()))
    }
    const stones = merge(Array.from({ length: 9 }, (_, i) => paint(new THREE.DodecahedronGeometry(0.17, 0).translate(1.6 + Math.cos(i * 0.7) * 0.6, 0.15, zc + 1.5 + Math.sin(i * 0.7) * 0.6), '#3a332e')))
    this.inside.add(new THREE.Mesh(stones, vertexPaint({ flat: true })))
    // Shade at the back of the room until the hall beyond is in view.
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(5, 5).translate(0, 2, zc - R + 0.6), new THREE.MeshBasicMaterial({ color: '#120a06' }))
    shade.name = 'shade'
    this.inside.add(shade)
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 9, 5).translate(1.6, 0.5, zc + 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.9, 0.5) }))
    flame.name = 'flame'
    this.inside.add(flame)
  }

  private baskets() {
    const body = lathe(basketBody)
    const lid = lathe(basketLid)
    const sets: Array<[string, string, number, Array<[number, number, number]>]> = [
      ['#1d1512', '#cdb88a', 9, [[-1.0, 23.0, 0.62], [-2.35, 23.5, 0.44], [2.3, 21.4, 0.95], [1.55, 24.2, 0.5]]],
      ['#7d2b1c', '#d2bf94', 8, [[-0.95, 20.2, 0.8], [1.35, 22.4, 0.6], [2.9, 24.6, 0.42], [-2.6, 20.2, 0.9]]],
      ['#2d5a3a', '#cbb586', 10, [[1.1, 20.3, 0.52], [-1.75, 24.4, 0.4], [3.4, 20.0, 0.7]]],
    ]
    for (const [d, l, n, at] of sets) {
      const m = std({ map: basketTexture(d, l, n), roughness: 0.8 })
      for (const g of [body, lid]) {
        const im = instanced(g, m, at.map(([x, z, s], i) => mat(x, 0.08, z, i * 1.7, s)))
        im.castShadow = im.receiveShadow = true
        this.outside.add(im)
      }
    }
    const mats = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6).rotateX(-Math.PI / 2), std({ map: screenTexture([1.2, 2]), roughness: 1 }))
    for (const s of [-1, 1]) { const m = mats.clone(); m.position.set(s * 2.35, 0.085, 22.3); m.receiveShadow = true; this.outside.add(m) }
  }

  private people(p: Parts) {
    // Two lines of intore with an aisle between them, drummers fanned out before the ingoro.
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) this.dancers.push([s * (1.75 + (i % 2) * 1.35), 13.5 - i * 2.35, s * -0.45])
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) this.dancers.push([s * (4.9 + i * 0.5), 9 - i * 4.2, s * -0.7])
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) this.drummers.push([s * (2.5 + i * 1.35), -11.4 - i * 1.0 + (i % 2) * 0.4, s * -(0.35 + i * 0.1)])
    const m = vertexPaint({ rough: 0.72 })
    const m2 = vertexPaint({ rough: 0.8, side: THREE.DoubleSide })
    const add = (k: string, geo: string, n  : number, mt = m) => { this.limbs[k] = new Limb(p[geo], mt, n); this.outside.add(this.limbs[k].mesh) }
    const D = this.dancers.length
    const U = this.drummers.length
    const W = this.weavers.length
    add('dBody', 'dancerBody', D); add('dHead', 'dancerHead', D, m2); add('dLeg', 'dancerLeg', D * 2); add('dSpear', 'armSpear', D); add('dShield', 'armShield', D)
    add('uBody', 'drummerBodyA', U); add('uHead', 'drummerHead', U); add('uArm', 'drummerArm', U * 2)
    add('wBody', 'weaverBody', W); add('wHead', 'weaverHead', W); add('wL', 'weaverArmL', W); add('wR', 'weaverArmR', W)
    const drums = instanced(drumGeometry(), vertexPaint({ rough: 0.6 }), this.drummers.map(([x, z, a]) => mat(x + Math.sin(a) * 0.62, 0.06, z + Math.cos(a) * 0.62, a)))
    drums.castShadow = drums.receiveShadow = true
    this.outside.add(drums)
  }

  private fence() {
    const g = paint(new THREE.CylinderGeometry(0.035, 0.05, 2.1, 5).translate(0, 1.0, 0), '#b08a52')
    const mats: THREE.Matrix4[] = []
    const cols: THREE.Color[] = []
    const r = rng(17)
    for (let i = 0; i < 1500; i++) {
      const a = (i / 1500) * 6.2832
      const x = Math.sin(a) * 24
      const z = Math.cos(a) * 27 - 8
      if ((z > 12 && Math.abs(x) < 7) || (z < 0 && Math.abs(x) < 8)) continue
      mats.push(mat(x, 0, z, 0, [1, 0.9 + r() * 0.25, 1], (r() - 0.5) * 0.08, (r() - 0.5) * 0.08))
      cols.push(new THREE.Color().setScalar(0.6 + 0.6 * r()))
    }
    const f = instanced(g, vertexPaint(), mats, cols)
    f.castShadow = f.receiveShadow = true
    this.outside.add(f)
  }

  /** Homesteads on the hills around. */
  private rugo(h: (x: number, z: number) => number) {
    const g = merge([paint(new THREE.CylinderGeometry(2.4, 2.5, 2, 14).translate(0, 1, 0), '#a8703f'), paint(new THREE.ConeGeometry(3.4, 2.6, 16).translate(0, 3.2, 0), '#8f744a')])
    const r = rng(23)
    const mats: THREE.Matrix4[] = []
    while (mats.length < 160) {
      const a = r() * 6.28
      const d = 130 + 1500 * r()
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      mats.push(mat(x, h(x, z) - 0.3, z, 0, 0.8 + r() * 0.5))
    }
    this.outside.add(instanced(g, vertexPaint(), mats))
  }

  update(time: number, t: number, weaveAmount: number) {
    const L = this.limbs
    const beat = time * 2.05 // drum strokes per second
    const root = new THREE.Matrix4()
    this.dancers.forEach(([x, z, a], i) => {
      const ph = beat * Math.PI + (i % 2 ? 0 : Math.PI)
      const s = Math.sin(ph)
      const hop = Math.abs(Math.sin(ph)) ** 0.8
      const big = smooth(0.2, 0.9, Math.sin(time * 0.52 + i * 0.35))
      const turn = a + Math.sin(time * 0.7 + i) * 0.28
      root.copy(mat(x + Math.sin(time * 0.6 + i) * 0.18, 0.02 + hop * (0.07 + 0.2 * big), z, turn, 1.03, 0.06 + 0.07 * s, 0.05 * Math.cos(ph)))
      L.dBody.set(i, root, 0, 0, 0)
      const wind = time * 2.05 * Math.PI * 0.5 + i * 0.4
      L.dHead.set(i, root, 0, 1.52, 0, 0.2 * Math.sin(wind * 2) + 0.12, 0.55 * Math.sin(wind), 0.22 * Math.cos(wind))
      L.dLeg.set(i * 2, root, 0.09, 0.92, 0, -0.15 - 0.85 * Math.max(0, s), 0, -0.06)
      L.dLeg.set(i * 2 + 1, root, -0.09, 0.92, 0, -0.15 - 0.85 * Math.max(0, -s), 0, 0.06)
      L.dSpear.set(i, root, 0.2, 1.41, 0, -0.5 - 0.5 * big - 0.22 * s)
      L.dShield.set(i, root, -0.2, 1.41, 0, -0.35 - 0.3 * hop - 0.6 * big, 0.2 * s, 0)
    })
    this.drummers.forEach(([x, z, a], i) => {
      const lead = i % 3 === 0 ? 2 : 1
      const ph = beat * Math.PI * lead + i * 0.12
      const s = Math.sin(ph)
      root.copy(mat(x, 0.02, z, a, 1.02, 0.03 + 0.03 * Math.abs(s), 0.03 * Math.sin(ph * 0.5)))
      L.uBody.set(i, root, 0, 0, 0)
      L.uHead.set(i, root, 0, 1.52, 0, 0.12 + 0.08 * s, 0.25 * Math.sin(time * 0.8 + i), 0.06 * s)
      const lift = (q: number) => 0.38 - 1.45 * Math.pow(clamp(q), 0.75)
      L.uArm.set(i * 2, root, 0.19, 1.41, 0, lift(s), -0.3, 0)
      L.uArm.set(i * 2 + 1, root, -0.19, 1.41, 0, lift(-s), 0.3, 0)
    })
    this.weavers.forEach(([x, z, a], i) => {
      const s = Math.sin(time * 2.2 + i * 2)
      root.copy(mat(x, 0.08, z, a, 1.05, 0.05, 0.02 * s))
      L.wBody.set(i, root, 0, 0, 0)
      L.wHead.set(i, root, 0, 0.93, 0.03, 0.28 + 0.05 * s, 0.12 * Math.sin(time * 0.5 + i))
      L.wL.set(i, root, -0.15, 0.81, 0.03, -0.35 + 0.12 * s, 0.1, 0)
      L.wR.set(i, root, 0.15, 0.81, 0.03, -0.35 - 0.16 * s, -0.1 + 0.1 * s, 0)
    })
    for (const k in L) L[k].done()
    const n = (this.weave.geometry.index?.count ?? 0) / 36
    this.weave.geometry.setDrawRange(0, Math.floor(n * clamp(weaveAmount)) * 36)
    this.fire.intensity = 55 + 14 * Math.sin(time * 11) * Math.sin(time * 7.3)
    const fl = this.inside.getObjectByName('flame')
    if (fl) fl.scale.set(1, 1 + 0.12 * Math.sin(time * 13), 1)
    const sh = this.inside.getObjectByName('shade')
    if (sh) sh.visible = t < 107
  }
}
