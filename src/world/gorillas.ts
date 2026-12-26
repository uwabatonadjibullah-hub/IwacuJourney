/** A mountain gorilla family, built from the owner's photos: the great silverback on his knuckles, one resting, and the young. */
import * as THREE from 'three'
import { FurLimb } from './fur'
import type { Parts } from './props'
import { mirror } from './props'
import { mat } from './util'

export interface Ape { pose: 'stand' | 'sit'; x: number; z: number; face: number; size: number; silver?: boolean; /** The way to the visitor, for a glance. */ look?: number; eating?: boolean; walk?: (t: number) => { x: number; z: number; face: number; stride: number } }
const at = (parent: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) => new THREE.Matrix4().multiplyMatrices(parent, mat(x, y, z, ry, s, rx, rz))

export class Gorillas {
  group = new THREE.Group()
  private L: Record<string, FurLimb> = {}
  private slot: Array<Record<string, number>> = []
  private used: Record<string, number> = {}
  constructor(private who: Ape[], p: Parts, private height: (x: number, z: number) => number) {
    const n = (f: (a: Ape) => boolean) => who.filter(f).length
    const add = (k: string, g: THREE.BufferGeometry, c: number) => { if (!c) return; this.L[k] = new FurLimb(g, c); this.used[k] = 0; this.group.add(this.L[k].mesh) }
    const S = n((a) => a.pose === 'stand' && !!a.silver), B = n((a) => a.pose === 'stand' && !a.silver), SS = n((a) => a.pose === 'sit' && !!a.silver), SB = n((a) => a.pose === 'sit' && !a.silver), E = n((a) => a.pose === 'sit' && !!a.eating)
    add('head', p.gorillaHead, who.length)
    add('trunkSilver', p.gorillaWalk, S); add('trunkBlack', p.gorillaWalkBlack, B)
    add('foreL', p.gorillaFore, S + B); add('foreR', mirror(p.gorillaFore), S + B)
    add('hindSilverL', p.gorillaHind, S); add('hindSilverR', mirror(p.gorillaHind), S); add('hindBlackL', p.gorillaHindBlack, B); add('hindBlackR', mirror(p.gorillaHindBlack), B)
    add('sitSilver', p.gorillaSit, SS); add('sitBlack', p.gorillaSitBlack, SB)
    add('eat', p.gorillaArm, E); add('restL', p.gorillaRest, SS + SB - E); add('restR', mirror(p.gorillaRest), SS + SB)
    for (const _ of who) this.slot.push({})
  }
  private put(i: number, k: string, m: THREE.Matrix4) { this.L[k].put((this.slot[i][k] ??= this.used[k]++), m) }

  update(time: number) {
    this.who.forEach((a, i) => {
      const seed = i * 1.93
      const breath = Math.sin(time * 1.1 + seed)
      const w = a.walk?.(time)
      const x = w?.x ?? a.x, z = w?.z ?? a.z, face = w?.face ?? a.face
      const g = w?.stride ?? 0
      const root = mat(x, this.height(x, z), z, face, a.size)
      // The young have larger heads for their bodies.
      const big = a.size < 0.8 ? 1.16 + (0.8 - a.size) * 0.5 : 1
      // They turn slowly, pause, and now and then look straight at you.
      const gaze = Math.sin(time * 0.27 + seed * 2)
      const turn = 0.55 * Math.sin(time * 0.19 + seed * 1.7) * (1 - Math.max(0, gaze) ** 0.5)
      if (a.pose === 'stand') {
        const kind = a.silver ? 'Silver' : 'Black'
        const roll = w ? 0.035 * Math.sin(g) : 0.012 * Math.sin(time * 0.5 + seed)
        const body = at(root, 0, (w ? 0.012 * Math.abs(Math.sin(g)) : 0) - 0.03, 0, 0, 0, roll)
        this.put(i, 'trunk' + kind, at(body, 0, 0, 0, 0, 0, 0, [1 + 0.012 * breath, 1 + 0.006 * breath, 1]))
        const toCamera = a.walk ? 0 : ((a.look ?? 0) - face) * 0.62
        this.put(i, 'head', at(body, 0, 1.12, 0.66, 0.1 - 0.05 * breath * 0.3, (w ? 0.3 * turn : toCamera + turn * 0.5), 0.05 * Math.sin(time * 0.3 + seed), big))
        const step = (k: number) => (w ? 0.36 * Math.sin(g + k) : 0)
        const still = w ? [0, 0, 0, 0] : [0.1, -0.12, 0.16, -0.2]
        this.put(i, 'foreL', at(body, 0.27, 0.99, 0.4, -step(0) - still[0], 0, 0.03)); this.put(i, 'foreR', at(body, -0.27, 0.99, 0.4, -step(Math.PI) - still[1], 0, -0.03))
        this.put(i, 'hind' + kind + 'L', at(body, 0.17, 0.72, -0.4, -step(Math.PI) - still[2], 0.12, 0)); this.put(i, 'hind' + kind + 'R', at(body, -0.17, 0.72, -0.4, -step(0) - still[3], -0.12, 0))
      } else {
        const body = at(root, 0, -0.03, 0, 0.015 * breath, 0, 0.015 * Math.sin(time * 0.3 + seed))
        this.put(i, 'sit' + (a.silver ? 'Silver' : 'Black'), at(body, 0, 0, 0, 0, 0, 0, [1 + 0.01 * breath, 1, 1 + 0.018 * breath]))
        const chew = a.eating ? Math.sin(time * 4.6 + seed) : 0
        const reach = a.eating ? Math.max(0, Math.sin(time * 0.55 + seed)) ** 2 : 0
        this.put(i, 'head', at(body, 0, 1.27, 0.02, 0.06 + 0.12 * reach + 0.025 * chew, turn + ((a.look ?? 0) - face) * 0.5 * Math.max(0, gaze), 0.06 * Math.sin(time * 0.23 + seed), big))
        if (a.eating) this.put(i, 'eat', at(body, 0.36, 1.03, 0.0, 0.25 - 0.8 * reach, -0.12 - 0.2 * reach, 0))
        else this.put(i, 'restL', at(body, 0.36, 1.03, 0.0, 0.02 * breath, 0, 0.05))
        this.put(i, 'restR', at(body, -0.36, 1.03, 0.0, 0.08 - 0.02 * breath, 0.05, -0.05))
      }
    })
    for (const k in this.L) this.L[k].done()
  }
}
