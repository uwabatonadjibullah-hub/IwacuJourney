/** Puts every stage together into one picture, and flies the camera through it. */
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { air, EARTH_R, makeSky } from './air'
import { Hall, nearestStop, QUIET, REMEMBER } from './hall'
import { drumPosition } from '../systems/audioDirector'
import { inHall, museumStore, picker, stories } from '../systems/museum'
import { pickExhibit, Reader } from './reader'
import { Stroller } from './stroller'
import { asked } from '../systems/stroll'
import { Kigali, PARK } from './kigali'
import { baseFov, setScreen, bank, galaxyGaze, hallToKigali, kigaliPose, KIGALI_SITE, linkStages, nyanzaPose, NYANZA_SITE, PORTAL_CROSS, type Pose, spaceDistance, spaceRoll, STAGE_SWAP, sunEast, sunHeight, virungaPose, VIRUNGA_SITE } from './path'
import { loadParts, type Parts } from './props'
import { makePuffs, type Puff } from './puffs'
import { GALAXY_CENTRE, SolarBodies, Space } from './space'
import { BOX, makeGlobe, Terrain } from './terrain'
import { clamp, lerp, loadColour, loadHeights, mobile, type Raster, rng, smooth, track } from './util'
import { Village } from './village'
import { Virunga } from './virunga'

interface Stage { scene: THREE.Scene; terrain: Terrain; sky: THREE.Mesh; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; clouds?: ReturnType<typeof makePuffs>; low?: ReturnType<typeof makePuffs> }

const grade = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, uBlur: { value: 0 }, uExposure: { value: 1 }, uFlash: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uDim: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform float uBlur, uExposure, uTime, uAspect, uDim; varying vec2 vUv;
    vec3 aces(vec3 x) { mat3 a = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777); mat3 b = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602); x = a * x; x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081); return clamp(b * x, 0.0, 1.0); }
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; vec3 s = vec3(0.0); float j = h(vUv * 917.0); float W = 0.0;
      if (uBlur > 0.002) { for (int i = 0; i < 9; i++) { float k = (float(i) + j) / 9.0; float w = 1.0 - k * 0.6; vec2 q = 0.5 + c * (1.0 - uBlur * k * smoothstep(0.02, 0.5, length(c))); s += texture2D(tDiffuse, q).rgb * w; W += w; } s /= W; }
      else s = texture2D(tDiffuse, vUv).rgb;
      s = max(s, 0.0) * uExposure; float v = length(c * vec2(uAspect > 1.0 ? 1.0 : uAspect * 1.1, 0.92)); s *= 1.0 - 0.5 * smoothstep(0.34, 0.82, v);
      s = aces(s * 1.55); s = pow(s, vec3(1.0 / 2.2)); s += (h(vUv * 731.0 + 3.0) - 0.5) * 0.014; gl_FragColor = vec4(s, 1.0);
    }`,
}

class DrawPass extends Pass {
  constructor(private draw: (r: THREE.WebGLRenderer) => void) { super(); this.needsSwap = false }
  render(r: THREE.WebGLRenderer, _w: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) { r.setRenderTarget(read); this.draw(r) }
}
class GradePass extends Pass {
  mat = new THREE.ShaderMaterial({ ...grade, depthTest: false, depthWrite: false })
  quad = new FullScreenQuad(this.mat)
  render(r: THREE.WebGLRenderer, _w: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    this.mat.uniforms.tDiffuse.value = read.texture
    r.setRenderTarget(this.renderToScreen ? null : _w)
    this.quad.render(r)
  }
}

const cloudBank = (n: number, seed: number, spread: number, y0: number, y1: number, s0: number, s1: number, a = 0.9, hole = 0): Puff[] => {
  const r = rng(seed)
  const out: Puff[] = []
  while (out.length < n) {
    const cx = (r() - 0.5) * 2 * spread
    const cz = (r() - 0.5) * 2 * spread
    if (Math.hypot(cx, cz) < hole) continue
    const big = 0.5 + r()
    const y = lerp(y0, y1, r())
    const k = 5 + Math.floor(r() * 7)
    for (let i = 0; i < k && out.length < n; i++) {
      const s = lerp(s0, s1, r()) * big
      out.push({ p: [cx + (r() - 0.5) * s1 * 3.2 * big, y + (r() - 0.3) * s1 * 0.5, cz + (r() - 0.5) * s1 * 3.2 * big], s, a: a * (0.6 + 0.4 * r()) })
    }
  }
  return out.sort((p, q) => p.p[1] - q.p[1])
}

/**
 * Moments that between them show everything there is. A place with shadows needs two of them close together:
 * the shaders of the shadows depend on the light of the drawing before. Kigali comes back once after its
 * shadows are gone, for those who scroll back.
 */
const WARM = [10, 24, 34, 37, 39, 41, 46, 54, 62, 70, 78, 88, 100, 110, 116, 130, 146, 151, 155.6, 156, 157, 165, 171, 174, 182, 192, 197, 156, 200, 206, 212, 220, 227]

export class World {
  camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1e4)
  private spaceCam = new THREE.PerspectiveCamera(60, 1, 0.01, 1e4)
  private composer: EffectComposer
  private bloom: UnrealBloomPass
  private grade = new GradePass()
  private space = new Space()
  private solarScene = new THREE.Scene()
  private bodies = new SolarBodies(loadColour('/earth/moon.webp'))
  private solarLight = new THREE.DirectionalLight('#fff4e4', 4.2)
  private nyanza?: Stage
  private kigali?: Stage
  private virunga?: Stage
  private globe?: ReturnType<typeof makeGlobe>
  private village?: Village
  private hall?: Hall
  private hallScene = new THREE.Scene()
  private city?: Kigali
  private forest?: Virunga
  private lastT = 0
  private speed = 0
  private lastShift = 0
  private parallax = new THREE.Vector2()
  pointer = new THREE.Vector2()
  /** Development and testing: what was drawn last. */
  info = { stage: '', alt: 0, calls: 0, triangles: 0, ready: false }
  private aspect = 1

  constructor(private gl: THREE.WebGLRenderer) {
    gl.autoClear = false
    gl.toneMapping = THREE.NoToneMapping
    gl.shadowMap.enabled = true
    gl.shadowMap.type = THREE.PCFShadowMap
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: mobile ? 2 : 4 })
    this.composer = new EffectComposer(gl, rt)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.7, 1.0)
    this.composer.addPass(new DrawPass((r) => this.draw(r)))
    this.composer.addPass(this.bloom)
    this.composer.addPass(this.grade)
    this.solarScene.add(this.bodies.group, this.solarLight, this.solarLight.target)
    this.hallScene.background = null
  }

  /** Lets the museum ask this world what lies under a click. */
  answer() {
    picker.view = () => (!this.info.ready || !this.hall || this.reader.busy ? 'moving' : 'still')
    picker.at = (x, y) => this.hall && inHall(this.t) ? pickExhibit((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2, this.camera) : -1
  }

  /** Visitor's place among the frames: walking, or standing before an open one. */
  private reader = new Reader()
  private shown = -1
  /** False while the pointer is over a button or a panel. */
  pointing = false

  /** Loads the world in the order it is met, so the stars appear at once. */
  async load(): Promise<void> {
    const partsP = loadParts()
    const names = ['rwanda', 'nyanza', 'kigali', 'virunga'] as const
    const rs = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await loadHeights(n, BOX[n])]))) as Record<(typeof names)[number], Raster>
    const breathe = () => new Promise((r) => setTimeout(r, 0))
    const nz = new Terrain({ ...NYANZA_SITE, rasters: [rs.rwanda, rs.nyanza], colour: { site: '/earth/nyanzaColour.webp', siteBox: BOX.nyanza }, flat: [52, 175], relief: 1.45, cover: 0 })
    this.nyanza = this.stage(nz, 34)
    this.globe = makeGlobe(nz)
    this.nyanza.scene.add(this.globe.group)
    this.nyanza.clouds = this.clouds(cloudBank(mobile ? 160 : 420, 5, 42000, 3600, 6200, 1300, 3600, 0.95), this.nyanza)
    this.nyanza.low = this.clouds(cloudBank(mobile ? 50 : 130, 9, 6500, -470, -330, 160, 420, 0.4, 900), this.nyanza)
    await breathe()
    const parts: Parts = await partsP
    this.village = new Village(nz, parts)
    this.nyanza.scene.add(this.village.group)
    await breathe()
    this.hall = new Hall()
    this.hallScene.add(this.hall.group)
    await breathe()
    const kg = new Terrain({ ...KIGALI_SITE, rasters: [rs.rwanda, rs.kigali], colour: { site: '/earth/kigaliColour.webp', siteBox: BOX.kigali }, flat: [335, 620], pad: PARK, relief: 1.25, cover: 1 })
    await breathe()
    this.kigali = this.stage(kg, 260)
    this.city = new Kigali(kg)
    this.kigali.scene.add(this.city.group)
    this.kigali.clouds = this.clouds(cloudBank(mobile ? 140 : 360, 15, 52000, 5200, 7600, 1500, 3800, 0.9), this.kigali)
    await breathe()
    const vr = new Terrain({ ...VIRUNGA_SITE, rasters: [rs.rwanda, rs.virunga], colour: { site: '/earth/virungaColour.webp', siteBox: BOX.virunga }, relief: 1.12, cover: 2, shape: (x, z, h) => h * smooth(2, 26, Math.hypot(x, z)) })
    await breathe()
    this.virunga = this.stage(vr, 30)
    this.forest = new Virunga(vr, parts)
    this.virunga.scene.add(this.forest.group)
    const off = vr.fromLonLat(KIGALI_SITE.lon, KIGALI_SITE.lat)
    const S = new THREE.Vector3(off[0], kg.ground - vr.ground, off[1])
    this.virunga.clouds = this.clouds(cloudBank(mobile ? 160 : 420, 25, 60000, 5200 + S.y, 7600 + S.y, 1500, 3800, 0.9, 5200), this.virunga)
    this.virunga.low = this.clouds(cloudBank(mobile ? 60 : 150, 29, 6500, -420, 60, 200, 560, 0.34, 900).concat(cloudBank(mobile ? 14 : 34, 31, 90, 1, 9, 5, 14, 0.16, 14)), this.virunga)
    linkStages(S, (x, z) => vr.height(x, z))
    this.info.ready = true
  }

  /**
   * Draws every place once, out of sight, so that shapes, pictures and shaders are already on the graphics card
   * when the visitor gets there. Each hidden drawing is covered by the stars before the screen can show it.
   */
  async prepare(report: (share: number) => void): Promise<void> {
    const scenes = [this.nyanza!.scene, this.hallScene, this.kigali!.scene, this.virunga!.scene]
    // The shaders first, side by side where the browser can, in the form the drawing passes use.
    for (const [i, s] of scenes.entries()) {
      this.gl.setRenderTarget(this.composer.readBuffer)
      const done = this.gl.compileAsync(s, this.camera)
      this.gl.setRenderTarget(null)
      await done
      report((0.4 * (i + 1)) / scenes.length)
    }
    // A small drawing readies the graphics card just as well as a large one, and takes a fraction of the time.
    this.small = true
    this.fit()
    // Nothing may be skipped for being out of view this time.
    const culled: THREE.Object3D[] = []
    for (const s of scenes) s.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false } })
    this.hall!.opened.visible = true
    for (const [i, t] of WARM.entries()) {
      this.frame(t, 0, 0)
      this.frame(0, 0, 0)
      report(0.4 + (0.6 * (i + 1)) / WARM.length)
      await new Promise((r) => setTimeout(r, 0))
    }
    this.hall!.opened.visible = false
    for (const o of culled) o.frustumCulled = true
    this.small = false
    this.fit()
    this.frame(0, 0, 0)
  }

  private clouds(list: Puff[], s: Stage) {
    const m = makePuffs(list, { kind: 'cloud', near: 1, stretch: 0.72 })
    s.scene.add(m)
    return m
  }
  private stage(terrain: Terrain, shadow: number): Stage {
    const scene = new THREE.Scene()
    const sky = makeSky()
    const sun = new THREE.DirectionalLight('#ffffff', 1)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(mobile ? 1024 : 2048)
    Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: shadow * 8 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = shadow * 0.0012
    const hemi = new THREE.HemisphereLight('#bcd4f2', '#5a4a30', 1)
    scene.add(sky, terrain.mesh, sun, sun.target, hemi)
    return { scene, terrain, sky, sun, hemi }
  }

  /** Sizes the drawing to the screen, or to a small one while everything is being prepared. */
  private fit() {
    const [w, h, dpr] = this.screen
    const k = this.small ? Math.min(1, 320 / (Math.max(w, h) * dpr)) : 1
    this.composer.setPixelRatio(dpr * k)
    this.composer.setSize(w, h)
    this.bloom.resolution.set(w * dpr * k * 0.5, h * dpr * k * 0.5)
  }
  private small = false
  private screen: [number, number, number] = [1, 1, 1]

  resize(w: number, h: number, dpr: number) {
    this.screen = [w, h, dpr]
    this.fit()
    this.aspect = w / h
    const res = this.space.streaks.uniforms.uRes.value as THREE.Vector2
    res.set((w * dpr) / 2, (h * dpr) / 2)
    setScreen(this.aspect)
    this.camera.aspect = this.spaceCam.aspect = this.aspect
    this.grade.mat.uniforms.uAspect.value = this.aspect
    for (const m of [this.space.galaxy, this.space.small, this.space.far]) m.uniforms.uPx.value = (h * dpr) / 1.15
  }

  private stroller = new Stroller()
  /** 1 while the visitor walks freely. */
  private loose = 0
  private poseNow!: Pose
  private spaceQ = new THREE.Quaternion()
  private t = 0
  private drumShift = 0
  private hallQ = new THREE.Quaternion()
  private hallPos = new THREE.Vector3()

  private poseAt(t: number): Pose {
    if (t < PORTAL_CROSS || !this.kigali) return this.nyanza ? nyanzaPose(t, this.nyanza.terrain.ground, (x, z) => this.nyanza!.terrain.height(x, z)) : { stage: 'nyanza', pos: new THREE.Vector3(0, 6e11, 0), quat: new THREE.Quaternion(), alt: 6e11 }
    if (t < STAGE_SWAP) return kigaliPose(t, nyanzaPose(t, this.nyanza!.terrain.ground, () => 0).quat)
    return virungaPose(t)
  }

  /**
   * How fast the flight feels at time t, per second of timeline: how quickly the view turns, plus how quickly
   * the camera closes on what is around it. Read by scripts/measurePace.mjs and scripts/checkAudio.mjs.
   */
  flow(t: number): number {
    const d = 0.05
    if (t < 38) return (Math.abs(galaxyGaze(t + d) - galaxyGaze(t)) * 0.8 + Math.abs(spaceRoll(t + d) - spaceRoll(t)) * 0.5 + Math.abs(Math.log(spaceDistance(t + d) / spaceDistance(t)))) / d
    const a = this.poseAt(t)
    const b = this.poseAt(t + d)
    if (a.stage !== b.stage) return this.flow(t - 2 * d)
    // The nearest scenery: the ground from the air, the crowd in the village, the walls in the hall.
    const near = a.stage === 'nyanza' ? (t < 116 ? THREE.MathUtils.lerp(Math.max(a.alt, 8), 7, THREE.MathUtils.smoothstep(t, 73, 77)) : 3.6) : a.stage === 'kigali' ? Math.max(a.alt * 0.9, 40) : Math.max(a.alt, 6)
    return (a.quat.angleTo(b.quat) + a.pos.distanceTo(b.pos) / near) / d
  }

  /** Moves everything to timeline time t. `time` is the wall clock, `dt` the seconds since the last frame. */
  frame(t: number, time: number, dt: number) {
    // Until the ground has loaded, wait among the stars.
    if (!this.info.ready) t = Math.min(t, 34)
    this.t = t
    air.uTime.value = time
    const rate = dt > 0 ? (t - this.lastT) / dt : 0
    this.lastT = t
    this.parallax.lerp(this.pointer, clamp(dt * 2.2))

    const pose = this.poseAt(t)
    const base = baseFov(this.aspect)
    const within = t > 114 && t < 172
    if (!within) this.reader.reset()
    const strolling = within && this.stroller.apply(pose, this.reader.last, dt)
    const away = within && this.reader.apply(pose, dt, base, this.aspect, strolling)
    this.loose += ((strolling ? 1 : 0) - this.loose) * clamp(dt * 3)
    // The camera breathes, so the world is never frozen. It holds perfectly still for frame 6 and the hundred days.
    const still = smooth(REMEMBER[0], QUIET[0], t) * (1 - smooth(REMEMBER[1], REMEMBER[1] + 0.3, t))
    const live = (1 - still) * (away ? 1 - 0.7 * this.reader.held : 1) * (1 - 0.75 * this.loose)
    const sway = Math.min(pose.alt, 3e5) * 0.004 * live
    pose.pos.x += Math.sin(time * 0.31) * sway
    pose.pos.y += Math.sin(time * 0.43 + 1) * sway * 0.7
    const e = new THREE.Euler((Math.sin(time * 0.27) * 0.006 + this.parallax.y * 0.035) * live, (Math.sin(time * 0.19 + 2) * 0.008 - this.parallax.x * 0.05) * live, bank(t) + Math.sin(time * 0.23) * 0.004 * live, 'YXZ')
    pose.quat.multiply(new THREE.Quaternion().setFromEuler(e))
    this.poseNow = pose

    // Speed, as the eye feels it: how fast distance ahead is shrinking.
    const D = (q: number) => (q < 38 ? Math.log(spaceDistance(q)) : Math.log(Math.max(2, this.altAt(q))))
    const v = Math.abs(D(t + 0.12) - D(t - 0.12)) / 0.24 * Math.abs(rate)
    const slow = t > 76 && t < 172
    this.speed = lerp(this.speed, slow ? 0 : clamp(v, 0, 5), clamp(dt * 7))
    const kick = smooth(0.6, 3.2, this.speed)
    this.camera.fov = this.spaceCam.fov = base + kick * 13
    this.grade.mat.uniforms.uBlur.value = (t > 175 && t < 196 ? 0.05 : 0.14) * smooth(1.1, 4.2, this.speed)
    this.grade.mat.uniforms.uTime.value = (time * 7.13) % 10
    this.grade.mat.uniforms.uExposure.value = exposure(t)
    this.bloom.strength = bloomAmount(t)

    this.updateSpace(t, time, dt)
    this.camera.position.copy(pose.pos)
    this.camera.quaternion.copy(pose.quat)
    const a = pose.alt
    this.camera.near = clamp(a * 0.045, 0.08, 1e9)
    this.camera.far = a > 3e6 ? a * 4 + 3e7 : Math.max(6e4, Math.sqrt(a * 2 * EARTH_R) * 1.6 + 3e5)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    if (t > 108 && t < 178) { this.hallPos.copy(pose.pos); this.hallQ.copy(pose.quat) }

    // The drummers keep to the drums that are heard: their strokes repeat every two beats.
    const heardAt = drumPosition()
    if (heardAt !== null) {
      const pair = 2 / 2.05
      const off = (((heardAt - time - this.drumShift) % pair) + pair * 1.5) % pair - pair / 2
      this.drumShift += off * clamp(dt * 3)
    }
    if (pose.stage === 'nyanza' && t < 118) this.village?.update(time + this.drumShift, t, smooth(75, 90, t) * 0.9 + 0.08 + 0.02 * Math.sin(time * 0.4))
    if (t > 106 && t < 176 && this.hall) {
      const open = museumStore.get().open
      // The full picture is there by itself at every stop. A click is only for the words.
      const want = open >= 0 ? open : strolling && this.stroller.facing >= 0 ? this.stroller.facing : nearestStop(t)
      if (want !== this.shown) { this.shown = want; this.hall.show(stories[want].id) }
      const over = this.pointing && inHall(t) ? pickExhibit(this.pointer.x, this.pointer.y, this.camera) : -1
      this.hall.hot = over === open ? -1 : over
      const hand = asked.dragging ? 'grabbing' : over >= 0 && over !== open ? 'pointer' : this.pointing && open < 0 && inHall(t) ? 'grab' : ''
      if (document.body.style.cursor !== hand) document.body.style.cursor = hand
      this.hall.update(t)
    } else if (document.body.style.cursor) document.body.style.cursor = ''
    if (t > 154 && t < STAGE_SWAP) this.city?.update(time)
    if (t > 203 && t < 219) this.forest?.update(time)
    this.composer.render(dt)
    this.info.stage = pose.stage
    this.info.alt = a
  }
  private altAt(t: number) {
    if (t < 116) return nyanzaPose(t, 0, () => -1e5).alt
    if (t < 176) return 100
    if (t < STAGE_SWAP && this.kigali) { const p = kigaliPose(t).pos; const q = kigaliPose(t + 0.2).pos; return 100 * Math.exp((p.distanceTo(q) / 0.2) / (p.y + 300) * t * 0.12) }
    return this.virunga ? virungaPose(t).alt : 100
  }

  private updateSpace(t: number, time: number, dt: number) {
    const s = this.space
    const D = spaceDistance(t)
    const c = this.spaceCam
    const drift = Math.sin(time * 0.05) * 0.02
    c.position.set(Math.sin(drift) * D, Math.sin(time * 0.04) * 0.012 * D, Math.cos(drift) * D)
    if (t < 42) {
      const look = new THREE.Vector3().lerp(GALAXY_CENTRE, galaxyGaze(t)).sub(c.position)
      const roll = spaceRoll(t) + time * 0.002
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), look, new THREE.Vector3(Math.sin(roll), Math.cos(roll), 0))
      this.spaceQ.setFromRotationMatrix(m)
      this.spaceQ.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.parallax.y * 0.05, -this.parallax.x * 0.07, 0)))
    }
    if (t >= 36 && this.nyanza) {
      // From here the stars turn with the camera over the Earth.
      const ref = nyanzaPose(39, 0, () => 0).quat
      const base = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), new THREE.Vector3(Math.sin(0.2), Math.cos(0.2), 0)))
      const q = base.multiply(ref.invert()).multiply(this.poseNow.quat)
      this.spaceQ.slerp(q, smooth(36, 39, t))
      if (t >= 42) this.spaceQ.copy(q)
    }
    c.quaternion.copy(this.spaceQ)
    c.near = Math.max(D * 0.004, 1e-5)
    c.far = Math.max(D * 8, 200)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    const shift = -Math.log(D) * 0.42 + time * 0.0035
    const vel = dt > 0 ? (shift - this.lastShift) / dt : 0
    this.lastShift = shift
    const u = s.streaks.uniforms
    u.uShift.value = ((shift % 1) + 1) % 1
    u.uStretch.value = lerp(u.uStretch.value, clamp(vel * 0.05, 0, 0.55), clamp(dt * 9))
    u.uFade.value = 1 - smooth(38.6, 40, t) * 0.999
    s.streakMesh.visible = t < 40
    s.far.uniforms.uFade.value = smooth(20, 37, t) * 0.75 + 0.25 + smooth(39, 42, t) * 1.2
    s.gas.material.uniforms.uFade.value = 1 - smooth(20, 26, t)
    s.gas.visible = t < 26
    s.small.uniforms.uFade.value = 1 - smooth(30, 36, t) * 0.85
    s.galaxy.uniforms.uFade.value = lerp(0.6, 1, smooth(8, 24, t)) * lerp(1, 1.3, smooth(36, 41, t))
    s.haze.material.uniforms.uFade.value = smooth(9, 24, t) * lerp(1, 0.5, smooth(35, 39, t))
    s.haze.material.uniforms.uNear.value = 0.02
  }

  /** Light, air and mist for one stage. */
  private dress(s: Stage, sunDir: THREE.Vector3, alt: number, haze: number, power: number) {
    air.uSun.value.copy(sunDir).normalize()
    air.uPlanet.value.set(0, -(EARTH_R + s.terrain.ground) / 1000, 0)
    air.uAlt.value = alt
    air.uHaze.value = haze
    air.uSunPower.value = power
    const mu = air.uSun.value.y
    const m = 1 / (Math.max(mu, 0) + 0.025 * Math.exp(-11 * Math.max(mu, 0)))
    const tr = [5.8e-3, 13.5e-3, 33.1e-3].map((b) => Math.exp(-(b * 8 * 0.8 + 3.6e-3 * haze * 0.35) * m))
    s.sun.color.setRGB(tr[0], tr[1], tr[2])
    s.sun.intensity = power * 0.32 * Math.PI
    s.sun.position.copy(air.uSun.value).multiplyScalar(s.sun.shadow.camera.far * 0.5).add(s.sun.target.position)
    s.hemi.intensity = power * 0.055 * 2.2 * Math.PI * 0.62
    s.hemi.color.setRGB(0.16 + tr[0] * 0.1, 0.22, 0.34)
    s.hemi.groundColor.setRGB(0.13, 0.085, 0.045)
    const sky = s.sky.material as THREE.ShaderMaterial
    sky.uniforms.uInv.value.copy(this.camera.matrixWorld).setPosition(0, 0, 0).multiply(this.camera.projectionMatrixInverse)
    // Mist takes its colour from the light.
    air.uMistCol.value.setRGB(0.30 + tr[0] * 0.55, 0.36 + tr[1] * 0.55, 0.46 + tr[2] * 0.5).multiplyScalar(power * 0.03)
    air.uMistSun.value.setRGB(tr[0] * 2.0, tr[1] * 1.7, tr[2] * 1.5).multiplyScalar(power * 0.055)
    for (const c of [s.clouds, s.low]) {
      if (!c) continue
      c.material.uniforms.uLight.value.setRGB(tr[0] * 0.9 + 0.12, tr[1] * 1.0 + 0.12, tr[2] * 1.12 + 0.14).multiplyScalar(power * 0.105)
      c.material.uniforms.uShade.value.setRGB(0.36 + tr[0] * 0.2, 0.43 + tr[1] * 0.15, 0.55 + tr[2] * 0.1).multiplyScalar(power * 0.048)
    }
  }

  private draw(r: THREE.WebGLRenderer) {
    const t = this.t
    const p = this.poseNow
    r.info.reset()
    r.info.autoReset = false
    r.setClearColor(0x000000, 1)
    r.clear(true, true, true)
    // 1. Stars and galaxies, for as long as there is a dark sky to see them in.
    if (t < 62 || t > 220) r.render(this.space.scene, this.spaceCam)
    // 2. The Sun and the Moon on the way past.
    if (this.nyanza && t > 35.5 && t < 56) {
      this.placeBodies(t, p)
      r.clearDepth()
      r.render(this.solarScene, this.camera)
    }
    if (this.nyanza && t > 36 && t < 117) {
      const s = this.nyanza
      const alt = p.alt
      this.dress(s, new THREE.Vector3(sunEast(t), sunHeight(t), 0.32), alt, 0.8, 20)
      const near = alt < 5.2e6
      s.terrain.mesh.visible = near && t < 112.4
      const g = this.globe!
      g.surface.uniforms.uHole.value = near ? Math.cos(2.75e6 / EARTH_R) : 2
      g.group.visible = alt > 9000 && t < 60
      g.clouds.uniforms.uFade.value = smooth(12000, 60000, alt)
      s.clouds!.visible = alt < 2.2e5
      s.clouds!.material.uniforms.uFade.value = 1 - smooth(4.5e4, 2.0e5, alt)
      s.clouds!.material.uniforms.uNear.value = 60
      s.low!.visible = alt < 9000 && t < 76
      s.low!.material.uniforms.uFade.value = 1 - smooth(3500, 9000, alt)
      s.low!.material.uniforms.uNear.value = 30
      s.sky.visible = t < 112.4
      const village = alt < 9000
      this.village!.group.visible = village
      this.village!.outside.visible = t < 112.4
      this.village!.inside.visible = t > 76
      s.sun.castShadow = village && t > 68
      s.sun.shadow.autoUpdate = t < 104
      s.sun.target.position.set(0, 0, lerp(8, -16, smooth(84, 98, t)))
      s.sun.target.updateMatrixWorld()
      air.uMistK.value = 0.00030 * (1 - smooth(2500, 14000, alt)) * lerp(1, 0.3, smooth(72, 80, t))
      air.uMistTop.value = -500
      air.uMistFall.value = 48
      r.clearDepth()
      r.render(s.scene, this.camera)
    }
    // 3. Kigali first, then the hall in front of it: the last frame is a hole in the wall.
    // It is drawn only once the light in that frame begins to clear (hall.ts, the veil).
    if (this.kigali && t > 155.4 && t < STAGE_SWAP) {
      const s = this.kigali
      s.sun.shadow.autoUpdate = t > 172 || Math.abs(t - 156) < 1.5
      const cam = this.camera
      const keep = { p: cam.position.clone(), q: cam.quaternion.clone(), n: cam.near, f: cam.far }
      if (t < PORTAL_CROSS) {
        const k = kigaliPose(t, this.hallQ)
        cam.position.copy(hallToKigali(this.hallPos))
        cam.quaternion.copy(k.quat)
        cam.near = 1.5
        cam.far = 4e5
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
      }
      const alt = Math.max(1, cam.position.y)
      this.dress(s, sunset(t, 0), alt, lerp(0.75, 1.15, smooth(194, 199, t)), lerp(11.5, 22, smooth(194, 199, t)))
      s.sun.target.position.set(lerp(0, 1450, smooth(184, 188, t)), 20, 0)
      s.sun.target.updateMatrixWorld()
      this.city!.group.visible = alt < 9000
      s.clouds!.material.uniforms.uNear.value = 60
      s.sun.castShadow = t < 196
      air.uMistCol.value.multiply(new THREE.Color(1.3, 0.92, 0.7))
      air.uMistSun.value.multiply(new THREE.Color(1.5, 1.05, 0.6))
      air.uMistK.value = 0.00013 * (1 - smooth(1500, 9000, alt))
      air.uMistTop.value = -60
      air.uMistFall.value = 70
      r.render(s.scene, cam)
      cam.position.copy(keep.p)
      cam.quaternion.copy(keep.q)
      cam.near = keep.n
      cam.far = keep.f
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
    }
    if (this.hall && t > 107 && t < PORTAL_CROSS) {
      air.uMistK.value = 0
      this.hallScene.visible = true
      this.hall.group.visible = true
      if (t < 116) {
        // Still in the doorway: hall and palace share one space and one depth.
        r.render(this.hallScene, this.camera)
      } else {
        r.clearDepth()
        this.camera.far = 200
        this.camera.near = 0.06
        this.camera.updateProjectionMatrix()
        r.render(this.hallScene, this.camera)
      }
    }
    if (this.virunga && t >= STAGE_SWAP) {
      const s = this.virunga
      this.dress(s, sunset(t, 1), p.alt, lerp(1.15, 0.8, smooth(200, 206, t)), 22)
      s.sun.target.position.set(0, 0, 0)
      s.sun.target.updateMatrixWorld()
      this.forest!.group.visible = p.alt < 12000
      s.sun.castShadow = p.alt < 300
      s.clouds!.material.uniforms.uNear.value = 60
      s.clouds!.material.uniforms.uFade.value = 1 - smooth(6e4, 1.6e5, p.alt) * 0.55
      s.low!.visible = p.alt < 2e4
      s.low!.material.uniforms.uNear.value = p.alt < 60 ? 2 : 25
      s.low!.material.uniforms.uFade.value = 1 - smooth(6e3, 2e4, p.alt)
      air.uMistK.value = lerp(0.00035, 0.0075, 1 - smooth(25, 500, p.alt)) * (1 - smooth(6000, 26000, p.alt))
      air.uMistTop.value = lerp(-1650, 4, 1 - smooth(25, 500, p.alt))
      air.uMistFall.value = lerp(130, 16, 1 - smooth(25, 500, p.alt))
      r.clearDepth()
      r.render(s.scene, this.camera)
    }
    this.info.calls = r.info.render.calls
    this.info.triangles = r.info.render.triangles
  }

  private placeBodies(t: number, p: Pose) {
    // Both lie just beside the line of flight, so each fills part of the view as it goes by.
    const up = nyanzaPose(39, 0, () => 0).pos.clone().normalize()
    const side = new THREE.Vector3(0, 0, -1).cross(up).normalize()
    const fwd = new THREE.Vector3().crossVectors(up, side)
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(p.quat)
    // `edge` keeps a body from falling behind the camera: it stops just outside the view instead.
    const put = (m: THREE.Object3D, d: number, s: number, f: number, r: number, edge = 0) => {
      const at = up.clone().multiplyScalar(d).addScaledVector(side, s).addScaledVector(fwd, f).sub(p.pos)
      const depth = at.dot(ahead)
      const beside = at.clone().addScaledVector(ahead, -depth).length()
      if (edge && depth < beside * edge) at.addScaledVector(ahead, beside * edge - depth)
      const k = (this.camera.near * 30) / at.length()
      m.position.copy(this.camera.position).addScaledVector(at, k)
      m.scale.setScalar(r * k)
    }
    put(this.bodies.sun, 1.5e11, -6.2e9, 2.2e9, 1.15e9, 0.62)
    // Once past, its warm light lingers at the edge of view and dies away, so passing it never blinks.
    this.bodies.glow.material.uniforms.uA.value = 1 - smooth(38, 39, t)
    this.bodies.glow.position.copy(this.bodies.sun.position)
    this.bodies.glow.scale.copy(this.bodies.sun.scale).multiplyScalar(7)
    this.bodies.sun.visible = this.bodies.glow.visible = t < 39
    put(this.bodies.moon, 3.84e8, 9.5e6, 1.5e6, 1.9e6)
    this.bodies.moon.visible = t > 39 && t < 42.6
    this.bodies.moon.rotation.y = 2.2
    this.solarLight.position.copy(this.camera.position).add(new THREE.Vector3(sunEast(t) - 0.5, sunHeight(t), 0.7).normalize().multiplyScalar(1e3))
    this.solarLight.target.position.copy(this.camera.position)
    this.solarLight.target.updateMatrixWorld()
  }
}

/** Evening light over Kigali, from behind and to the left of the camera; full morning light in the forest; then dawn once more from high above. */
function sunset(t: number, _k: number) {
  const h = lerp(lerp(lerp(0.12, 0.3, smooth(194, 206, t)), 0.85, smooth(207, 210, t)), 0.13, smooth(214, 224, t))
  // From the west north west over the city, round to the east for the morning in the forest.
  const k = smooth(195, 205, t)
  if (k < 1) { const a = lerp(-2.42, 0.26, k); return new THREE.Vector3(Math.cos(a), lerp(0.15, h, k), Math.sin(a)) }
  return new THREE.Vector3(0.93, h, 0.25 - 0.75 * smooth(214, 225, t))
}
const exposure = track([[0, 1.0], [38.6, 1.0], [40.6, 0.34], [44, 0.17], [53, 0.185], [58, 0.38], [70, 0.46], [78, 0.44], [106, 0.44], [111, 0.75], [115, 1.0], [160, 1.0], [168, 0.56], [172, 0.54], [178, 0.6], [196, 0.56], [200, 0.42], [206, 0.44], [209.5, 0.66], [212, 0.7], [214.5, 0.55], [220, 0.44], [228, 0.6]])
const bloomAmount = track([[0, 0.75], [22, 0.6], [38, 0.7], [41, 0.2], [44, 0.1], [57, 0.12], [106, 0.12], [114, 0.35], [146, 0.3], [170, 0.4], [180, 0.22], [206, 0.18], [228, 0.35]])
