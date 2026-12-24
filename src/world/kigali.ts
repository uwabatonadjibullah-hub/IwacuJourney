/** Kigali at golden hour, on its real hills: the Convention Centre, BK Arena, Amahoro Stadium and the city around them. */
import * as THREE from 'three'
import { air, inAir } from './air'
import { scatter, treeKinds, vertexPaint } from './props'
import type { Terrain } from './terrain'
import { fbm2, instanced, lerp, mat, merge, mobile, paint, rng } from './util'

const std = (o: THREE.MeshStandardMaterialParameters) => inAir(new THREE.MeshStandardMaterial(o))
export const ARENA: [number, number] = [1500, -190]
export const STADIUM: [number, number] = [1420, 190]

export class Kigali {
  group = new THREE.Group()
  private cars: THREE.InstancedMesh
  private routes: Array<{ c: THREE.CatmullRomCurve3; s: number; o: number; d: number }> = []
  private dome: THREE.ShaderMaterial

  constructor(t: Terrain) {
    const h = (x: number, z: number) => t.height(x, z)
    this.dome = this.convention()
    this.arena(h)
    this.stadium(h)
    this.city(h)
    // Gardens around the Convention Centre.
    this.group.add(scatter(treeKinds.fig(), 60, 8, (q) => { const a = q() * 6.28; const d = 98 + 22 * q(); return [Math.cos(a) * d, Math.sin(a) * d] }, h, [0.9, 1.5], 0.01, true))
    this.cars = this.roads(h)
  }

  private convention() {
    const g = new THREE.Group()
    const R = 44
    // Glass drum under a dome wrapped in a rising spiral of light.
    const ds = new THREE.ShaderMaterial({
      uniforms: { uTime: air.uTime, uSun: air.uSun },
      vertexShader: 'varying vec3 vO, vN, vW; void main(){ vO = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uTime; uniform vec3 uSun; varying vec3 vO, vN, vW;
        void main(){ float a = atan(vO.z, vO.x) / 6.2832; float y = vO.y / 50.0; float sp = fract(a * 6.0 + y * 3.2); float sp2 = fract(-a * 6.0 + y * 3.2);
          float w = fwidth(y) * 3.0 + 0.012; float rib = 1.0 - smoothstep(0.05, 0.05 + w, min(abs(sp - 0.5), 1.0)) ; float rib2 = 1.0 - smoothstep(0.03, 0.03 + w, abs(sp2 - 0.5)); float ring = 1.0 - smoothstep(0.10, 0.10 + w * 4.0, abs(fract(y * 13.0) - 0.5) * 2.0 - 0.0);
          vec3 v = normalize(vW - cameraPosition); vec3 n = normalize(vN); float f = pow(1.0 - max(dot(-v, n), 0.0), 3.0); vec3 r = reflect(v, n);
          vec3 sky = mix(vec3(1.0, 0.52, 0.22), vec3(0.22, 0.34, 0.55), smoothstep(-0.05, 0.6, r.y)); vec3 c = vec3(0.05, 0.06, 0.07) + sky * (0.18 + 0.7 * f) + vec3(1.0, 0.62, 0.3) * pow(max(dot(r, uSun), 0.0), 60.0) * 8.0;
          c += vec3(1.0, 0.66, 0.32) * 0.35 * (0.5 + 0.5 * ring);
          float run = 0.55 + 0.45 * sin(uTime * 1.1 - y * 9.0 + a * 12.0);
          vec3 flag = y < 0.36 ? vec3(0.05, 0.75, 0.25) : y < 0.62 ? vec3(1.0, 0.72, 0.03) : vec3(0.05, 0.5, 1.0);
          c = mix(c, vec3(0.62, 0.58, 0.52), rib2 * 0.6); c = mix(c, flag * (1.4 + 2.2 * run), rib);
          gl_FragColor = vec4(c, 1.0); }`,
    })
    const pts = Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 0.5; return new THREE.Vector2(Math.max(0.1, Math.pow(Math.cos(a), 0.8) * R), Math.sin(a) * 50) })
    const d = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), ds)
    d.position.y = 11
    const parts = [paint(new THREE.CylinderGeometry(R + 2, R + 4, 11, 72).translate(0, 5.5, 0), '#a5937c'), paint(new THREE.CylinderGeometry(R + 8, R + 8, 1.4, 72).translate(0, 11, 0), '#e8ddcb'), paint(new THREE.CylinderGeometry(5, 7, 5, 24).translate(0, 62, 0), '#e8ddcb')]
    for (let i = 0; i < 36; i++) { const a = (i / 36) * 6.2832; parts.push(paint(new THREE.CylinderGeometry(0.6, 0.6, 11, 6).translate(Math.cos(a) * (R + 7), 5.5, Math.sin(a) * (R + 7)), '#efe6d6')) }
    // The long curved hotel beside it.
    const hotel: THREE.BufferGeometry[] = []
    for (let i = 0; i < 26; i++) {
      const a = -1.0 + i * 0.07
      const x = Math.cos(a) * 112
      const z = Math.sin(a) * 112 - 26
      for (let f = 0; f < 6; f++) hotel.push(paint(new THREE.BoxGeometry(8, 3.4, 15).rotateY(-a).translate(x, 3 + f * 4.6, z), '#31475a'), paint(new THREE.BoxGeometry(8.6, 1.1, 17).rotateY(-a).translate(x, 5.2 + f * 4.6, z), '#b7a88f'))
    }
    const solid = new THREE.Mesh(merge([...parts, ...hotel]), vertexPaint({ rough: 0.5 }))
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(104, 118, 3, 72).translate(0, -1.3, 0), std({ color: '#8d8a72', roughness: 1 }))
    const lawn = new THREE.Mesh(new THREE.RingGeometry(62, 96, 72).rotateX(-Math.PI / 2).translate(0, 0.35, 0), std({ color: '#3f6b2a', roughness: 1 }))
    solid.castShadow = d.castShadow = true
    solid.receiveShadow = plaza.receiveShadow = lawn.receiveShadow = true
    g.add(d, solid, plaza, lawn)
    this.group.add(g)
    return ds
  }

  private arena(h: (x: number, z: number) => number) {
    const [x, z] = ARENA
    const y = h(x, z)
    const g = new THREE.Group()
    // A faceted roof in the colours of the hills, rising in folded petals.
    const N = 40
    const pos: number[] = []
    const col: number[] = []
    const c = new THREE.Color()
    const pal = ['#1f7a48', '#2a9d8f', '#e7b126', '#1c77b8', '#f0ead8']
    const pt = (i: number, k: number) => {
      const a = (i / N) * 6.2832
      const r = [82, 90, 70, 38, 0.1][k]
      const yy = [2, 20, 37, 46, 49][k] + (k === 1 || k === 2 ? (i % 2 ? 3.5 : -1.5) : 0)
      return new THREE.Vector3(Math.cos(a) * r * 1.16, yy, Math.sin(a) * r * 0.92)
    }
    for (let i = 0; i < N; i++)
      for (let k = 0; k < 4; k++) {
        const a = pt(i, k)
        const b = pt((i + 1) % N, k)
        const d = pt(i, k + 1)
        const e = pt((i + 1) % N, k + 1)
        for (const [tri, q] of [[[a, d, b], 0], [[b, d, e], 1]] as Array<[THREE.Vector3[], number]>) {
          c.set(k === 0 ? '#e9e2d0' : pal[(i * 3 + k * 2 + q) % 5])
          for (const v of tri) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b) }
        }
      }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, vertexPaint({ rough: 0.6, metal: 0.05, side: THREE.DoubleSide }))
    const band = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 90).rotateX(Math.PI / 2).scale(98, 160, 78).translate(0, 9, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.1, 0.8) }))
    const base = new THREE.Mesh(new THREE.CylinderGeometry(118, 128, 26, 64).translate(0, -12, 0), std({ color: '#a9a08c', roughness: 1 }))
    m.castShadow = true
    base.receiveShadow = true
    g.add(m, band, base)
    g.position.set(x, y, z)
    this.group.add(g)
  }

  private stadium(h: (x: number, z: number) => number) {
    const [x, z] = STADIUM
    const g = new THREE.Group()
    const [rx, rz] = [135, 104]
    const ring = (r0: number, y0: number, r1: number, y1: number, c: string, n = 96) => {
      const p: number[] = []
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832
        const b = ((i + 1) / n) * 6.2832
        const v = (an: number, r: number, y: number) => [Math.cos(an) * rx * r, y, Math.sin(an) * rz * r]
        p.push(...v(a, r0, y0), ...v(a, r1, y1), ...v(b, r0, y0), ...v(b, r0, y0), ...v(a, r1, y1), ...v(b, r1, y1))
      }
      const q = new THREE.BufferGeometry()
      q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      q.computeVertexNormals()
      return paint(q, c)
    }
    const seats: THREE.BufferGeometry[] = []
    const cs = ['#1f7a48', '#e7b126', '#1c77b8', '#1f7a48', '#e7b126', '#1c77b8', '#efe8d8']
    for (let k = 0; k < 14; k++) {
      const u = k / 14
      const r = 0.52 + 0.4 * u
      seats.push(ring(r, 2 + u * 33, r, 4 + u * 33, '#b9b2a2'), ring(r, 4 + u * 33, r + 0.029, 4.3 + u * 33, cs[Math.floor(k / 2)]))
    }
    seats.push(ring(0.93, 37, 1.02, 40, '#e9e2d2'), ring(1.02, 40, 1.0, 0, '#9a9080'), ring(1.07, 45, 0.7, 52, '#c9c1b0'), ring(0.7, 51.4, 1.07, 44.4, '#a9a397'))
    for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.2832; seats.push(paint(new THREE.CylinderGeometry(1, 1.2, 47, 5).translate(Math.cos(a) * rx * 1.05, 22, Math.sin(a) * rz * 1.05), '#b3a994').deleteAttribute('uv')) }
    const m = new THREE.Mesh(merge(seats.map((q) => { const n = q.index ? q.toNonIndexed() : q; n.deleteAttribute('uv'); return n })), vertexPaint({ rough: 0.6, side: THREE.DoubleSide }))
    m.castShadow = m.receiveShadow = true
    const pitch = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2).scale(rx * 0.53, 1, rz * 0.53).translate(0, 2.2, 0), std({ color: '#9a4a2c', roughness: 1 }))
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(98, 62, 14, 1).rotateX(-Math.PI / 2).translate(0, 2.6, 0), new THREE.MeshStandardMaterial({ color: '#4c9a34', roughness: 1, emissive: '#2c5a1a', emissiveIntensity: 0.5 }))
    const lights = new THREE.Mesh(new THREE.TorusGeometry(1, 0.008, 5, 90).rotateX(Math.PI / 2).scale(rx * 0.71, 150, rz * 0.71).translate(0, 51, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.4, 3.4) }))
    const base = new THREE.Mesh(new THREE.CylinderGeometry(152, 165, 26, 64).translate(0, -12, 0), std({ color: '#a9a08c', roughness: 1 }))
    g.add(m, pitch, grass, lights, base)
    g.position.set(x, h(x, z), z)
    this.group.add(g)
  }

  private city(h: (x: number, z: number) => number) {
    const r = rng(77)
    const free = (x: number, z: number) => Math.hypot(x, z) > 128 && Math.hypot(x - ARENA[0], z - ARENA[1]) > 150 && Math.hypot(x - STADIUM[0], z - STADIUM[1]) > 180
    // Homes with warm tiled roofs, thick on the slopes.
    const home = merge([paint(new THREE.BoxGeometry(1, 0.55, 0.8).translate(0, 0.1, 0), '#b88f69'), paint(new THREE.ConeGeometry(0.86, 0.42, 4).rotateY(Math.PI / 4).scale(1, 1, 0.82).translate(0, 0.58, 0), '#a8452a')])
    const hm: THREE.Matrix4[] = []
    const hc: THREE.Color[] = []
    const want = mobile ? 6500 : 24000
    for (let i = 0; i < want * 3 && hm.length < want; i++) {
      const wide = r() < 0.3
      const x = wide ? lerp(-3600, 5600, r()) : lerp(-900, 2700, r())
      const z = wide ? lerp(-3600, 3200, r()) : lerp(-1100, 1000, r())
      if (!free(x, z) || fbm2(x * 0.0016 + 3, z * 0.0016 + 8, 3) < (wide ? 0.3 : 0.12) + r() * 0.14) continue
      const s = 12 + r() * 11
      hm.push(mat(x, h(x, z) + 0.6, z, Math.round(r() * 4) * 0.785 + r() * 0.2, [s, s * 0.75, s]))
      hc.push(new THREE.Color().setHSL(0.05 + r() * 0.06, 0.25 * r(), 0.3 + 0.3 * r()))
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
    this.group.add(scatter(treeKinds.figFar(), mobile ? 700 : 2200, 6, (q) => { const x = lerp(-1500, 3000, q()); const z = lerp(-1500, 1500, q()); return free(x, z) && fbm2(x * 0.004, z * 0.004, 3) > 0.34 ? [x, z] : null }, h, [0.9, 1.9], 0.01))
  }

  private roads(h: (x: number, z: number) => number) {
    const lines: Array<Array<[number, number]>> = [
      [[-2400, -300], [-1500, -100], [-700, 120], [-230, 215], [60, 225], [330, 150], [700, 60], [1100, 10], [1700, 0], [2500, 60], [3600, 260]],
      [[-60, -1700], [-160, -900], [-200, -360], [-205, 60], [-120, 420], [40, 900], [100, 1700]],
      [[330, 150], [420, -260], [560, -760], [900, -1300]],
      [[1100, 10], [1180, 420], [1420, 900], [1500, 1600]],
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
    void this.dome
  }
}
