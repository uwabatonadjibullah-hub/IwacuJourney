import { useEffect, useRef } from 'react'
import { chapters, uiText } from '../config/journey'
import { goToChapter } from '../systems/chapterStops'
import { useJourney } from '../systems/useJourney'

interface Props {
  open: boolean
  onClose: () => void
}

/** Full screen chapter list, opened with Escape or the Skip intro link. */
export default function ChapterMenu({ open, onClose }: Props) {
  const { index } = useJourney()
  const first = useRef<HTMLButtonElement>(null)
  const lastFocus = useRef<Element | null>(null)

  useEffect(() => {
    if (open) {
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
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="menuInner">
        <p className="menuTitle">{uiText.menuTitle}</p>
        <ol className="menuList">
          {chapters.map((c, i) => (
            <li key={c.id}>
              <button
                ref={i === 0 ? first : undefined}
                type="button"
                tabIndex={open ? 0 : -1}
                className={i === index ? 'menuItem isActive' : 'menuItem'}
                onClick={() => { onClose(); goToChapter(i) }}
              >
                <span className="menuNumber">{c.number}</span>
                <span className="menuName">{c.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="menuClose" tabIndex={open ? 0 : -1} onClick={onClose}>
          {uiText.menuClose}
        </button>
        <p className="menuHint">{uiText.menuHint}</p>
      </div>
    </div>
  )
}
