/** The Virunga forest: hagenia, bamboo, ferns and mist on the real slope between Karisimbi and Bisoke, and a gorilla family. */
import * as THREE from 'three'
import { type Ape, Gorillas } from './gorillas'
import { type Parts, scatter, treeKinds } from './props'
import type { Terrain } from './terrain'
import { lerp, merge, mobile, paint, rng } from './util'

/** The clearing, and the way the camera comes in: from the south east, looking north west to Bisoke. */
export const VIEW = new THREE.Vector2(-0.76, -0.65).normalize()

export class Virunga {
  group = new THREE.Group()
  private family: Gorillas
  constructor(t: Terrain, p: Parts) {
    const h = (x: number, z: number) => t.height(x, z)
    // Along the view line the forest stands back, so there is a way through.
    const aisle = (x: number, z: number) => {
      const along = x * VIEW.x + z * VIEW.y
      const side = Math.abs(-x * VIEW.y + z * VIEW.x)
      return along < 9 && along > -150 ? side < 4.2 + Math.max(0, -along - 40) * 0.06 : Math.hypot(x, z) < 8
    }
    const ring = (a: number, b: number) => (r: () => number): [number, number] | null => {
      const an = r() * 6.2832
      const d = lerp(a, b, r() ** 1.5)
      const x = Math.cos(an) * d
      const z = Math.sin(an) * d
      return aisle(x, z) ? null : [x, z]
    }
    const k = mobile ? 0.35 : 1
    this.group.add(
      scatter(treeKinds.hagenia(), 70, 41, ring(9, 60), h, [1.0, 1.9], 0.008, true),
      scatter(treeKinds.hageniaFar(), 800 * k, 40, ring(55, 560), h, [1.0, 1.9], 0.008),
      scatter(treeKinds.bamboo(), 420 * k, 42, ring(9, 260), h, [0.8, 1.4], 0.02),
      scatter(treeKinds.figFar(), 2700 * k, 43, ring(260, 3800), h, [1.0, 2.0], 0.004),
      scatter(treeKinds.fern(), 2900 * k, 44, (r) => { const a = r() * 6.28; const d = lerp(2.6, 80, r() ** 1.7); const x = Math.cos(a) * d; const z = Math.sin(a) * d; const s = Math.abs(-x * VIEW.y + z * VIEW.x); return s < 1.6 && x * VIEW.x + z * VIEW.y < 3 ? null : Math.hypot(x, z) < 5.6 ? null : [x, z] }, h, [0.45, 1.05], 0.05),
      scatter(treeKinds.grass(), 7000 * k, 45, (r) => { const a = r() * 6.28; const d = 26 * Math.sqrt(r()); return [Math.cos(a) * d, Math.sin(a) * d] }, h, [0.35, 0.8], 0.3),
    )
    this.group.add(scatter(broadleaf(), 4200 * k, 46, (r) => { const a = r() * 6.28; const d = lerp(1.6, 34, r() ** 1.4); const x = Math.cos(a) * d; const z = Math.sin(a) * d; const s = Math.abs(-x * VIEW.y + z * VIEW.x); const al = x * VIEW.x + z * VIEW.y; return (s < 2.1 && al < 0.6) || (al < 3 && al > 0.2 && s < 4.4) || (d < 14 && r() < 0.45) ? null : [x, z] }, h, [0.4, 0.95], 0.06))
    const fill = new THREE.PointLight('#ffe9c8', 18, 16, 1.5)
    fill.position.set(-VIEW.x * 5.5, h(-VIEW.x * 5.5, -VIEW.y * 5.5) + 4.2, -VIEW.y * 5.5)
    this.group.add(fill)
    // x, z, facing, size. The silverback sits in the middle of his family.
    const f = Math.atan2(-VIEW.x, -VIEW.y)
    const at = (along: number, side: number): [number, number] => [VIEW.x * along - VIEW.y * side, VIEW.y * along + VIEW.x * side]
    const ape = (along: number, side: number, turn: number, size: number, more: Partial<Ape>): Ape => { const [x, z] = at(along, side); return { pose: 'sit', x, z, face: f + turn, look: f, size, ...more } }
    const across = Math.atan2(-VIEW.y, VIEW.x)
    this.family = new Gorillas([
      ape(1.0, -0.75, 0.95, 1.16, { pose: 'stand', silver: true }),
      ape(1.9, 1.35, -0.15, 1.08, { silver: true }),
      ape(2.9, -2.9, 0.5, 0.86, { eating: true }),
      ape(0.35, 1.95, -0.5, 0.46, {}),
      ape(0.2, 0.75, -0.9, 0.42, { pose: 'stand' }),
      ape(3.2, 3.5, -0.6, 0.84, { eating: true }),
      // One young adult crosses behind.
      ape(6.2, 0, 0, 0.9, { pose: 'stand', walk: (time) => { const w = ((time * 0.045) % 1) * 15 - 7.5; const [x, z] = at(6.2, w); return { x, z, face: across, stride: time * 2.4 } } }),
    ], p, h)
    this.group.add(this.family.group)
  }
  update(time: number) { this.family.update(time) }
}

/** Broad leaved undergrowth: the thick green the family sits in. */
function broadleaf() {
  const parts: THREE.BufferGeometry[] = []
  const r = rng(12)
  for (let i = 0; i < 8; i++) {
    const L = 0.34 + r() * 0.3
    const leaf = new THREE.PlaneGeometry(1, 1, 2, 4).translate(0, 0.5, 0)
    const q = leaf.attributes.position
    const rise = 0.5 + r() * 0.75
    for (let k = 0; k < q.count; k++) {
      const v = q.getY(k)
      const w = Math.sin(Math.min(1, v * 0.96 + 0.05) * Math.PI) ** 0.75 * 0.46
      const u = q.getX(k) * 2
      q.setXYZ(k, u * w * L * 0.8, 0.12 + v * L * rise - v * v * L * 0.55 + Math.abs(u) * w * 0.12, 0.05 + v * L * 1.05)
    }
    leaf.rotateY(i * 2.4 + r())
    leaf.computeVertexNormals()
    const nn = leaf.attributes.normal
    for (let k = 0; k < nn.count; k++) if (Math.hypot(nn.getX(k), nn.getY(k), nn.getZ(k)) < 0.05) nn.setXYZ(k, 0, 1, 0)
    const c = new THREE.Color(['#2c4c1a', '#3a5e22', '#214316', '#4a6c28'][i % 4])
    parts.push(paint(leaf, (_x, y) => c.clone().multiplyScalar(0.45 + 1.1 * y)))
  }
  return merge(parts)
}
