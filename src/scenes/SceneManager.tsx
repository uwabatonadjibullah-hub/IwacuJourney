import { chapters } from '../config/journey'
import { useJourney } from '../systems/useJourney'
import PlaceholderScene from './PlaceholderScene'
import StarField from './StarField'

/**
 * Mounts only the current chapter's scene and its neighbours.
 * Everything else is unmounted so its memory is released.
 */
export default function SceneManager({ mobile }: { mobile: boolean }) {
  const { index } = useJourney()
  const mounted = chapters.map((c, i) => ({ c, i })).filter(({ i }) => Math.abs(i - index) <= 1)

  return (
    <>
      {index <= 2 && <StarField count={mobile ? 2500 : 6000} />}
      {mounted.map(({ c, i }) => {
        if (c.id === 'ch01') return null // the Enter screen is HTML over the star field
        return <PlaceholderScene key={c.id} chapter={c} index={i} fieldOpacity={c.id === 'ch02' ? 0.55 : 1} showMark={c.id !== 'ch12'} />
      })}
    </>
  )
}
