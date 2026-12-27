import { useEffect, useRef } from 'react'
import { chapters, uiText } from '../config/journey'
import { goToChapter } from '../systems/chapterStops'
import { closeExhibit } from '../systems/museum'
import { endStroll } from '../systems/stroll'
import { useJourney } from '../systems/useJourney'

/** Twelve dots on the right edge. Hover shows the chapter name; click travels there. */
export default function ProgressRail({ hidden }: { hidden: boolean }) {
  const { index } = useJourney()
  const nav = useRef<HTMLElement>(null)
  // A hidden rail must not keep focus, or Enter would press a dot the visitor cannot see.
  useEffect(() => {
    if (hidden && nav.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
  }, [hidden])
  return (
    <nav ref={nav} className={hidden ? 'progressRail isHidden' : 'progressRail'} aria-label={uiText.railLabel}>
      <ol>
        {chapters.map((c, i) => (
          <li key={c.id}>
            <button
              type="button"
              className={i === index ? 'railDot isActive' : 'railDot'}
              aria-current={i === index ? 'step' : undefined}
              aria-label={`${c.number} ${c.railLabel}`}
              tabIndex={hidden ? -1 : 0}
              onClick={() => { closeExhibit(false); endStroll(); goToChapter(i) }}
            >
              <span className="railLabel">{c.railLabel}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
