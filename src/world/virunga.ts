/** The Virunga forest: hagenia, bamboo, ferns and mist on the real slope between Karisimbi and Bisoke, and a gorilla family. */
import * as THREE from 'three'
import { Limb, type Parts, scatter, treeKinds, vertexPaint } from './props'
import type { Terrain } from './terrain'
import { lerp, mat, mobile } from './util'

/** The clearing, and the way the camera comes in: from the south east, looking north west to Bisoke. */
export const VIEW = new THREE.Vector2(-0.76, -0.65).normalize()

export class Virunga {
  group = new THREE.Group()
  private limbs: Record<string, Limb> = {}
  private sitters: Array<[number, number, number, number]>
  private h: (x: number, z: number) => number
  constructor(t: Terrain, p: Parts) {
    const h = (this.h = (x: number, z: number) => t.height(x, z))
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
      scatter(treeKinds.fern(), 4200 * k, 44, (r) => { const a = r() * 6.28; const d = lerp(2.6, 80, r() ** 1.7); const x = Math.cos(a) * d; const z = Math.sin(a) * d; const s = Math.abs(-x * VIEW.y + z * VIEW.x); return s < 1.6 && x * VIEW.x + z * VIEW.y < 3 ? null : Math.hypot(x, z) < 5.6 ? null : [x, z] }, h, [0.45, 1.05], 0.05),
      scatter(treeKinds.grass(), 7000 * k, 45, (r) => { const a = r() * 6.28; const d = 26 * Math.sqrt(r()); return [Math.cos(a) * d, Math.sin(a) * d] }, h, [0.35, 0.8], 0.3),
    )
    const fill = new THREE.PointLight('#ffe9c8', 18, 16, 1.5)
    fill.position.set(-VIEW.x * 5.5, h(-VIEW.x * 5.5, -VIEW.y * 5.5) + 4.2, -VIEW.y * 5.5)
    this.group.add(fill)
    // x, z, facing, size. The silverback sits in the middle of his family.
    const f = Math.atan2(-VIEW.x, -VIEW.y)
    const at = (along: number, side: number): [number, number] => [VIEW.x * along - VIEW.y * side, VIEW.y * along + VIEW.x * side]
    this.sitters = [[...at(1.0, 0.2), f + 0.12, 1.12], [...at(2.6, -2.5), f - 0.5, 0.86], [...at(2.0, 2.7), f + 0.7, 0.8], [...at(0.1, 1.65), f + 0.3, 0.44], [...at(-0.3, -1.5), f - 0.2, 0.38]] as Array<[number, number, number, number]>
    const m = vertexPaint({ rough: 0.95 })
    const add = (n: string, geo: string, c: number) => { this.limbs[n] = new Limb(p[geo], m, c); this.group.add(this.limbs[n].mesh) }
    add('sit', 'gorillaSit', this.sitters.length); add('arm', 'gorillaArm', this.sitters.length); add('head', 'gorillaHead', this.sitters.length + 1)
    add('walk', 'gorillaWalk', 1); add('fore', 'gorillaFore', 2); add('hind', 'gorillaHind', 2)
  }
  update(time: number, t: number) {
    const L = this.limbs
    this.sitters.forEach(([x, z, a, s], i) => {
      const breath = Math.sin(time * 1.15 + i * 1.9)
      const root = mat(x, this.h(x, z) - 0.05, z, a, [s * (1 + 0.012 * breath), s * (1 + 0.008 * breath), s * (1 + 0.02 * breath)], 0.02 * breath, 0.02 * Math.sin(time * 0.3 + i))
      L.sit.set(i, root, 0, 0, 0)
      const chew = Math.max(0, Math.sin(time * 0.5 + i * 1.3))
      L.arm.set(i, root, 0.45, 1.08, 0.04, 0.12 - 0.75 * chew ** 2, -0.15 - 0.25 * chew, 0)
      // Now and then they look up, straight at you.
      const look = Math.sin(time * 0.33 + i * 2.1)
      L.head.set(i, root, 0, 1.36, 0.13, 0.16 - 0.14 * look + 0.02 * Math.sin(time * 5 + i), 0.5 * Math.sin(time * 0.21 + i * 1.7) * (1 - Math.max(0, look)), 0)
    })
    // One young adult crosses behind.
    const along = 6.2
    const w = ((time * 0.045 + t * 0.03) % 1) * 15 - 7.5
    const x = VIEW.x * along - VIEW.y * w
    const z = VIEW.y * along + VIEW.x * w
    const dir = Math.atan2(-VIEW.y, VIEW.x)
    const g = time * 3.1
    const root = mat(x, this.h(x, z) + 0.02 * Math.abs(Math.sin(g)), z, dir, 0.92, 0, 0.02 * Math.sin(g))
    L.walk.set(0, root, 0, 0, 0)
    L.head.set(this.sitters.length, root, 0, 1.02, 0.86, 0.1, 0.4 * Math.sin(time * 0.3), 0)
    L.fore.set(0, root, 0.24, 0.98, 0.45, 0.42 * Math.sin(g)); L.fore.set(1, root, -0.24, 0.98, 0.45, -0.42 * Math.sin(g))
    L.hind.set(0, root, 0.2, 0.72, -0.42, -0.4 * Math.sin(g)); L.hind.set(1, root, -0.2, 0.72, -0.42, 0.4 * Math.sin(g))
    for (const k in L) L[k].done()
  }
}
