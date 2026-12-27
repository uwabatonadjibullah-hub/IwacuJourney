/** Carries the camera from the walk to an open frame, from one frame to the next, and back again. */
import * as THREE from 'three'
import { museumStore, panelRoom } from '../systems/museum'
import { getTime, seek } from '../systems/scrollTimeline'
import { exhibits } from './hall'
import { exhibitPose, exhibitTime } from './path'
import { blocked } from './stroller'
import { clamp, lerp } from './util'

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

export class Reader {
  /** 0 on the walk, 1 in front of a frame. */
  held = 0
  private index = -1
  private p = 1
  private span = 1
  private free = false
  private bow = 0
  private from = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), t: 0, held: 0 }
  /** Where the camera was in the last picture, before it breathes. */
  last = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }
  private to = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }

  get busy() { return this.p < 1 || museumStore.get().open !== this.index }
  /** Forgets everything, once the visitor has left the hall. */
  reset() { this.index = -1; this.p = 1; this.held = 0; this.free = false }
  /** Changes the walking pose where needed. Returns true while the camera is away from the walk. */
  apply(pose: { pos: THREE.Vector3; quat: THREE.Quaternion }, dt: number, fov: number, aspect: number, free = false): boolean {
    const open = museumStore.get().open
    // Whoever starts to walk freely does so from where the camera is. Whoever goes back to the flight is carried there.
    const back = this.free && !free
    if (free && !this.free && open < 0) { this.index = -1; this.p = 1; this.held = 0 }
    this.free = free
    if (open !== this.index || back) {
      this.index = open
      this.from.pos.copy(this.last.pos)
      this.from.quat.copy(this.last.quat)
      this.from.held = this.held
      this.from.t = getTime()
      this.p = 0
      const goal = open < 0 ? pose.pos : this.aim(open, fov, aspect).pos
      this.bow = blocked(this.from.pos, goal) ? 1 : 0
      this.span = clamp(1 + goal.distanceTo(this.from.pos) * 0.07, 1.1, 2.6) * (open >= 0 && exhibits[open].quiet ? 1.4 : 1)
    }
    if (this.index < 0 && this.p >= 1) {
      this.held = 0
      this.last.pos.copy(pose.pos)
      this.last.quat.copy(pose.quat)
      return false
    }
    this.p = Math.min(1, this.p + dt / this.span)
    const k = ease(this.p)
    const goal = this.index < 0 ? pose : this.aim(this.index, fov, aspect)
    if (this.index >= 0 && this.from.t !== exhibitTime[this.index]) {
      // The walk follows along, so the light and the sound belong to the place.
      seek(lerp(this.from.t, exhibitTime[this.index], k))
      if (this.p >= 1) this.from.t = exhibitTime[this.index]
    }
    const far = Math.max(this.bow, clamp((this.from.pos.distanceTo(goal.pos) - 4) / 8))
    pose.pos.lerpVectors(this.from.pos, goal.pos, k)
    // On a long way, keep to the middle of the hall, clear of the windows.
    pose.pos.x *= 1 - 0.92 * far * Math.sin(Math.PI * k)
    pose.quat.slerpQuaternions(this.from.quat, goal.quat, k)
    this.held = lerp(this.from.held, this.index < 0 ? 0 : 1, k)
    this.last.pos.copy(pose.pos)
    this.last.quat.copy(pose.quat)
    return true
  }
  private aim(i: number, fov: number, aspect: number) {
    exhibitPose(i, { fov, aspect, ...panelRoom(window.innerWidth, window.innerHeight) }, this.to.pos, this.to.quat)
    return this.to
  }
}

const ray = new THREE.Vector3()
const n = new THREE.Vector3()
const q = new THREE.Vector3()
/** Which exhibit lies under a point of the picture (both coordinates from minus one to one). */
export function pickExhibit(x: number, y: number, camera: THREE.PerspectiveCamera): number {
  ray.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize()
  let best = -1
  let near = 15
  exhibits.forEach((e, i) => {
    n.set(Math.sin(e.turn), 0, Math.cos(e.turn))
    const facing = ray.dot(n)
    // The back of a standing frame hides what is behind it.
    const behind = facing > 0.08 && e.kind === 'window'
    if (facing > -0.08 && !behind) return
    const d = q.copy(e.at).sub(camera.position).dot(n) / facing
    if (d <= 0.2 || d >= near) return
    q.copy(camera.position).addScaledVector(ray, d).sub(e.at)
    const u = q.x * Math.cos(e.turn) - q.z * Math.sin(e.turn)
    if (Math.abs(u) > e.hit.w / 2 || Math.abs(q.y - e.hit.y) > e.hit.h / 2) return
    near = d
    best = behind ? -1 : i
  })
  return best
}
