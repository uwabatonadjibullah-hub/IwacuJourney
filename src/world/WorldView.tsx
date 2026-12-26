import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { getTime } from '../systems/scrollTimeline'
import { World } from './World'

/** Hosts the 3D world inside the React canvas. The world draws itself; React only keeps time. */
export default function WorldView() {
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const world = useMemo(() => new World(gl), [gl])
  useEffect(() => {
    // Stars first. The rest of the world loads once they are on screen.
    world.answer()
    const start = setTimeout(() => void world.load(), 60)
    const move = (e: PointerEvent) => {
      world.pointing = e.pointerType === 'mouse' && !(e.target as HTMLElement).closest('button, .museumPanel, .museumIndex, .chapterMenu, .enterScreen')
      if (e.pointerType === 'mouse') world.pointer.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2)
    }
    window.addEventListener('pointermove', move)
    if (import.meta.env.DEV) Object.assign(window, { __world: world, __gl: gl })
    return () => { clearTimeout(start); window.removeEventListener('pointermove', move) }
  }, [world, gl])
  useEffect(() => world.resize(size.width, size.height, dpr), [world, size, dpr])
  useFrame((s, dt) => {
    // The frame capture script steps the world itself.
    if (import.meta.env.DEV && (window as unknown as { __hold?: boolean }).__hold) return
    world.frame(getTime(), s.clock.elapsedTime, Math.min(dt, 0.1))
  }, 1)
  return null
}
