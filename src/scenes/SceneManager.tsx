import { Suspense } from 'react'
import { useThree } from '@react-three/fiber'
import { chapters, previewInParent } from '../config/journey'
import { useJourney } from '../systems/useJourney'
import EarthScene from './EarthScene'
import MilkyWayScene from './MilkyWayScene'
import PaintedScene from './PaintedScene'
import StarField from './StarField'
import UniverseScene from './UniverseScene'

/** Development only: exposes renderer statistics to the Playwright checks. */
function DevStats() {
  const gl = useThree((s) => s.gl)
  if (import.meta.env.DEV) Object.assign(window, { __gl: gl })
  return null
}

function SceneFor({ index }: { index: number }) {
  const id = chapters[index].id
  switch (id) {
    case 'ch01':
      return null // the Enter screen is HTML over the star field
    case 'ch02':
      return <UniverseScene index={index} />
    case 'ch03':
      return <MilkyWayScene index={index} />
    case 'ch04':
      return <EarthScene index={index} />
    default:
      return <PaintedScene id={id} index={index} />
  }
}

/**
 * Mounts only the current chapter's scene and its neighbours; everything else is
 * unmounted so its memory is released. Scenes are drawn in viewport height units.
 */
export default function SceneManager({ mobile }: { mobile: boolean }) {
  const { index } = useJourney()
  const vh = useThree((s) => s.viewport.height)
  // Neighbours, plus a preview two ahead (Earth's dot already waits inside the galaxy).
  const mounted = chapters
    .map((_, i) => i)
    .filter((i) => Math.abs(i - index) <= 1 || (i === index + 2 && previewInParent.includes(chapters[i].id)))

  return (
    <>
      {import.meta.env.DEV && <DevStats />}
      {index <= 4 && <StarField count={mobile ? 2500 : 6000} />}
      <group scale={[vh, vh, vh]}>
        {mounted.map((i) => (
          <Suspense key={chapters[i].id} fallback={null}>
            <SceneFor index={i} />
          </Suspense>
        ))}
      </group>
    </>
  )
}
