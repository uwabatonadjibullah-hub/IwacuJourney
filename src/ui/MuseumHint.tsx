import { useEffect, useState, useSyncExternalStore } from 'react'
import { chapters, uiText } from '../config/journey'
import { QUIET, REMEMBER } from '../world/hall'
import { clamp } from '../world/util'
import { museumStore, nearestExhibit, openExhibit, stories } from '../systems/museum'
import { getTime } from '../systems/scrollTimeline'
import { continueFlow, strollStore } from '../systems/stroll'
import { useJourney } from '../systems/useJourney'

const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

/**
 * In the hall: says that the frames can be opened, and offers the list of all of them. Hidden for frame 6.
 * While the visitor walks freely it holds the way back to the flight, wherever they are.
 */
export default function MuseumHint({ hidden }: { hidden: boolean }) {
  const { index, phase } = useJourney()
  const { open } = useSyncExternalStore(museumStore.subscribe, museumStore.get)
  const free = useSyncExternalStore(strollStore.subscribe, strollStore.get)
  const [listing, setListing] = useState(false)
  const [silent, setSilent] = useState(false)
  const [dim, setDim] = useState(false)
  const inside = chapters[index].id === 'ch08' && phase === 'hold'
  const visible = inside && open < 0 && !hidden && (free || !silent)

  useEffect(() => {
    if (!inside) { setListing(false); return }
    const look = window.setInterval(() => { const t = getTime(); setSilent(clamp(t, REMEMBER[0], QUIET[1] + 0.1) === t); setDim(clamp(t, REMEMBER[0], REMEMBER[1]) === t) }, 200)
    return () => window.clearInterval(look)
  }, [inside])
  useEffect(() => { if (!visible) setListing(false) }, [visible])

  return (
    <>
      <div className={visible ? 'museumHint' : 'museumHint isHidden'}>
        {free
          ? <button type="button" className={dim ? 'strollContinue isQuiet' : 'strollContinue'} onClick={continueFlow}>{uiText.strollContinue}</button>
          : <p>{touch ? uiText.museumHintTouch : uiText.museumHint}</p>}
        <button type="button" className="museumNear" onClick={() => openExhibit(nearestExhibit())}>{uiText.museumRead}</button>
        <button type="button" aria-expanded={listing} onClick={() => setListing(!listing)}>{uiText.museumAll}</button>
      </div>
      {free && visible && !listing && <p className="strollHint">{touch ? uiText.strollHintTouch : uiText.strollHint}</p>}
      {listing && (
        <nav className="museumIndex" aria-label={uiText.museumIndex} data-lenis-prevent>
          <ol>
            {stories.map((f, i) => (
              <li key={f.id}>
                <button type="button" onClick={() => { setListing(false); openExhibit(i) }}>
                  <span>{f.title}</span>
                  {f.date && f.id !== 'frame06' && <small>{f.date}</small>}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </>
  )
}
