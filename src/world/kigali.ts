/** Kigali at golden hour, on its real hills: the Convention Centre, BK Arena, Amahoro Stadium and the city around them. */
import * as THREE from 'three'
import { inAir } from './air'
import { arena, convention, lampPosts, palm, sportsPark, stadium, towers } from './landmarks'
import { scatter, treeKinds, vertexPaint } from './props'
import type { Terrain } from './terrain'
import { fbm2, instanced, lerp, mat, merge, mobile, paint, rng, track } from './util'

export const ARENA: [number, number] = [1330, -170]
export const STADIUM: [number, number] = [1560, 40]
/** The levelled ground the two share. */
export const PARK = { x: 1445, z: -65, flat: 480, ease: 820 }
const TOWERS: Array<[number, number]> = [[540, -170], [455, -215], [640, -215], [385, -285], [745, -140], [600, 265], [470, 320], [720, 235]]

/** Where the main road runs between the Convention Centre and the stadium. */
const roadZ = track([[240, 243], [420, 120], [700, 60], [1000, 90], [1130, 262]])

export class Kigali {
  group = new THREE.Group()
  private cars: THREE.InstancedMesh
  private routes: Array<{ c: THREE.CatmullRomCurve3; s: number; o: number; d: number }> = []

  constructor(t: Terrain) {
    const h = (x: number, z: number) => t.height(x, z)
    const centre = convention()
    centre.position.y = h(0, 0) + 0.8
    const y = h(PARK.x, PARK.z) + 1.4
    const [s, a, park] = [stadium(), arena(), sportsPark(STADIUM, ARENA)]
    s.position.set(STADIUM[0], y + 0.4, STADIUM[1])
    a.position.set(ARENA[0], y + 0.4, ARENA[1])
    // Its name faces the road, and the way the camera comes in.
    a.rotation.y = -0.75
    park.position.y = y
    this.group.add(centre, s, a, park, towers(TOWERS, h))
    this.city(h)
    this.cars = this.roads(h)
  }

  private city(h: (x: number, z: number) => number) {
    const r = rng(77)
    const free = (x: number, z: number) => (Math.abs(x + 20) > 262 || Math.abs(z) > 262) && (Math.abs(x - PARK.x) > 335 || Math.abs(z - PARK.z) > 355) && TOWERS.every(([a, b]) => Math.hypot(x - a, z - b) > 48) && (x < 240 || x > 1130 || Math.abs(z - roadZ(x)) > 30)
    // Homes with warm tiled roofs, thick on the slopes.
    const home = merge([paint(new THREE.BoxGeometry(1, 0.55, 0.8).translate(0, 0.1, 0), '#b88f69'), paint(new THREE.ConeGeometry(0.86, 0.42, 4).rotateY(Math.PI / 4).scale(1, 1, 0.82).translate(0, 0.58, 0), '#a26a55')])
    const hm: THREE.Matrix4[] = []
    const hc: THREE.Color[] = []
    const want = mobile ? 8000 : 30000
    for (let i = 0; i < want * 3 && hm.length < want; i++) {
      const wide = r() < 0.3
      const x = wide ? lerp(-3600, 5600, r()) : lerp(-900, 2700, r())
      const z = wide ? lerp(-3600, 3200, r()) : lerp(-1100, 1000, r())
      if (!free(x, z) || fbm2(x * 0.0016 + 3, z * 0.0016 + 8, 3) < (wide ? 0.3 : 0.12) + r() * 0.14) continue
      const s = 8 + r() * 8
      hm.push(mat(x, h(x, z) + 0.6, z, Math.round(r() * 4) * 0.785 + r() * 0.2, [s, s * 0.75, s]))
      hc.push(new THREE.Color().setHSL(0.02 + r() * 0.08, 0.35 * r(), 0.3 + 0.42 * r()))
    }
    this.group.add(instanced(home, vertexPaint({ rough: 0.8 }), hm, hc))
    // Offices and towers, windows lit as the light goes.
    const tm: THREE.Matrix4[] = []
    const tc: THREE.Color[] = []
    const centres: Array<[number, number, number, number]> = [[-1500, -520, 620, 95], [470, -330, 330, 46], [560, 330, 360, 40], [-300, 330, 260, 34], [1900, -420, 330, 36]]
    for (let i = 0; i < 900; i++) {
      const [cx, cz, sp, H] = centres[Math.floor(r() * r() * centres.length)]
      const a = r() * 6.28
      const d = Math.sqrt(r()) * sp
      const x = cx + Math.cos(a) * d
      const z = cz + Math.sin(a) * d
      if (!free(x, z)) continue
      const hh = H * (0.25 + 0.9 * r() ** 2.2) * (1.15 - (d / sp) * 0.6)
      tm.push(mat(x, h(x, z) - 3, z, r() < 0.7 ? 0.2 : 0.9, [16 + r() * 20, hh + 6, 14 + r() * 18]))
      tc.push(new THREE.Color().setHSL(0.08 + 0.5 * (r() < 0.35 ? 1 : 0), 0.18, 0.24 + 0.26 * r()))
    }
    const glass = inAir(new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1, vertexColors: false }), {
      key: 'tower',
      extra: (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBox; varying vec3 vSize; varying float vSeed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vBox = position * vSize; vSeed = instanceMatrix[3].x;')
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBox; varying vec3 vSize; varying float vSeed;')
          .replace('#include <emissivemap_fragment>', /* glsl */ `
            vec2 wq = vec2(abs(abs(vBox.x) - vSize.x * 0.5) < 0.05 ? vBox.z : vBox.x, vBox.y) / vec2(3.1, 3.4); vec2 wi = floor(wq), wf = fract(wq); float px = max(fwidth(wq.x), fwidth(wq.y));
            float win = smoothstep(0.12, 0.2, wf.x) * smoothstep(0.88, 0.8, wf.x) * smoothstep(0.2, 0.28, wf.y) * smoothstep(0.86, 0.78, wf.y) * (abs(vBox.y - vSize.y) < 0.05 ? 0.0 : 1.0); win = mix(win, 0.42, smoothstep(0.4, 1.2, px));
            float on = step(0.52, fract(sin(dot(wi, vec2(12.9, 78.2)) + vSeed) * 43758.5)); on = mix(on, 0.45, smoothstep(0.4, 1.2, px));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.07, 0.10), win); totalEmissiveRadiance += vec3(1.0, 0.62, 0.26) * win * on * 0.9;`)
      },
    })
    const towers = instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), glass, tm, tc)
    towers.castShadow = true
    this.group.add(towers)
    this.group.add(scatter(treeKinds.figFar(), mobile ? 1300 : 5200, 6, (q) => { const x = lerp(-1500, 3000, q()); const z = lerp(-1500, 1500, q()); return free(x, z) && fbm2(x * 0.004, z * 0.004, 3) > 0.2 ? [x, z] : null }, h, [0.7, 1.5], 0.01))
  }

  private roads(h: (x: number, z: number) => number) {
    const lines: Array<Array<[number, number]>> = [
      [[-2400, -300], [-1500, -100], [-700, 160], [-300, 290], [40, 300], [250, 240], [420, 120], [700, 60], [1000, 90], [1110, 260], [1300, 330], [1800, 330], [2500, 160], [3600, 260]],
      [[-60, -1700], [-160, -900], [-275, -360], [-285, 60], [-240, 420], [40, 900], [100, 1700]],
      [[420, 120], [330, -120], [330, -380], [560, -760], [900, -1300]],
      [[1110, 260], [1180, 520], [1420, 900], [1500, 1600]],
    ]
    const strips: THREE.BufferGeometry[] = []
    for (const l of lines) {
      const c = new THREE.CatmullRomCurve3(l.map(([x, z]) => new THREE.Vector3(x, 0, z)))
      const len = c.getLength()
      const n = Math.round(len / 14)
      const pos: number[] = []
      const idx: number[] = []
      for (let i = 0; i <= n; i++) {
        const p = c.getPointAt(i / n)
        const q = c.getTangentAt(i / n)
        for (const s of [-1, 1]) { const x = p.x - q.z * 9 * s; const z = p.z + q.x * 9 * s; pos.push(x, Math.max(h(x, z), h(p.x, p.z)) + 1.6, z) }
        if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setIndex(idx)
      g.computeVertexNormals()
      strips.push(paint(g, '#4a4440'))
      const steps = Math.round(len / 40)
      const pts = Array.from({ length: steps + 1 }, (_, i) => { const p = c.getPointAt(i / steps); return new THREE.Vector3(p.x, h(p.x, p.z) + 3, p.z) })
      const lifted = new THREE.CatmullRomCurve3(pts)
      const cars = Math.round(len / 26)
      for (let i = 0; i < cars; i++) this.routes.push({ c: lifted, s: 15 / len, o: i / cars + 0.003 * Math.sin(i * 7), d: i % 2 ? 1 : -1 })
    }
    const road = new THREE.Mesh(merge(strips), vertexPaint({ side: THREE.DoubleSide }))
    this.group.add(road)
    // The boulevard: palms down the middle, lamps on both sides, red earth at the edges.
    const main = new THREE.CatmullRomCurve3(lines[0].map(([x, z]) => new THREE.Vector3(x, 0, z)))
    const L = main.getLength()
    const palms: THREE.Matrix4[] = []
    const lamps: Array<[number, number]> = []
    const r = rng(31)
    for (let d = 0; d < L; d += 13) {
      const p = main.getPointAt(d / L)
      const q = main.getTangentAt(d / L)
      if (p.x < -500 || p.x > 1900) continue
      palms.push(mat(p.x, h(p.x, p.z) + 1.4, p.z, r() * 6, 1.05 + r() * 0.4))
      if (Math.round(d / 13) % 2) for (const s of [-1, 1]) lamps.push([p.x - q.z * 11 * s, p.z + q.x * 11 * s])
    }
    const pm = instanced(palm(), vertexPaint({ side: THREE.DoubleSide }), palms)
    pm.castShadow = true
    this.group.add(pm, lampPosts(lamps, 9, (x, z) => h(x, z) + 1))
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial(), this.routes.length)
    m.frustumCulled = false
    this.routes.forEach((q, i) => m.setColorAt(i, q.d > 0 ? new THREE.Color(5, 4.1, 2.6) : new THREE.Color(4.5, 0.35, 0.12)))
    this.group.add(m)
    return m
  }

  update(time: number) {
    const p = new THREE.Vector3()
    const q = new THREE.Vector3()
    this.routes.forEach((r, i) => {
      const u = (((r.o + r.d * r.s * time) % 1) + 1) % 1
      r.c.getPoint(u, p)
      r.c.getTangent(u, q)
      this.cars.setMatrixAt(i, mat(p.x - q.z * 4 * r.d, p.y, p.z + q.x * 4 * r.d, 0, 1.1))
    })
    this.cars.instanceMatrix.needsUpdate = true
  }
}
