/** Carries the camera while the visitor walks freely in the hall: turning, walking, and going round what stands there. */
import * as THREE from 'three'
import { journeySettings } from '../config/journey'
import { museumStore } from '../systems/museum'
import { getTime, seek } from '../systems/scrollTimeline'
import { asked, strollStore } from '../systems/stroll'
import { exhibits, HALL, PORTAL } from './hall'
import { standAt, timeInHall } from './path'
import { clamp } from './util'

const EYES = 1.8
/** How close the visitor may come to a frame that stands in the hall. */
const CLEAR = 0.75
const FROM = HALL.start - 1.4
const TO = PORTAL.z + 2.4
const SIDE = HALL.half - 1.3
const standing = exhibits.filter((e) => e.kind === 'window').map((e) => {
  const c = Math.cos(e.turn)
  const s = Math.sin(e.turn)
  return { ax: e.at.x - (c * e.w) / 2, az: e.at.z + (s * e.w) / 2, bx: e.at.x + (c * e.w) / 2, bz: e.at.z - (s * e.w) / 2 }
})
/** Whether the straight way between two places runs through a standing frame. */
export function blocked(a: THREE.Vector3, b: THREE.Vector3): boolean {
  const side = (px: number, pz: number, qx: number, qz: number, x: number, z: number) => (qx - px) * (z - pz) - (qz - pz) * (x - px)
  return standing.some((w) =>
    side(a.x, a.z, b.x, b.z, w.ax, w.az) * side(a.x, a.z, b.x, b.z, w.bx, w.bz) < 0 &&
    side(w.ax, w.az, w.bx, w.bz, a.x, a.z) * side(w.ax, w.az, w.bx, w.bz, b.x, b.z) < 0)
}
/** Keeps a place inside the walls and clear of the standing frames. */
function keepClear(p: THREE.Vector3) {
  for (const w of standing) {
    const dx = w.bx - w.ax
    const dz = w.bz - w.az
    const k = clamp(((p.x - w.ax) * dx + (p.z - w.az) * dz) / (dx * dx + dz * dz))
    const ox = p.x - (w.ax + dx * k)
    const oz = p.z - (w.az + dz * k)
    const d = Math.hypot(ox, oz)
    if (d < CLEAR && d > 1e-6) { p.x += (ox / d) * (CLEAR - d); p.z += (oz / d) * (CLEAR - d) }
  }
  p.x = clamp(p.x, -SIDE, SIDE)
  p.z = clamp(p.z, TO, FROM)
}

const euler = new THREE.Euler(0, 0, 0, 'YXZ')

export class Stroller {
  private free = false
  private pos = new THREE.Vector3()
  private yaw = 0
  private tilt = 0
  private goal = { yaw: 0, tilt: 0 }
  private walked = false
  private opened = -1
  /** Which exhibit is in front of the visitor, the closest one first. */
  facing = -1

  /** Replaces the pose of the flight while the visitor walks freely. `last` is where the camera was before. */
  apply(pose: { pos: THREE.Vector3; quat: THREE.Quaternion }, last: { pos: THREE.Vector3; quat: THREE.Quaternion }, dt: number): boolean {
    const free = strollStore.get()
    if (free && !this.free) {
      this.pos.copy(last.pos)
      euler.setFromQuaternion(last.quat, 'YXZ')
      this.yaw = this.goal.yaw = euler.y
      this.tilt = this.goal.tilt = euler.x
      this.walked = false
      this.opened = -1
    }
    this.free = free
    if (!free) return false
    const open = museumStore.get().open
    if (open >= 0) {
      // Whoever goes on reading from frame to frame steps back into the hall before the last one read.
      if (this.opened < 0) this.opened = open
      else if (this.opened !== open) {
        const s = standAt(open)
        this.pos.set(s.x, s.y, s.z)
        this.yaw = this.goal.yaw = -s.yaw
        this.tilt = this.goal.tilt = 0
      }
      asked.turn = asked.tilt = asked.walk = 0
      this.walked = true
    } else {
      this.opened = -1
      this.goal.yaw += asked.turn
      this.goal.tilt = clamp(this.goal.tilt + asked.tilt, -0.65, 0.65)
      asked.turn = asked.tilt = 0
      for (let left = Math.min(dt, 1); left > 1e-6; left -= 0.04) this.move(Math.min(left, 0.04))
      // The time of the journey follows the visitor, so the light and the sound belong to the place.
      if (this.walked) {
        const t = getTime()
        const to = timeInHall(this.pos.z)
        if (Math.abs(to - t) > 0.002) seek(t + (to - t) * (1 - Math.exp(-dt * 2.5)))
      }
    }
    pose.pos.copy(this.pos)
    pose.quat.setFromEuler(euler.set(this.tilt, this.yaw, 0, 'YXZ'))
    this.look()
    return true
  }
  private move(dt: number) {
    const k = 1 - Math.exp(-dt * 11)
    this.yaw += (this.goal.yaw - this.yaw) * k
    this.tilt += (this.goal.tilt - this.tilt) * k
    const most = journeySettings.museum.strollSpeed * dt
    const step = clamp(asked.walk * (1 - Math.exp(-dt * 5)), -most, most)
    if (Math.abs(asked.walk) < 0.004) { asked.walk = 0; return }
    asked.walk -= step
    this.walked = true
    this.pos.x -= Math.sin(this.yaw) * step
    this.pos.z -= Math.cos(this.yaw) * step
    this.pos.y += (EYES - this.pos.y) * (1 - Math.exp(-Math.abs(step) * 0.8))
    keepClear(this.pos)
  }
  private look() {
    let best = Infinity
    this.facing = -1
    const fx = -Math.sin(this.yaw)
    const fz = -Math.cos(this.yaw)
    exhibits.forEach((e, i) => {
      const dx = e.at.x - this.pos.x
      const dz = e.at.z - this.pos.z
      const d = Math.hypot(dx, dz)
      const ahead = (dx * fx + dz * fz) / d
      if (ahead < 0.7 || dx * Math.sin(e.turn) + dz * Math.cos(e.turn) > -0.1 * d) return
      const far = d * (2 - ahead)
      if (far < best) { best = far; this.facing = i }
    })
  }
}
