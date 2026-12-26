/**
 * The dancers: intore in pale manes, leopard print and yellow cloth; women in the blue umushanana; men in white shirts
 * and spotted cloth. Every figure is one skeleton, and the cloth follows its knees and its turns.
 */
import * as THREE from 'three'
import { inAir } from './air'
import { canvas, drumGeometry, Limb, mirror, type Parts, vertexPaint } from './props'
import { clamp, instanced, mat, rng, smooth } from './util'

export type Kind = 'intore' | 'woman' | 'man' | 'drummer'
export interface Place { kind: Kind; x: number; z: number; face: number }
const THIGH = 0.42
const SHIN = 0.42
const HIP = 0.92

// Woven patterns -------------------------------------------------------------------------------
const dots = () => canvas(1024, 512, (g) => {
  g.fillStyle = '#0d0c0f'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#f3efe6'
  for (let j = 0; j < 12; j++) for (let i = 0; i < 22; i++) { g.beginPath(); g.arc((i + (j % 2) * 0.5 + 0.25) * (1024 / 22), (j + 0.5) * (512 / 12), 13, 0, 7); g.fill() }
}, [1, 1])
const leopard = () => canvas(1024, 256, (g) => {
  g.fillStyle = '#d9a75c'; g.fillRect(0, 0, 1024, 256)
  const r = rng(31)
  for (let k = 0; k < 420; k++) {
    const x = r() * 1024, y = r() * 256, s = 8 + r() * 8, a = r() * 6.28
    g.fillStyle = '#a86a2c'; g.beginPath(); g.ellipse(x, y, s * 0.75, s * 0.6, a, 0, 7); g.fill()
    g.strokeStyle = '#1b110b'; g.lineWidth = 5.5
    for (let q = 0; q < 3; q++) { const b = a + q * 2.1; g.beginPath(); g.arc(x, y, s, b, b + 1.35); g.stroke() }
  }
}, [1, 1])
const apronCloth = () => canvas(1024, 512, (g) => {
  g.fillStyle = '#f2eee6'; g.fillRect(0, 0, 1024, 512)
  g.fillStyle = '#0d0c0f'
  // The stacked zigzag blocks down the front panel, and a black border along the hem.
  for (const cx of [560]) for (let k = 0; k < 4; k++) { const y = 70 + k * 92; g.beginPath(); g.moveTo(cx - 96, y); g.lineTo(cx - 48, y + 44); g.lineTo(cx, y); g.lineTo(cx + 48, y + 44); g.lineTo(cx + 96, y); g.lineTo(cx + 96, y + 40); g.lineTo(cx + 48, y + 84); g.lineTo(cx, y + 40); g.lineTo(cx - 48, y + 84); g.lineTo(cx - 96, y + 40); g.fill() }
  for (let i = 0; i < 64; i++) g.fillRect(i * 16, 492, 8, 20)
  g.fillRect(0, 484, 1024, 6)
}, [1, 1])

/** Skin, with everything drawn on it kept crisp: hair, brows and lips, or a cotton shirt or top. */
const drawn = {
  head: `float ear = step(0.0715, abs(vO.x)) * step(vO.y, 0.172) * step(-0.034, vO.z) * step(vO.z, 0.014);
    float z = vO.z; float line = z < -0.05 ? mix(0.07, 0.085, (z + 0.12) / 0.07) : z < -0.02 ? mix(0.085, 0.125, (z + 0.05) / 0.03) : z < 0.02 ? mix(0.125, 0.168, (z + 0.02) / 0.04) : z < 0.045 ? mix(0.168, 0.206, (z - 0.02) / 0.025) : mix(0.206, 0.236, clamp((z - 0.045) / 0.025, 0.0, 1.0));
    float g = texture2D(uNoise, vO.xy * 9.0 + vO.z * 7.0).a; float hair = smoothstep(-0.006, 0.006, vO.y - line + (g - 0.5) * 0.006) * (1.0 - ear);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0045, 0.0035, 0.0035) * (0.7 + 0.9 * g), hair);
    float ax = abs(vO.x); float brow = smoothstep(0.0042, 0.0018, abs(vO.y - 0.1722 - 0.0035 * sin(clamp((ax - 0.012) / 0.038, 0.0, 1.0) * 3.0))) * smoothstep(0.011, 0.016, ax) * smoothstep(0.052, 0.042, ax) * step(0.05, vO.z);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006, 0.0045, 0.004), brow * 0.85);
    float lip = smoothstep(1.0, 0.8, length(vec2(vO.x / 0.0245, (vO.y - 0.0905) / (vO.y > 0.0905 ? 0.0145 * (1.0 - 0.18 * exp(-vO.x * vO.x * 60000.0)) : 0.0135)))) * step(0.078, vO.z); bool tooth = diffuseColor.r > 0.4;
    if (!tooth) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.045, 0.037), lip * 0.7);`,
  shirt: `float nd = length(vec3(vO.x, vO.y - 1.478, vO.z + 0.012)); if (nd > 0.084 && vO.y < 1.5) { vec3 c = vec3(0.86, 0.84, 0.79); if (nd < 0.093) c = vec3(0.01);
    float bx = vO.x - 0.066; if (vO.z > 0.0 && abs(bx) < 0.021) { vec2 q = vec2(bx, vO.y) / 0.0105; if (abs(abs(bx) - 0.0195) < 0.0017) c = vec3(0.01); else if (abs(bx) < 0.0158 && mod(floor(q.x) + floor(q.y), 2.0) < 0.5) c = vec3(0.01); }
    diffuseColor.rgb = c; }`,
  sleeve: `if (diffuseColor.r > 0.3) { float a = atan(vO.x, vO.z) * 5.1; if (vO.y < -0.145 && vO.y > -0.166 && mod(floor(a) + floor((vO.y + 0.166) / 0.0105), 2.0) < 0.5) diffuseColor.rgb = vec3(0.01); }`,
  top: `float ax = abs(vO.x); float edge = 1.335 + 0.09 * pow(clamp((ax - 0.045) / 0.05, 0.0, 1.0), 2.0); bool strap = ax > 0.058 && ax < 0.108 && vO.y > 1.3; bool gold = diffuseColor.r > 0.25; if (!gold && ((vO.y < edge && ax < 0.128) || strap)) diffuseColor.rgb = vec3(0.86, 0.85, 0.82);`,
}
const body = (kind: keyof typeof drawn) => inAir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), {
  key: 'body' + kind,
  extra: (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <color_fragment>', `#include <color_fragment>\n{ ${drawn[kind]} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (min(diffuseColor.r, diffuseColor.b) > 0.4 || diffuseColor.r < 0.012) roughnessFactor = 0.9;')
  },
})

export const headSkin = () => body('head')

/** Cloth that swings: each figure passes the lift of both knees and its sway. */
function cloth(o: THREE.MeshPhysicalMaterialParameters, kind: string, layer = 0) {
  return inAir(new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, ...o }), {
    key: 'cloth' + kind + layer,
    extra: (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMove; attribute float aPhase;').replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        { // The leg under the cloth: hip to knee, then the cloth hangs from the knee.
          float y0 = position.y; float ft = smoothstep(-0.1, 0.02, position.z); float zNew = transformed.z;
          for (int i = 0; i < 2; i++) { float s = i == 0 ? aMove.x : aMove.y; float side = i == 0 ? 1.0 : -1.0; float c = sqrt(1.0 - s * s); float ky = 0.92 - 0.42 * c, kz = 0.42 * s;
            float t = clamp((0.92 - y0) / (0.42 * c), 0.0, 1.0); float zl = kz * t * (1.0 - 0.3 * smoothstep(0.0, 0.45, ky - y0)); float dx = (position.x - side * (0.09 + 0.05 * s * t)) / 0.15;
            float need = zl + (0.122 + ${layer.toFixed(3)} + 0.02 * (1.0 - t)) * (1.0 - 0.55 * dx * dx); float w = smoothstep(1.35, 0.55, abs(dx)) * ft * smoothstep(1.0, 0.9, y0);
            zNew = max(zNew, mix(transformed.z, need, w)); }
          transformed.z = zNew; }
        { float u = clamp((1.0 - position.y) / 0.9, 0.0, 1.0); float up = step(1.04, position.y); u *= 1.0 - up;
          vec2 hang = aMove.zw * u * u; float w = sin(u * 5.0 - uTime * 5.5 + aPhase + position.x * 9.0) * 0.022 * u * u;
          transformed.x += hang.x * 0.22 + w; transformed.z += w * 0.6;
          // Spinning, the hem flies out and trails behind the turn.
          float sp = abs(hang.y); transformed.xz *= 1.0 + sp * 0.42; float c = cos(hang.y * 0.5), n = sin(hang.y * 0.5); transformed.xz = mat2(c, n, -n, c) * transformed.xz; transformed.y += sp * 0.07; }`)
    },
  })
}
class Cloth extends Limb {
  move: THREE.InstancedBufferAttribute
  constructor(g: THREE.BufferGeometry, m: THREE.Material, n: number) {
    const q = g.clone()
    const mv = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)
    q.setAttribute('aMove', mv)
    q.setAttribute('aPhase', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i * 1.7), 1))
    super(q, m, n)
    this.move = mv
  }
  done() { super.done(); this.move.needsUpdate = true }
}

const at = (parent: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().multiplyMatrices(parent, mat(x, y, z, ry, 1, rx, rz))
interface Arm { up: number; swing: number; roll?: number; bend: number; flex?: number }

export class Dancers {
  group = new THREE.Group()
  private L: Record<string, Limb> = {}
  private slot: Array<Record<string, number>> = []
  private used: Record<string, number> = {}

  constructor(private who: Place[], p: Parts, private ground = 0, shadow = true) {
    const N = (...k: Kind[]) => who.filter((w) => k.includes(w.kind)).length
    const skin = vertexPaint({ rough: 0.58 })
    const both = vertexPaint({ rough: 0.8, side: THREE.DoubleSide })
    const add = (k: string, g: THREE.BufferGeometry, m: THREE.Material, n: number, c = false) => { if (!n) return; this.L[k] = c ? new Cloth(g, m, n) : new Limb(g, m, n); this.L[k].mesh.castShadow = this.L[k].mesh.receiveShadow = shadow; this.group.add(this.L[k].mesh); this.used[k] = 0 }
    const [I, W, M, D] = [N('intore'), N('woman'), N('man'), N('drummer')]
    add('headMan', p.headMan, body('head'), I + M + D); add('headWoman', p.headWoman, body('head'), W); add('mane', p.mane, both, I)
    add('torsoIntore', p.torsoIntore, skin, I); add('band', p.browBand, skin, I); add('torsoShirt', p.torsoShirt, body('shirt'), M + D); add('torsoWoman', p.torsoWoman, body('top'), W)
    add('upL', p.upperArm, skin, I + W); add('upR', mirror(p.upperArm), skin, I + W); add('slL', p.sleeveArm, body('sleeve'), M + D); add('slR', mirror(p.sleeveArm), body('sleeve'), M + D)
    add('foL', p.foreArm, skin, I + W + M); add('foR', mirror(p.foreArm), skin, W + M); add('grL', p.gripArm, skin, D); add('grR', mirror(p.gripArm), skin, I + D)
    add('thL', p.thigh, skin, who.length); add('thR', mirror(p.thigh), skin, who.length)
    add('shin', p.shin, skin, (W + D) * 2); add('bells', p.shinBells, skin, (I + M) * 2)
    add('yellow', p.skirtYellow, cloth({ color: '#f5b90c', roughness: 0.42, sheen: 1, sheenRoughness: 0.4, sheenColor: '#ffe38a' }, 'satin'), I, true)
    add('leopard', p.wrapLeopard, cloth({ map: leopard(), roughness: 0.85 }, 'print', 0.014), I, true); add('belt', p.beltIntore, cloth({ roughness: 0.8 }, 'plain', 0.03), I, true)
    add('dots', p.skirtDots, cloth({ map: dots(), roughness: 0.8 }, 'print'), M + D, true); add('apron', p.apron, cloth({ map: apronCloth(), roughness: 0.8 }, 'print', 0.016), M + D, true)
    const silk = { color: '#0c8ae0', roughness: 0.38, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#7fd0ff') }
    add('blue', p.skirtBlue, cloth(silk, 'satin'), W, true); add('sash', p.sash, cloth(silk, 'satin'), W, true)
    add('beadL', p.beads, skin, I + W); add('beadR', mirror(p.beads), skin, I + W); add('cuff', p.cuff, both, I); add('spear', p.spear, both, I)
    add('stick', new THREE.CylinderGeometry(0.011, 0.014, 0.46, 7).translate(0, 0.16, 0), inAir(new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.7 })), D * 2)
    // Small things cast no shadow of their own.
    for (const k of ['band', 'belt', 'beadL', 'beadR', 'cuff', 'stick', 'leopard', 'apron', 'bells', 'shin', 'thL', 'thR', 'grL']) if (this.L[k]) this.L[k].mesh.castShadow = false
    for (const _ of who) this.slot.push({})
    if (D) {
      const drums = instanced(drumGeometry(), vertexPaint({ rough: 0.75 }), who.filter((w) => w.kind === 'drummer').map((w) => mat(w.x + Math.sin(w.face) * 0.56, 0.04, w.z + Math.cos(w.face) * 0.56, w.face * 3)))
      drums.castShadow = drums.receiveShadow = shadow
      this.group.add(drums)
    }
  }
  private put(i: number, k: string, m: THREE.Matrix4, tag = k) {
    const s = (this.slot[i][tag] ??= this.used[k]++)
    this.L[k].put(s, m)
    return s
  }
  private arm(i: number, chest: THREE.Matrix4, side: 1 | -1, wide: number, a: Arm, up: string, low: string) {
    const S = side > 0 ? 'L' : 'R'
    const u = at(chest, side * wide, 1.405, -0.004, a.roll ?? 0, side * a.swing, side * a.up)
    this.put(i, up + S, u)
    const f = at(u, 0, -0.282, 0, a.flex ?? 0, 0, side * a.bend)
    this.put(i, low + S, f)
    return f
  }

  update(time: number) {
    const beat = time * 2.05 * Math.PI // one stamp each half turn, at the tempo of the recorded drums
    this.who.forEach((w, i) => {
      const seed = i * 2.399
      const still = w.kind === 'drummer'
      const big = w.kind === 'intore' ? smooth(-0.1, 0.8, Math.sin(time * 0.47 + (w.x > 0 ? 0.4 : 0) + w.z * 0.05)) : 0
      const ph = beat + (w.kind === 'intore' ? (Math.round(w.x + w.z) % 2) * Math.PI : 0)
      const s = Math.sin(ph)
      // Knees: the lifted leg, and a soft bend in the one that carries the weight.
      const high = still ? 0.06 : w.kind === 'intore' ? 0.62 + 0.55 * big : w.kind === 'man' ? 0.62 : 0.4
      const base = still ? 0.12 : w.kind === 'intore' ? 0.24 : 0.2
      const lift = [base + high * Math.max(0, s) ** 1.2, base + high * Math.max(0, -s) ** 1.2]
      const fold = [base * 2 + high * 1.55 * Math.max(0, s), base * 2 + high * 1.55 * Math.max(0, -s)]
      const reach = (k: number) => THIGH * Math.cos(lift[k]) + SHIN * Math.cos(fold[k] - lift[k]) + 0.08
      const hop = w.kind === 'intore' ? 0.16 * big * Math.abs(Math.cos(ph)) ** 2 * (Math.sin(ph * 0.5) > 0 ? 1 : 0.25) : 0
      const y = Math.max(reach(0), reach(1)) - HIP + hop
      // Women turn on the spot now and then, and the silk flies out.
      const cyc = (time * 0.075 + (Math.round(w.z * 0.5) % 3) / 3 + 1) % 1
      const spin = w.kind === 'woman' ? smooth(0.7, 0.92, cyc) * Math.PI * 2 : 0
      const speed = w.kind === 'woman' ? Math.sin(clamp((cyc - 0.7) / 0.22) * Math.PI) : 0
      const swayX = Math.sin(beat * 0.5 + seed * (w.kind === 'intore' ? 1 : 0.15))
      const face = w.face + spin + (still ? 0 : 0.22 * Math.sin(time * 0.55 + seed))
      const root = mat(w.x + (still ? 0 : 0.14 * swayX), y + this.ground, w.z + (still ? 0 : 0.1 * Math.sin(time * 0.6 + seed)), face, 1.0 + 0.035 * Math.sin(seed * 5))
      const lean = w.kind === 'intore' ? 0.1 + 0.08 * big : w.kind === 'man' ? 0.09 : still ? 0.12 : 0.05
      const hips = at(root, 0, HIP, 0, 0, 0, 0.05 * swayX)
      const pelvis = at(hips, 0, -HIP, 0)
      const chest = at(at(root, 0, HIP, 0, lean + 0.03 * Math.abs(s), 0.1 * swayX, (w.kind === 'woman' ? -0.13 : -0.07) * swayX), 0, -HIP, 0)
      for (const k of [0, 1]) {
        const side = k ? -1 : 1
        const t = at(pelvis, side * 0.088, HIP, 0, -lift[k], side * 0.1, side * 0.05)
        this.put(i, k ? 'thR' : 'thL', t)
        this.put(i, w.kind === 'woman' || still ? 'shin' : 'bells', at(t, 0, -THIGH, 0.004, fold[k]), 'shin' + k)
      }
      const drape = (n: string) => { const j = this.put(i, n, pelvis); (this.L[n] as Cloth).move.setXYZW(j, Math.sin(lift[0]), Math.sin(lift[1]), still ? 0 : swayX * 0.5, speed * 1.4) }
      const head = (rx: number, ry: number, rz: number) => at(chest, 0, 1.515, -0.008, rx, ry, rz)

      if (w.kind === 'intore') {
        drape('yellow'); drape('leopard'); drape('belt')
        this.put(i, 'torsoIntore', chest)
        const whip = beat * 0.5 + seed * 0.3
        const h = head(-0.04 + 0.1 * Math.sin(whip * 2), 0.3 * Math.sin(whip), 0.16 * Math.cos(whip) * (0.4 + big))
        this.put(i, 'headMan', h); this.put(i, 'band', h)
        // The mane follows a moment later than the head.
        this.put(i, 'mane', at(h, 0, 0, 0, 0.06 * Math.sin(whip * 2 - 0.9) - 0.05 - 0.12 * hop, 0.1 * Math.sin(whip - 0.9), 0.16 * Math.sin(whip - 0.9) * (0.5 + big)))
        const f = this.arm(i, chest, -1, 0.178, { up: 1.62 + 0.28 * big + 0.12 * s, swing: -0.25 + 0.1 * swayX, bend: 0.28 + 0.15 * s }, 'up', 'gr')
        this.put(i, 'spear', at(f, 0.03, -0.35, 0.0, 2.45, 0, 0.12))
        const g = this.arm(i, chest, 1, 0.178, { up: 1.18 - 0.1 * s + 0.15 * big, swing: -0.35 - 0.1 * swayX, bend: 0.1 + 0.1 * s }, 'up', 'fo')
        this.put(i, 'cuff', g); this.put(i, 'beadL', g); this.put(i, 'beadR', f)
      } else if (w.kind === 'woman') {
        drape('blue')
        const sa = this.put(i, 'sash', chest); (this.L.sash as Cloth).move.setXYZW(sa, 0, 0, swayX * 0.2, speed * 0.3)
        this.put(i, 'torsoWoman', chest)
        this.put(i, 'headWoman', head(-0.08, 0.22 * swayX, 0.14 * Math.sin(beat * 0.5 + 0.6)))
        // Arms open wide like the horns of the inyambo, one rising as the other falls.
        const wave = Math.sin(beat * 0.5 + Math.round(w.z) * 0.12)
        for (const side of [1, -1] as const) {
          const k = wave * side
          const f = this.arm(i, chest, side, 0.158, { up: 1.55 + 0.3 * k, swing: -0.22 - 0.12 * k, bend: 0.22 + 0.42 * Math.max(0, k) - 0.18 * Math.max(0, -k), flex: 0 }, 'up', 'fo')
          this.put(i, side > 0 ? 'beadL' : 'beadR', f)
        }
      } else if (w.kind === 'man') {
        drape('dots'); drape('apron')
        this.put(i, 'torsoShirt', chest)
        this.put(i, 'headMan', head(0.02, 0.35 * Math.sin(beat * 0.25 + seed), 0.08 * s))
        const wave = Math.sin(beat * 0.5 + 0.5)
        for (const side of [1, -1] as const) this.arm(i, chest, side, 0.18, { up: 1.42 + 0.2 * wave * side, swing: -0.4 - 0.18 * wave * side, bend: 0.12 + 0.2 * wave * side }, 'sl', 'fo')
      } else {
        drape('dots'); drape('apron')
        this.put(i, 'torsoShirt', chest)
        this.put(i, 'headMan', head(0.16 + 0.06 * s, 0.2 * Math.sin(time * 0.7 + seed), 0.05 * s))
        const q = beat * (i % 3 === 0 ? 2 : 1) + i * 0.1
        for (const side of [1, -1] as const) {
          const k = Math.pow(clamp(Math.sin(q) * side), 0.8)
          const f = this.arm(i, chest, side, 0.18, { up: 0.2 + 0.12 * k, swing: 0, roll: -0.12 - 0.36 * k, bend: 0, flex: -0.95 - 0.35 * k }, 'sl', 'gr')
          this.put(i, 'stick', at(f, -0.03 * side, -0.35, 0.02, 2.15, 0.1 * side, 0), 'stick' + side)
        }
      }
    })
    for (const k in this.L) this.L[k].done()
  }
}
