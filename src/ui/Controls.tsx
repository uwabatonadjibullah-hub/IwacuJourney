import { useSyncExternalStore } from 'react'
import { uiText } from '../config/journey'
import { soundStore, toggleCaptions, toggleSound } from '../systems/audioDirector'
import { autoplayStore } from '../systems/autoplay'

interface Props {
  /** The play button waits until the journey has begun. */
  canPlay: boolean
  onPlay: () => void
  onPause: () => void
  onMenu: () => void
}

/** Top right: play or pause, sound, captions, chapter menu. Icons only, with labels for screen readers. */
export default function Controls({ canPlay, onPlay, onPause, onMenu }: Props) {
  const { muted, unlocked, captions } = useSyncExternalStore(soundStore.subscribe, soundStore.get)
  const playing = useSyncExternalStore(autoplayStore.subscribe, autoplayStore.get)
  const sounding = unlocked && !muted
  return (
    <div className="controls">
      {canPlay && (
        <button type="button" className="control" onClick={playing ? onPause : onPlay} aria-label={playing ? uiText.pause : uiText.play}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M8 5v14M16 5v14" /> : <path d="M7 4.5v15l12.5-7.5z" />}</svg>
        </button>
      )}
      <button type="button" className="control" onClick={toggleSound} aria-label={sounding ? uiText.soundOff : uiText.soundOn}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
          {sounding ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
        </svg>
      </button>
      <button type="button" className={captions ? 'control' : 'control isOff'} onClick={toggleCaptions} aria-label={captions ? uiText.captionsOff : uiText.captionsOn}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 5.5h17v13h-17zM7 11h5M14.5 11h2.5M7 14.5h2.5M12 14.5h5" />{!captions && <path d="M3 21L21 3" />}</svg>
      </button>
      {canPlay && (
        <button type="button" className="control" onClick={onMenu} aria-label={uiText.menuOpen}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      )}
    </div>
  )
}
