/**
 * Real ground. One mesh whose cells grow with distance, from hand size at the site to whole countries at
 * the horizon, laid on the curve of the Earth. The same mesh serves from orbit all the way to landing.
 */
import * as THREE from 'three'
import { air, airGLSL, EARTH_R } from './air'
import { clamp, fbm2, loadColour, mobile, noise2, type Raster, sampleRaster, smooth } from './util'

export interface Site {
  lat: number
  lon: number
  /** Coarse to fine. */
  rasters: Raster[]
  colour: { site: string; siteBox: number[] }
  /** Metres around the origin levelled for buildings, then the distance over which hills return. */
  flat?: [number, number]
  /** A second levelled place away from the origin, with the same two distances. */
  pad?: { x: number; z: number; flat: number; ease: number }
  /** Extra shaping of the ground, in metres. */
  shape?: (x: number, z: number, h: number) => number
  relief: number
  /** 0 farmed hills, 1 city, 2 wild forest */
  cover: number
}

const shared: Record<string, THREE.Texture> = {}
const tex = (url: string) => (shared[url] ??= loadColour(url))
export const BOX = {
  africa: [16.74, -15.35, 42.74, 10.65],
  lakes: [26.74, -5.35, 32.74, 0.65],
  rwanda: [28.97, -2.73, 30.53, -1.17],
  nyanza: [29.641, -2.452, 29.841, -2.252],
  kigali: [30.01, -2.036, 30.18, -1.866],
  virunga: [29.34, -1.63, 29.66, -1.31],
}
const v4 = (b: number[]) => new THREE.Vector4(...(b as [number, number, number, number]))

export function earthUniforms(site: Site) {
  return {
    ...air,
    tDay: { value: tex('/images/chapter04EarthDay.webp') },
    tNight: { value: tex('/images/chapter04EarthNight.webp') },
    tCloud: { value: cloudTexture() },
    tAfrica: { value: tex('/earth/africaColour.webp') },
    tLakes: { value: tex('/earth/lakesColour.webp') },
    tRwanda: { value: tex('/earth/rwandaColour.webp') },
    tSite: { value: tex(site.colour.site) },
    bAfrica: { value: v4(BOX.africa) },
    bLakes: { value: v4(BOX.lakes) },
    bRwanda: { value: v4(BOX.rwanda) },
    bSite: { value: v4(site.colour.siteBox) },
    uCover: { value: site.cover },
    uCloudAmt: { value: 1 },
    uSiteLL: { value: new THREE.Vector2(site.lon, site.lat) },
    uHole: { value: 0 },
  }
}
let cloudTex: THREE.Texture | null = null
export function cloudTexture() {
  if (!cloudTex) {
    cloudTex = loadColour('/earth/clouds.webp', false)
    cloudTex.wrapS = THREE.RepeatWrapping
  }
  return cloudTex
}

/** Shared by the globe and the terrain, so crossing from one to the other cannot be seen. */
export const earthSurface = /* glsl */ `
  uniform sampler2D tDay, tNight, tCloud, tAfrica, tLakes, tRwanda, tSite;
  uniform vec4 bAfrica, bLakes, bRwanda, bSite; uniform float uCover, uCloudAmt;
  void patch_(sampler2D t, vec4 b, vec2 ll, float feather, float w, float gain, inout vec3 c) {
    vec2 q = (ll - b.xy) / (b.zw - b.xy); vec2 e = min(q, 1.0 - q); float a = smoothstep(0.0, feather, min(e.x, e.y)) * w;
    vec3 s = texture2D(t, q).rgb * gain; if (a > 0.0) c = mix(c, s, a);
  }
  vec3 satellite(vec2 ll) {
    vec3 c = texture2D(tDay, vec2(ll.x / 360.0 + 0.5, ll.y / 180.0 + 0.5)).rgb;
    float lum = dot(c, vec3(0.3, 0.6, 0.1));
    c = max(mix(vec3(lum), c, 1.25), 0.0) * 1.15;
    patch_(tAfrica, bAfrica, ll, 0.32, smoothstep(6.5e6, 2.0e6, uAlt), 1.35, c);
    patch_(tLakes, bLakes, ll, 0.2, smoothstep(3.0e6, 9.0e5, uAlt), 1.5, c);
    patch_(tRwanda, bRwanda, ll, 0.12, smoothstep(1.1e6, 3.0e5, uAlt), 1.55, c);
    patch_(tSite, bSite, ll, 0.16, smoothstep(2.4e5, 7.0e4, uAlt), 1.6, c);
    return c;
  }
  // Rainy season green, the way the hills look after the long rains.
  vec3 lush(vec3 c, float amount) {
    float water = smoothstep(0.004, 0.02, c.b - max(c.r, c.g) * 0.98);
    float l = dot(c, vec3(0.35, 0.55, 0.1)); vec3 g = vec3(0.50, 0.98, 0.26) * l * 1.12;
    return mix(c, g, amount * (1.0 - water));
  }
`

const vert = /* glsl */ `
  ${airGLSL}
  attribute vec2 ll; varying vec2 vLL; varying vec3 vN, vP, vL, vT, vSunC;
  void main() {
    vLL = ll; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz;
    vec3 o = cameraPosition * 0.001 - uPlanet; vec3 d = (w.xyz - cameraPosition) * 0.001; float len = length(d);
    scatter(o, d / max(len, 1e-5), len, 8, vL, vT); float thin = mix(0.4, 1.0, smoothstep(1500.0, 16000.0, uAlt)) * (1.0 - smoothstep(2.0e6, 5.0e6, uAlt)); vL *= mix(1.0, 0.34, thin); vT = mix(vT, vec3(1.0), thin * 0.62);
    vSunC = sunThrough(w.xyz * 0.001 - uPlanet) * uSunPower;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`

const frag = /* glsl */ `
  ${airGLSL}
  ${earthSurface}
  varying vec2 vLL; varying vec3 vN, vP, vL, vT, vSunC;
  vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  void main() {
    vec3 up = normalize(vP * 0.001 - uPlanet); vec3 n = normalize(vN);
    n = normalize(mix(n, up, smoothstep(4.0e5, 2.6e6, uAlt)));
    float dist = length(vP - cameraPosition);
    vec3 sat = satellite(vLL);
    float land = 1.0 - smoothstep(0.004, 0.02, sat.b - max(sat.r, sat.g) * 0.98);
    vec3 c = lush(sat, (uCover > 0.5 && uCover < 1.5 ? 0.35 : 0.62) * smoothstep(7.0e5, 6.0e4, uAlt));
    float near = smoothstep(7000.0, 900.0, dist) * land * step(length(vP.xz), 14000.0);
    if (near > 0.001) {
      vec2 p = vP.xz; float slope = 1.0 - n.y;
      float n1 = texture2D(uNoise, p * 0.0021).r, n2 = texture2D(uNoise, p * 0.017).g, n3 = texture2D(uNoise, p * 0.11).g;
      vec3 k;
      if (uCover < 1.5) {
        // Hillside plots, each with its own crop, cut by terraces that follow the contour.
        vec2 q = p + (vec2(n1, n2) - 0.5) * 26.0; q = mat2(0.86, 0.5, -0.5, 0.86) * q / vec2(46.0, 30.0);
        vec2 id = floor(q); vec2 f = fract(q); float best = 9.0, second = 9.0; vec2 bid = id;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); vec2 r = o + h2(id + o) - f; float dd = dot(r, r); if (dd < best) { second = best; best = dd; bid = id + o; } else if (dd < second) second = dd; }
        float hedge = smoothstep(0.02, 0.13, sqrt(second) - sqrt(best)); float r = h2(bid).x, r2 = h2(bid).y;
        k = r < 0.3 ? vec3(0.055, 0.125, 0.022) : r < 0.52 ? vec3(0.10, 0.165, 0.03) : r < 0.68 ? vec3(0.035, 0.085, 0.022) : r < 0.82 ? vec3(0.17, 0.165, 0.045) : r < 0.92 ? vec3(0.17, 0.085, 0.04) : vec3(0.075, 0.15, 0.05);
        k *= 0.8 + 0.4 * r2;
        float rows = sin((p.x * cos(r2 * 6.0) + p.y * sin(r2 * 6.0)) * 2.4); k *= 1.0 + 0.16 * rows * smoothstep(420.0, 90.0, dist);
        float ty = vP.y / 5.5 + n1 * 1.4; float tf = fract(ty); float te = smoothstep(0.05, 0.11, slope) * smoothstep(4200.0, 1200.0, dist);
        k *= mix(1.0, mix(0.42, 1.18, smoothstep(0.0, 0.32, tf)), te);
        k = mix(vec3(0.026, 0.06, 0.018), k, mix(1.0, hedge, 0.85));
        k *= 0.72 + 0.6 * n2;
        if (uCover > 0.5) k = mix(k, sat * 1.2, 0.45);
      } else {
        k = mix(vec3(0.022, 0.055, 0.016), vec3(0.055, 0.10, 0.025), n2) * (0.6 + 0.8 * n1); k = mix(k, vec3(0.06, 0.05, 0.035), smoothstep(0.55, 0.8, slope));
      }
      k = mix(k, k * (0.6 + 0.85 * n3), smoothstep(300.0, 40.0, dist));
      c = mix(c, k, near * 0.9);
      vec2 b = vec2(texture2D(uNoise, p * 0.03 + 0.01).g - n2 * 0.0 - texture2D(uNoise, p * 0.03 - 0.01).g, texture2D(uNoise, p * 0.03 + vec2(0.01, -0.01)).g - texture2D(uNoise, p * 0.03 - vec2(0.01, -0.01)).g);
      n = normalize(n + vec3(b.x, 0.0, b.y) * 0.55 * smoothstep(2500.0, 100.0, dist));
    }
    float ndl = max(dot(n, uSun), 0.0); float wrap = max(dot(n, uSun) * 0.8 + 0.2, 0.0);
    vec3 r = reflect((vP - cameraPosition) / dist, n);
    float cl = texture2D(tCloud, vec2(vLL.x / 360.0 + 0.5, vLL.y / 180.0 + 0.5) + vec2(uSun.x, 0.0) * 0.0009).r * uCloudAmt;
    float patchy = smoothstep(0.45, 0.75, texture2D(uNoise, vP.xz * 0.00013 + uTime * 0.0007).r) * smoothstep(4.0e4, 8.0e3, uAlt) * 0.45;
    vec3 skyC = vec3(0.10, 0.15, 0.24) * uSunPower * 0.055 * (0.35 + 0.65 * n.y) * smoothstep(-0.12, 0.25, dot(up, uSun));
    vec3 col = c * (vSunC * mix(ndl, wrap, 0.35) * 0.32 * (1.0 - cl * 0.55) * (1.0 - patchy) + skyC * 2.2);
    col += (1.0 - land) * vSunC * pow(max(dot(r, uSun), 0.0), 90.0) * 0.08;
    vec3 night = texture2D(tNight, vec2(vLL.x / 360.0 + 0.5, vLL.y / 180.0 + 0.5)).rgb;
    col += night * night * 3.0 * smoothstep(0.02, -0.12, dot(up, uSun)) * smoothstep(2.0e5, 2.0e6, uAlt);
    col = col * vT + vL;
    vec4 mm = mist(cameraPosition, vP); col = mix(col, mm.rgb, mm.a);
    gl_FragColor = vec4(col, 1.0);
  }`

export class Terrain {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  ground: number
  private cosLat: number
  constructor(public site: Site) {
    this.cosLat = Math.cos((site.lat * Math.PI) / 180)
    this.ground = sampleRaster(site.rasters[site.rasters.length - 1], site.lon, site.lat)
    const A = mobile ? 320 : 512
    const R = mobile ? 280 : 420
    const top = Math.asinh(3.0e6 / 150)
    const pos = new Float32Array(A * R * 3)
    const ll = new Float32Array(A * R * 2)
    const nor = new Float32Array(A * R * 3)
    for (let j = 0; j < R; j++) {
      const r = 150 * Math.sinh((top * j) / (R - 1))
      for (let i = 0; i < A; i++) {
        const a = ((i + (j % 2) * 0.5) / A) * Math.PI * 2
        const sx = Math.cos(a)
        const sz = Math.sin(a)
        const x = sx * r
        const z = sz * r
        const h = this.height(x, z)
        const phi = r / EARTH_R
        const o = (j * A + i) * 3
        pos[o] = sx * (EARTH_R + this.ground + h) * Math.sin(phi)
        pos[o + 2] = sz * (EARTH_R + this.ground + h) * Math.sin(phi)
        pos[o + 1] = h * Math.cos(phi) - (EARTH_R + this.ground) * 2 * Math.sin(phi / 2) ** 2
        const [lon, lat] = this.toLonLat(x, z)
        ll[(j * A + i) * 2] = lon
        ll[(j * A + i) * 2 + 1] = lat
      }
    }
    // Normals from neighbouring points.
    const at = (i: number, j: number, k: number) => pos[(clamp(j, 0, R - 1) * A + ((i + A) % A)) * 3 + k]
    for (let j = 0; j < R; j++)
      for (let i = 0; i < A; i++) {
        const ax = at(i + 1, Math.max(j, 1), 0) - at(i - 1, Math.max(j, 1), 0)
        const ay = at(i + 1, Math.max(j, 1), 1) - at(i - 1, Math.max(j, 1), 1)
        const az = at(i + 1, Math.max(j, 1), 2) - at(i - 1, Math.max(j, 1), 2)
        const bx = at(i, j + 1, 0) - at(i, j - 1, 0)
        const by = at(i, j + 1, 1) - at(i, j - 1, 1)
        const bz = at(i, j + 1, 2) - at(i, j - 1, 2)
        let x = ay * bz - az * by
        let y = az * bx - ax * bz
        let z = ax * by - ay * bx
        if (y < 0) { x = -x; y = -y; z = -z }
        const l = Math.hypot(x, y, z) || 1
        nor.set([x / l, y / l, z / l], (j * A + i) * 3)
      }
    const idx = new Uint32Array(A * (R - 1) * 6)
    let q = 0
    for (let j = 0; j < R - 1; j++)
      for (let i = 0; i < A; i++) {
        const a = j * A + i
        const b = j * A + ((i + 1) % A)
        const c = a + A
        const d = b + A
        if (j % 2) idx.set([a, b, d, a, d, c], q)
        else idx.set([a, b, c, b, d, c], q)
        q += 6
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    g.setAttribute('ll', new THREE.BufferAttribute(ll, 2))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: earthUniforms(site), vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide }))
    this.mesh.frustumCulled = false
  }
  toLonLat(x: number, z: number): [number, number] {
    return [this.site.lon + x / (111195 * this.cosLat), this.site.lat - z / 111195]
  }
  fromLonLat(lon: number, lat: number): [number, number] {
    return [(lon - this.site.lon) * 111195 * this.cosLat, (this.site.lat - lat) * 111195]
  }
  private padLevel?: number
  /** Height above the site, in metres. x is east, z is south. */
  height(x: number, z: number): number {
    const h = this.natural(x, z)
    const p = this.site.pad
    if (!p) return h
    const d = Math.hypot(x - p.x, z - p.z)
    if (d > p.ease) return h
    this.padLevel ??= this.natural(p.x, p.z)
    return this.padLevel + (h - this.padLevel) * smooth(p.flat, p.ease, d)
  }
  private natural(x: number, z: number): number {
    const [lon, lat] = this.toLonLat(x, z)
    const s = this.site
    const r = Math.hypot(x, z)
    let h = 1250
    for (const ra of s.rasters) {
      const [w, so, e, n] = ra.box
      const m = Math.min(lon - w, e - lon, lat - so, n - lat) / (e - w)
      if (m > 0) h += (sampleRaster(ra, lon, lat) - h) * smooth(0, 0.06, m)
    }
    h = (h - this.ground) * (1 + (s.relief - 1) * (1 - smooth(30000, 120000, r)))
    if (r < 6000) h += (fbm2(x * 0.011, z * 0.011) - 0.47) * 16 * smooth(60, 400, r) + (noise2(x * 0.07, z * 0.07) - 0.5) * 1.2 * smooth(50, 140, r)
    if (s.flat) h *= smooth(s.flat[0], s.flat[1], r)
    if (s.shape) h = s.shape(x, z, h)
    return h
  }
}

/** The whole planet, for the approach. It leaves a hole where the detailed terrain takes over. */
export function makeGlobe(t: Terrain): { group: THREE.Group; clouds: THREE.ShaderMaterial; surface: THREE.ShaderMaterial } {
  const group = new THREE.Group()
  const uniforms = earthUniforms(t.site)
  const lat = (t.site.lat * Math.PI) / 180
  const lon = (t.site.lon * Math.PI) / 180
  // Rotate the globe so the site is straight up, east is x and south is z.
  const up = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon))
  const east = new THREE.Vector3(-Math.sin(lon), 0, -Math.cos(lon))
  const south = new THREE.Vector3().crossVectors(east, up)
  const basis = new THREE.Matrix4().makeBasis(east, up, south).transpose()
  const v = /* glsl */ `varying vec2 vUv; varying vec3 vP, vN; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`
  const surface = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: v,
    fragmentShader: /* glsl */ `${airGLSL} ${earthSurface} uniform float uHole; varying vec2 vUv; varying vec3 vP, vN;
      void main(){
        vec3 n = normalize(vN);
        if (n.y > uHole) discard;
        vec2 ll = vec2((vUv.x - 0.5) * 360.0, (vUv.y - 0.5) * 180.0);
        vec3 c = satellite(ll); float land = 1.0 - smoothstep(0.004, 0.02, c.b - max(c.r, c.g) * 0.98);
        vec3 pk = vP * 0.001 - uPlanet; vec3 sun = sunThrough(pk) * uSunPower; float ndl = max(dot(n, uSun), 0.0);
        vec3 v = (vP - cameraPosition); float dist = length(v); v /= dist;
        float cl = texture2D(tCloud, vUv + vec2(uSun.x, 0.0) * 0.0009).r;
        vec3 sky = vec3(0.10, 0.15, 0.24) * uSunPower * 0.055 * smoothstep(-0.12, 0.25, dot(n, uSun));
        vec3 col = c * (sun * ndl * 0.32 * (1.0 - cl * 0.55) + sky * 2.2);
        col += (1.0 - land) * sun * pow(max(dot(reflect(v, n), uSun), 0.0), 60.0) * 0.12;
        vec3 night = texture2D(tNight, vUv).rgb; col += night * night * 3.0 * smoothstep(0.02, -0.12, dot(n, uSun));
        vec3 L, T; scatter(cameraPosition * 0.001 - uPlanet, v, dist * 0.001, 8, L, T);
        gl_FragColor = vec4(col * T + L, 1.0);
      }`,
  })
  const clouds = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uFade: { value: 1 } },
    vertexShader: v,
    transparent: true,
    depthWrite: false,
    fragmentShader: /* glsl */ `${airGLSL} uniform sampler2D tCloud; uniform float uFade; varying vec2 vUv; varying vec3 vP, vN;
      void main(){
        vec3 n = normalize(vN); float a = texture2D(tCloud, vUv).r;
        float fine = texture2D(uNoise, vUv * vec2(420.0, 210.0)).r * 0.6 + texture2D(uNoise, vUv * vec2(1900.0, 950.0)).g * 0.4;
        a *= 1.0 - 0.8 * smoothstep(0.90, 0.995, n.y) * smoothstep(1.6e7, 4.0e6, uAlt); float k = smoothstep(4.0e6, 6.0e5, uAlt); a = mix(a, smoothstep(0.18, 0.75, a * (0.45 + 1.2 * fine)), k);
        float e = texture2D(tCloud, vUv + vec2(uSun.x, -uSun.z) * 0.0011).r;
        vec3 pk = vP * 0.001 - uPlanet; vec3 sun = sunThrough(pk) * uSunPower; float mu = dot(n, uSun);
        float lit = max(mu * 0.85 + 0.15, 0.0) * (1.0 - 0.5 * clamp(e - a * 0.6, 0.0, 1.0));
        vec3 v = vP - cameraPosition; float dist = length(v); v /= dist; vec3 L, T; scatter(cameraPosition * 0.001 - uPlanet, v, dist * 0.001, 8, L, T);
        vec3 col = vec3(0.95) * (sun * lit * 0.20 + vec3(0.012, 0.016, 0.024) * uSunPower * smoothstep(-0.1, 0.3, mu));
        gl_FragColor = vec4(col * T + L, a * uFade * smoothstep(-0.15, 0.1, mu));
      }`,
  })
  const seg: [number, number] = mobile ? [128, 96] : [256, 160]
  const ball = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, ...seg), surface)
  const shell = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R + 9000, ...seg), clouds)
  shell.renderOrder = 5
  for (const m of [ball, shell]) { m.frustumCulled = false; group.add(m) }
  group.quaternion.setFromRotationMatrix(basis)
  group.position.set(0, -(EARTH_R + t.ground), 0)
  return { group, clouds, surface }
}
