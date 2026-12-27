import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { getTime } from '../systems/scrollTimeline'
import { allHere, finishLoading, isReady, preparing } from '../systems/preload'
import { World } from './World'

/** The checks and the frame capture script step the world themselves. */
const held = () => import.meta.env.DEV && !!(window as unknown as { __hold?: boolean }).__hold

/** Hosts the 3D world inside the React canvas. The world draws itself; React only keeps time. */
export default function WorldView() {
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const world = useMemo(() => new World(gl), [gl])
  useEffect(() => {
    // Stars first. The rest of the world is built behind the loading screen.
    world.answer()
    let alive = true
    const build = async () => {
      await world.load()
      await allHere()
      preparing(0.3)
      if (!held()) await world.prepare((s) => { if (alive) preparing(0.3 + s * 0.7) })
    }
    const start = setTimeout(() => {
      // Should this graphics card refuse something, the journey still opens and draws what it can.
      build().catch((e) => { console.error(e); return allHere() }).then(() => { if (alive) finishLoading() })
    }, 60)
    const move = (e: PointerEvent) => {
      world.pointing = e.pointerType === 'mouse' && !(e.target as HTMLElement).closest('button, .museumPanel, .museumIndex, .chapterMenu, .enterScreen')
      if (e.pointerType === 'mouse') world.pointer.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2)
    }
    window.addEventListener('pointermove', move)
    if (import.meta.env.DEV) Object.assign(window, { __world: world, __gl: gl })
    return () => { alive = false; clearTimeout(start); window.removeEventListener('pointermove', move) }
  }, [world, gl])
  useEffect(() => world.resize(size.width, size.height, dpr), [world, size, dpr])
  useFrame((s, dt) => {
    // Behind the loading screen the sky is still black, so all the strength goes into getting ready.
    if (held() || !isReady()) return
    world.frame(getTime(), s.clock.elapsedTime, Math.min(dt, 0.1))
  }, 1)
  return null
}
