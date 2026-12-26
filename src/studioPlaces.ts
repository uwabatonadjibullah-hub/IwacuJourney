/** Places and animals for the studio bench. */
import * as THREE from 'three'
import type { Parts } from './world/props'
type Frame = (dist: number, height: number, look: number, range: number) => void
export async function place(show: string, parts: Parts, scene: THREE.Scene, frame: Frame, each: (f: (t: number) => void) => void) {
  if (show === 'gorillas' || show === 'silverback' || show === 'sitting') {
    const { Gorillas } = await import('./world/gorillas')
    const g = new Gorillas(show === 'silverback' ? [{ pose: 'stand', x: 0, z: 0, face: 1.0, size: 1.15, silver: true }] : show === 'sitting' ? [{ pose: 'sit', x: 0, z: 0, face: 0.2, size: 1.1, silver: true }] : [
      { pose: 'stand', x: -1.3, z: 0, face: 0.9, size: 1.15, silver: true }, { pose: 'sit', x: 1.1, z: -0.4, face: -0.2, size: 1.05, silver: true }, { pose: 'stand', x: 0.1, z: 1.0, face: -0.7, size: 0.6 }, { pose: 'sit', x: 2.4, z: 0.4, face: -0.5, size: 0.6, eating: true }], parts, () => 0)
    scene.add(g.group)
    each((t) => g.update(t))
    frame(show === 'gorillas' ? 6.5 : 4.2, 1.3, 0.7, 5)
  }
  if (show === 'ingoro') {
    const { house, terrace, fence, INGORO_R } = await import('./world/palace')
    const h = house()
    const small = [-1, 1].map((k) => { const q = house({ seed: 3 + k, detail: 0.5 }); q.scale.setScalar(0.5); q.position.set(k * 10, 0, -17); return q })
    scene.add(h, terrace(INGORO_R + 0.9), fence([[[6.9, 3.2], [13, 5.5], [20, 4], [24, -4], [21, -14], [14, -22], [5, -25]], [[-6.9, 3.2], [-13, 5.5], [-20, 4], [-24, -4], [-21, -14], [-14, -22], [-5, -25]]]), ...small)
    frame(20, 3.2, 3.6, 24)
  }
  const { convention, stadium, arena, sportsPark, towers } = await import('./world/landmarks')
  if (show === 'convention') { scene.add(convention()); frame(300, 130, 12, 260) }
  if (show === 'stadium') { scene.add(stadium()); frame(400, 170, 8, 200) }
  if (show === 'arena') { scene.add(arena()); frame(210, 60, 8, 120) }
  if (show === 'park') { const s = stadium(); const a = arena(); a.position.set(-265, 0.4, 30); s.position.y = 0.4; scene.add(s, a, sportsPark([0, 0], [-265, 30])); frame(560, 260, 0, 420) }
  if (show === 'towers') { scene.add(towers([[0, 0], [-60, 20], [60, 0], [-110, -10], [40, 60], [-30, 80], [-90, 70], [100, 60]], () => 0)); frame(300, 90, 25, 200) }
}
