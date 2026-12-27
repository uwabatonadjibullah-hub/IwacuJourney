import { useEffect, useRef, useState } from 'react'
import { chapters, hallwayFrames, uiText } from '../config/journey'
import { goToChapter } from '../systems/chapterStops'
import { endStroll } from '../systems/stroll'
import { useJourney } from '../systems/useJourney'

interface Props {
  open: boolean
  onClose: () => void
}

/** Everything the narrator says, as plain text. */
function Transcript() {
  return (
    <div className="transcript">
      {chapters.filter((c) => c.narration.length).map((c) => (
        <section key={c.id}>
          <h2>{c.title}</h2>
          {c.narration.map((l) => <p key={l.text}>{l.text}</p>)}
          {c.id === 'ch08' && hallwayFrames.map((f) => (
            <div key={f.id}>
              <h3>{f.title}</h3>
              {f.narration.map((l) => <p key={l.text}>{l.text}</p>)}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

/** Full screen chapter list, opened with Escape or the Skip intro link. */
export default function ChapterMenu({ open, onClose }: Props) {
  const { index } = useJourney()
  const [reading, setReading] = useState(false)
  const first = useRef<HTMLButtonElement>(null)
  const lastFocus = useRef<Element | null>(null)

  useEffect(() => {
    if (open) {
      setReading(false)
      lastFocus.current = document.activeElement
      first.current?.focus()
    } else if (lastFocus.current instanceof HTMLElement) {
      lastFocus.current.focus()
    }
  }, [open])

  return (
    <div
      className={open ? 'chapterMenu isOpen' : 'chapterMenu'}
      role="dialog"
      aria-modal="true"
      aria-label={uiText.menuTitle}
      aria-hidden={!open}
      data-lenis-prevent
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="menuInner">
        <p className="menuTitle">{reading ? uiText.transcript : uiText.menuTitle}</p>
        {reading ? <Transcript /> : <ol className="menuList">
          {chapters.map((c, i) => (
            <li key={c.id}>
              <button
                ref={i === 0 ? first : undefined}
                type="button"
                tabIndex={open ? 0 : -1}
                className={i === index ? 'menuItem isActive' : 'menuItem'}
                onClick={() => { onClose(); endStroll(); goToChapter(i) }}
              >
                <span className="menuNumber">{c.number}</span>
                <span className="menuName">{c.title}</span>
              </button>
            </li>
          ))}
        </ol>}
        <button type="button" className="menuClose" tabIndex={open ? 0 : -1} onClick={() => setReading(!reading)}>
          {reading ? uiText.transcriptBack : uiText.transcript}
        </button>{' '}
        <button type="button" className="menuClose" tabIndex={open ? 0 : -1} onClick={onClose}>
          {uiText.menuClose}
        </button>
        <p className="menuHint">{uiText.menuHint}</p>
      </div>
    </div>
  )
}
