/**
 * Deep space. The Sun sits at the origin and the camera falls toward it, so everything here,
 * the nebula, the small galaxies, the arms of the Milky Way, streams past on the way in.
 * One unit is about a thousand light years times three (one kiloparsec).
 */
import * as THREE from 'three'
import { air } from './air'
import { makePuffs, type Puff } from './puffs'
import { mobile, rng } from './util'

/** The straight line the camera falls along, seen from the Sun. */
export const APPROACH = new THREE.Vector3(0, 0, 1)
/** Centre of the Milky Way in this space, and the tilt of its disc. */
export const GALAXY_TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.92, 0, 0.42))
export const GALAXY_CENTRE = new THREE.Vector3(-8.2, 0, 0).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7)).applyQuaternion(GALAXY_TILT)

function gaussian(r: () => number) {
  return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r())
}

/** Stars laid out as a barred spiral with four arms. */
function spiral(n: number, seed: number, R: number, arms = 4) {
  const r = rng(seed)
  const pos = new Float32Array(n * 3)
  const col = new Float32Array(n * 4)
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    const k = r()
    let x: number, y: number, z: number
    let bright = 0.35 + 0.65 * r() ** 3
    let size = 0.6 + r()
    if (k < 0.2) {
      // The bulge and its bar.
      const q = Math.abs(gaussian(r)) * 0.085 * R
      const a = r() * 6.2832
      const e = (r() - 0.5) * 2
      x = Math.cos(a) * q * 1.9
      z = Math.sin(a) * q * 0.95
      y = e * q * 0.62 * Math.exp(-q / (0.2 * R))
      c.setHSL(0.09 + r() * 0.03, 0.75, 0.55 + 0.15 * r())
    } else {
      const u = 0.1 + 0.9 * Math.pow(r(), 0.62)
      const arm = Math.floor(r() * arms)
      const inArm = r() < 0.8
      const wind = Math.log(u / 0.09) * 2.65
      const spread = (inArm ? 0.10 + 0.1 * u : 0.9) * gaussian(r)
      const a = (arm / arms) * 6.2832 + wind + spread
      const q = u * R * (1 + 0.03 * gaussian(r))
      x = Math.cos(a) * q
      z = Math.sin(a) * q
      y = gaussian(r) * R * 0.011 * (1.25 - 0.5 * u)
      const h = r()
      const edge = Math.abs(spread) / (0.1 + 0.1 * u)
      if (inArm && h < 0.045 && edge < 0.9) { c.setRGB(1.0, 0.22, 0.42); size *= 2.6; bright *= 1.1 }
      else if (inArm && edge < 1.1) c.setRGB(0.48 + 0.3 * h, 0.66 + 0.2 * h, 1.0)
      else c.setRGB(1.0, 0.8 + 0.1 * h, 0.62 + 0.2 * h)
      if (inArm && edge < 0.8 && r() < 0.02) { size *= 2.4; bright *= 2.2 }
      bright *= 1.1 - 0.72 * u
    }
    pos.set([x, y, z], i * 3)
    col.set([c.r * bright, c.g * bright, c.b * bright, size], i * 4)
  }
  return { pos, col }
}

const pointFrag = /* glsl */ `varying vec4 vC; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q); if (d > 1.0) discard; float a = exp(-d * 3.2) - 0.04; gl_FragColor = vec4(vC.rgb * a * vC.a, 1.0); }`

const starMaterial = (uniforms: Record<string, THREE.IUniform>, body: string) =>
  new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 }, uFade: { value: 1 }, uTime: air.uTime, ...uniforms },
    vertexShader: `uniform float uPx, uFade, uTime; varying vec4 vC; ${body}`,
    fragmentShader: pointFrag,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

export class Space {
  scene = new THREE.Scene()
  galaxy: THREE.ShaderMaterial
  small: THREE.ShaderMaterial
  streaks: THREE.ShaderMaterial
  far: THREE.ShaderMaterial
  gas: ReturnType<typeof makePuffs>
  haze: ReturnType<typeof makePuffs>
  galaxyGroup = new THREE.Group()
  streakMesh: THREE.Mesh
  farMesh: THREE.Points

  constructor() {
    // The Milky Way: a real disc of points, thick enough to fall through.
    const g = spiral(mobile ? 70000 : 190000, 5, 15)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3))
    geo.setAttribute('aC', new THREE.BufferAttribute(g.col, 4))
    this.galaxy = starMaterial({ uNear: { value: 1 } }, /* glsl */ `attribute vec4 aC; uniform float uNear;
      void main(){ float r = length(position.xz); float a = uTime * 0.02 / (0.4 + r * 0.16); vec3 p = position; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = max(-mv.z, 1e-5); float s = aC.w * 0.052 / d * uPx;
        gl_PointSize = clamp(s, 1.0, 9.0); float dim = clamp(s, 0.16, 1.0); dim *= dim > 0.999 ? min(1.0, 4.0 / s) : 1.0;
        vC = vec4(aC.rgb, uFade * dim * smoothstep(0.02, 0.35, d) * 0.62); gl_Position = projectionMatrix * mv; }`)
    const pts = new THREE.Points(geo, this.galaxy)
    pts.frustumCulled = false
    this.galaxyGroup.add(pts)
    // Glowing gas in the core and along the arms.
    const r = rng(9)
    const list: Puff[] = []
    for (let i = 0; i < 26; i++) {
      const q = Math.abs(gaussian(r)) * 1.1
      const a = r() * 6.28
      list.push({ p: [Math.cos(a) * q * 1.5, gaussian(r) * 0.25, Math.sin(a) * q], s: 1.5 + r() * 1.6, c: [1.0, 0.62, 0.3], a: 0.17 })
    }
    for (let i = 0; i < (mobile ? 90 : 190); i++) {
      const u = 0.16 + 0.8 * r()
      const a = (Math.floor(r() * 4) / 4) * 6.2832 + Math.log(u / 0.09) * 2.65 + gaussian(r) * 0.09
      const pink = r() < 0.28
      list.push({ p: [Math.cos(a) * u * 15, gaussian(r) * 0.1, Math.sin(a) * u * 15], s: 0.7 + r() * 1.5, c: pink ? [0.9, 0.25, 0.5] : [0.28, 0.45, 1.0], a: (pink ? 0.05 : 0.075) * (1.15 - 0.6 * u) })
    }
    this.haze = makePuffs(list, { kind: 'gas', near: 0.02 })
    this.galaxyGroup.add(this.haze)
    this.galaxyGroup.position.copy(GALAXY_CENTRE)
    this.galaxyGroup.quaternion.copy(GALAXY_TILT)
    this.scene.add(this.galaxyGroup)

    // Smaller galaxies hung along the approach, each a tiny spiral of its own.
    const per = mobile ? 900 : 1700
    const count = 26
    const sp = new Float32Array(per * count * 3)
    const sc = new Float32Array(per * count * 4)
    const q = new THREE.Quaternion()
    const v = new THREE.Vector3()
    for (let k = 0; k < count; k++) {
      const D = 34 * Math.pow(40, (k + r() * 0.8) / count)
      const ang = k * 2.39996
      const off = D * (0.16 + 0.5 * r())
      const size = D * (0.035 + 0.075 * r() * r())
      const one = spiral(per, 100 + k, size, k % 3 ? 2 : 3)
      q.set(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize()
      const tint = [new THREE.Color(1, 0.86, 0.7), new THREE.Color(0.75, 0.86, 1.15), new THREE.Color(1.1, 0.8, 0.95)][k % 3]
      for (let i = 0; i < per; i++) {
        v.fromArray(one.pos, i * 3).applyQuaternion(q)
        sp.set([v.x + Math.cos(ang) * off, v.y + Math.sin(ang) * off, v.z + D], (k * per + i) * 3)
        const o = (k * per + i) * 4
        sc.set([one.col[o - k * per * 4] * tint.r, one.col[o - k * per * 4 + 1] * tint.g, one.col[o - k * per * 4 + 2] * tint.b, one.col[o - k * per * 4 + 3] * size * 0.05], o)
      }
    }
    const sg = new THREE.BufferGeometry()
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3))
    sg.setAttribute('aC', new THREE.BufferAttribute(sc, 4))
    this.small = starMaterial({}, /* glsl */ `attribute vec4 aC;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(-mv.z, 1e-4); float s = aC.w / d * uPx; gl_PointSize = clamp(s, 1.0, 8.0);
        vC = vec4(aC.rgb, uFade * clamp(s, 0.22, 1.0) * 0.6); gl_Position = projectionMatrix * mv; }`)
    const sm = new THREE.Points(sg, this.small)
    sm.frustumCulled = false
    this.scene.add(sm)

    // A nebula wrapped around the line of flight.
    const gas: Puff[] = []
    const cols: Array<[number, number, number]> = [[0.10, 0.34, 0.62], [0.16, 0.26, 0.85], [0.34, 0.20, 0.72], [0.80, 0.24, 0.42], [1.0, 0.46, 0.22]]
    const N = mobile ? 120 : 260
    for (let i = 0; i < N; i++) {
      const D = 60 * Math.pow(20, i / N)
      const band = Math.sin(Math.log(D) * 2.3) * 0.9
      const ang = band + (r() < 0.5 ? 0 : Math.PI) + gaussian(r) * 0.55
      const off = D * (0.16 + 0.42 * r())
      const c = cols[Math.floor((Math.sin(Math.log(D) * 3.1 + ang) * 0.5 + 0.5) * 4.99)]
      gas.push({ p: [Math.cos(ang) * off, Math.sin(ang) * off, D], s: D * (0.16 + 0.3 * r()), c, a: 0.05 + 0.085 * r() })
    }
    this.gas = makePuffs(gas, { kind: 'gas', near: 2 })
    this.scene.add(this.gas)

    // Stars that stream past. Each is a quad stretched along its own motion, so speed becomes light.
    const sN = mobile ? 1400 : 3200
    const ig = new THREE.InstancedBufferGeometry()
    ig.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3))
    ig.setIndex([0, 1, 2, 0, 2, 3])
    const sa = new Float32Array(sN * 4)
    const st = new Float32Array(sN * 3)
    for (let i = 0; i < sN; i++) {
      sa.set([r(), r(), r(), 0.5 + 2.2 * r() ** 5], i * 4)
      const w = r()
      st.set(w < 0.55 ? [0.75, 0.86, 1.1] : w < 0.85 ? [1, 0.97, 0.9] : [1.1, 0.72, 0.45], i * 3)
    }
    ig.setAttribute('aS', new THREE.InstancedBufferAttribute(sa, 4))
    ig.setAttribute('aT', new THREE.InstancedBufferAttribute(st, 3))
    ig.instanceCount = sN
    this.streaks = new THREE.ShaderMaterial({
      uniforms: { uShift: { value: 0 }, uStretch: { value: 0 }, uFade: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: air.uTime },
      vertexShader: /* glsl */ `attribute vec4 aS; attribute vec3 aT; uniform float uShift, uStretch, uFade, uTime; uniform vec2 uRes; varying vec2 vQ; varying vec4 vC;
        void main(){
          vec3 b = aS.xyz; b.z = fract(b.z + uShift); vec3 p = vec3((b.xy - 0.5) * 2.4, b.z - 1.02);
          mat3 R = mat3(viewMatrix); vec4 A = projectionMatrix * vec4(R * p, 1.0); vec3 pb = p - vec3(0.0, 0.0, uStretch); vec4 B = projectionMatrix * vec4(R * pb, 1.0);
          vec3 v = R * p; float d = length(p); float px = aS.w * (0.7 + 0.24 / (0.12 + d));
          if (A.w < 0.004 || B.w < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec2 a = A.xy / A.w * uRes, c = B.xy / B.w * uRes; vec2 dir = c - a; float L = length(dir); dir = L > 0.01 ? dir / L : vec2(1.0, 0.0); vec2 nrm = vec2(-dir.y, dir.x);
          a -= dir * px; c += dir * px; vec2 s = mix(a, c, position.y) + nrm * position.x * px;
          vQ = vec2(position.x, position.y); float tw = 0.8 + 0.2 * sin(uTime * (1.0 + fract(aS.x * 91.0) * 3.0) + aS.y * 60.0);
          vC = vec4(aT, uFade * tw * smoothstep(1.02, 0.7, 1.0 - b.z) * smoothstep(1.0, 0.94, b.z) * mix(1.0, clamp(9.0 * px / (L + 9.0 * px), 0.18, 1.0), 1.0) * 1.7);
          gl_Position = vec4(s / uRes, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `varying vec2 vQ; varying vec4 vC; void main(){ float w = exp(-vQ.x * vQ.x * 4.0); float l = smoothstep(0.0, 0.5, vQ.y) * smoothstep(1.0, 0.5, vQ.y); gl_FragColor = vec4(vC.rgb * vC.a * w * (0.25 + l), 1.0); }`,
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    this.streakMesh = new THREE.Mesh(ig, this.streaks)
    this.streakMesh.frustumCulled = false
    this.scene.add(this.streakMesh)

    // The distant sky, for once we are home among the stars.
    const fN = mobile ? 3500 : 9000
    const fp = new Float32Array(fN * 3)
    const fc = new Float32Array(fN * 4)
    for (let i = 0; i < fN; i++) {
      v.set(gaussian(r), gaussian(r), gaussian(r)).normalize().multiplyScalar(50)
      fp.set([v.x, v.y, v.z], i * 3)
      const b = 0.12 + 0.9 * r() ** 9
      const w = r()
      fc.set([b * (w > 0.8 ? 1.1 : 0.85), b * 0.92, b * (w > 0.8 ? 0.7 : 1.1), 1 + 2.4 * r() ** 14], i * 4)
    }
    const fg = new THREE.BufferGeometry()
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3))
    fg.setAttribute('aC', new THREE.BufferAttribute(fc, 4))
    this.far = starMaterial({}, /* glsl */ `attribute vec4 aC; void main(){ vec4 mv = vec4(mat3(viewMatrix) * position, 1.0); gl_PointSize = aC.w * 1.5 * max(1.0, uPx / 700.0); vC = vec4(aC.rgb * 1.5, uFade); gl_Position = projectionMatrix * mv; }`)
    this.farMesh = new THREE.Points(fg, this.far)
    this.farMesh.frustumCulled = false
    this.scene.add(this.farMesh)
  }
}

/** The Sun and the Moon, met on the way in. Positions are in metres from Rwanda, shrunk to a safe distance each frame. */
export class SolarBodies {
  group = new THREE.Group()
  sun: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  glow: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  moon: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  constructor(moonMap: THREE.Texture) {
    this.sun = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({
      uniforms: { uTime: air.uTime, uNoise: air.uNoise },
      vertexShader: `varying vec3 vN, vO; void main(){ vN = normalize(normalMatrix * normal); vO = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform sampler2D uNoise; varying vec3 vN, vO;
        void main(){ vec2 q = vec2(atan(vO.z, vO.x), asin(clamp(vO.y, -1.0, 1.0))); float n = texture2D(uNoise, q * 0.6 + uTime * 0.004).g * 0.5 + texture2D(uNoise, q * 1.7 - uTime * 0.006).b * 0.3 + texture2D(uNoise, q * 0.21).r * 0.4;
          float rim = pow(max(vN.z, 0.0), 0.45); vec3 c = mix(vec3(1.0, 0.28, 0.03), vec3(1.0, 0.86, 0.5), clamp(n * rim * 1.15, 0.0, 1.0)); gl_FragColor = vec4(c * (1.2 + 5.0 * n * rim), 1.0); }`,
    }))
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { uTime: air.uTime, uNoise: air.uNoise, uA: { value: 1 } },
      vertexShader: `varying vec2 vU; void main(){ vU = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime, uA; uniform sampler2D uNoise; varying vec2 vU; void main(){ float r = length(vU); float a = atan(vU.y, vU.x); float n = texture2D(uNoise, vec2(a * 0.32, r * 0.25 - uTime * 0.01)).r; float g = pow(max(1.0 - r, 0.0), 3.0) * (0.5 + 0.9 * n) * smoothstep(0.1, 0.17, r) + 0.02 * pow(max(1.0 - r, 0.0), 1.5); gl_FragColor = vec4(vec3(1.0, 0.52, 0.18) * g * 3.0 * uA, 1.0); }`,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    }))
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshStandardMaterial({ map: moonMap, roughness: 1 }))
    for (const m of [this.glow, this.sun, this.moon]) { m.frustumCulled = false; this.group.add(m) }
    this.glow.renderOrder = -1
  }
}
