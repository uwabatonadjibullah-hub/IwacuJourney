import { useSyncExternalStore } from 'react'
import { chapters, site } from '../config/journey'
import { soundStore } from '../systems/audioDirector'
import { useJourney } from '../systems/useJourney'

/** The narrator's words, bottom centre. The closing line is already on the closing card, so it is not repeated. */
export default function Captions() {
  const { captions, caption } = useSyncExternalStore(soundStore.subscribe, soundStore.get)
  const { index } = useJourney()
  const text = captions && caption !== site.closingLine ? caption : ''
  return (
    <>
      <div className={text && chapters[index].bright ? 'captionShade isShown' : 'captionShade'} aria-hidden="true" />
      <p className={text ? 'caption isShown' : 'caption'}>{text}</p>
    </>
  )
}
