/** The hilltop at Nyanza: baskets, intore, ingoma, and the ingoro whose door leads into the hall. */
import * as THREE from 'three'
import { inAir } from './air'
import { Dancers, headSkin, type Place } from './dancers'
import { fence, house, INGORO_R, INGORO_Z, lining, terrace } from './palace'
import { basketBody, basketLid, basketTexture, coil, lathe, Limb, type Parts, scatter, screenTexture, strawTexture, treeKinds, vertexPaint } from './props'
import type { Terrain } from './terrain'
import { clamp, fbm2, instanced, lerp, mat, merge, mobile, paint, rng } from './util'

const std = (o: THREE.MeshStandardMaterialParameters, wind = 0) => inAir(new THREE.MeshStandardMaterial(o), { wind })

export class Village {
  group = new THREE.Group()
  inside = new THREE.Group()
  /** Everything but the palace. Gone from sight once we are through its door. */
  outside = new THREE.Group()
  private limbs: Record<string, Limb> = {}
  private weave: THREE.Mesh
  private fire: THREE.PointLight
  private troupe!: Dancers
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
    const zc = INGORO_Z
    const h = house({ inside: this.inside })
    h.position.z = zc
    this.group.add(h, terrace(zc + INGORO_R + 0.9))
    // Two smaller houses in the back court.
    for (const k of [-1, 1]) {
      const q = house({ seed: 3 + k, detail: 0.5 })
      q.scale.setScalar(0.52)
      q.position.set(k * 13.5, 0, zc - 15)
      q.rotation.y = -k * 0.3
      this.outside.add(q)
    }
    // Inside: woven walls, tall partition screens, a hearth, then the way on into the hall.
    const inner = new THREE.Mesh(lining(), std({ map: strawTexture([20, 6], [150, 104, 56]), side: THREE.DoubleSide, roughness: 1 }))
    inner.position.z = zc
    this.inside.add(inner)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(INGORO_R - 0.3, 48).rotateX(-Math.PI / 2).translate(0, 0.21, zc), std({ map: strawTexture([5, 5], [176, 132, 74]), roughness: 1 }))
    floor.receiveShadow = true
    this.inside.add(floor)
    const sm = std({ map: screenTexture([3, 1.6]), side: THREE.DoubleSide, roughness: 0.9 })
    for (const s of [-1, 1]) {
      this.inside.add(new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 3.3, 40, 1, true, s > 0 ? 0.52 : Math.PI - 0.95 + Math.PI, 1.0).translate(0, 1.8, zc), sm))
      const posts = merge([0, 1, 2].map((i) => paint(new THREE.CylinderGeometry(0.13, 0.17, 5.2, 10).translate(s * (2.5 + i * 0.2), 2.6, zc + 3 - i * 2.9), '#4b2f18')))
      this.inside.add(new THREE.Mesh(posts, vertexPaint()))
    }
    const stones = merge(Array.from({ length: 9 }, (_, i) => paint(new THREE.DodecahedronGeometry(0.17, 0).translate(1.6 + Math.cos(i * 0.7) * 0.6, 0.28, zc + 1.5 + Math.sin(i * 0.7) * 0.6), '#3a332e')))
    this.inside.add(new THREE.Mesh(stones, vertexPaint({ flat: true })))
    // Shade at the back of the room until the hall beyond is in view.
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.4).translate(0, 2.1, zc - INGORO_R + 1.0), new THREE.MeshBasicMaterial({ color: '#120a06' }))
    shade.name = 'shade'
    this.inside.add(shade)
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 9, 5).translate(1.6, 0.62, zc + 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.9, 0.5) }))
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
    // Women and men dance together in the front rows, the intore behind them, and the drums before the ingoro.
    const who: Place[] = []
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const z = 13 - i * 3.3
        const pair: Array<'woman' | 'man'> = (i + (s > 0 ? 1 : 0)) % 2 ? ['man', 'woman'] : ['woman', 'man']
        pair.forEach((kind, k) => who.push({ kind, x: s * (2.15 + k * 2.1 + (i % 2) * 0.35), z: z - k * 0.7, face: s * -(0.2 + k * 0.12) }))
      }
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) who.push({ kind: 'intore', x: s * (2.2 + k * 2.2 + (i % 2) * 0.5), z: 2.6 - i * 2.8 - k * 0.6, face: s * -(0.22 + k * 0.12) })
      for (let i = 0; i < 4; i++) who.push({ kind: 'drummer', x: s * (2.7 + i * 1.45), z: -12.4 - i * 1.0 + (i % 2) * 0.4, face: s * -(0.3 + i * 0.1) })
    }
    this.troupe = new Dancers(who, p, 0.06)
    this.outside.add(this.troupe.group)
    const m = vertexPaint({ rough: 0.72 })
    const W = this.weavers.length
    const add = (k: string, geo: string, mt: THREE.Material = m) => { this.limbs[k] = new Limb(p[geo], mt, W); this.outside.add(this.limbs[k].mesh) }
    add('wBody', 'weaverBody'); add('wHead', 'headWoman', headSkin()); add('wL', 'weaverArmL'); add('wR', 'weaverArmR')
  }

  private fence() {
    // High reed screens join the sides of the house, hold the yard, and close the court behind.
    const z = INGORO_Z
    const side = (s: number): Array<Array<[number, number]>> => [
      [[s * 7.1, z + 2.6], [s * 13, z + 6], [s * 20, z + 14], [s * 24, z + 28], [s * 23, z + 42], [s * 17, z + 52], [s * 9.5, z + 56]],
      [[s * 7.1, z - 2.6], [s * 15, z - 5], [s * 21, z - 11], [s * 21, z - 20], [s * 13, z - 25], [s * 4, z - 26]],
    ]
    this.outside.add(fence([...side(1), ...side(-1)]))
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
    const root = new THREE.Matrix4()
    if (t < 110) this.troupe.update(time)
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
