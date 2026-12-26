import { type CSSProperties, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { uiText } from '../config/journey'
import { closeExhibit, museumStore, panelRoom, stepExhibit, stories } from '../systems/museum'

/** The words of an open frame. They drop down from under it, like a mat unrolled from the wall. */
export default function MuseumPanel() {
  const { open } = useSyncExternalStore(museumStore.subscribe, museumStore.get)
  // The last story stays while the panel rolls up again.
  const [shown, setShown] = useState(-1)
  const [size, setSize] = useState(() => panelRoom(window.innerWidth, window.innerHeight))
  const heading = useRef<HTMLHeadingElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const before = useRef<Element | null>(null)

  useEffect(() => {
    if (open >= 0) { setShown(open); return }
    const timer = window.setTimeout(() => setShown(-1), 420)
    return () => window.clearTimeout(timer)
  }, [open])
  useEffect(() => {
    const fit = () => setSize(panelRoom(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  // The chapter title and the captions step aside while a frame is read.
  useEffect(() => { document.body.classList.toggle('isReading', open >= 0) }, [open])
  // Focus goes to the title of the open frame, and back to where it was afterwards.
  useEffect(() => {
    if (open >= 0) {
      if (!before.current) before.current = document.activeElement
      if (shown === open) { heading.current?.focus({ preventScroll: true }); scroller.current?.scrollTo(0, 0) }
    } else if (before.current) {
      if (before.current instanceof HTMLElement && before.current !== document.body) before.current.focus({ preventScroll: true })
      else (document.activeElement as HTMLElement | null)?.blur()
      before.current = null
    }
  }, [open, shown])

  const i = open >= 0 ? open : shown
  if (i < 0) return null
  const f = stories[i]
  const still = f.id === 'frame06'
  const name = ['museumPanel', f.quiet && 'isQuiet', still && 'isStill', open < 0 && 'isLeaving'].filter(Boolean).join(' ')
  const style = { '--panelHeight': size.beside ? '100vh' : `${size.below * 100}vh`, '--panelWait': '0.45s' } as CSSProperties
  return (
    <section key={i} className={name} style={style} role="dialog" aria-labelledby="museumTitle" data-lenis-prevent>
      <div className="museumScroll" ref={scroller} tabIndex={0}>
        <header className="museumHead">
          <div>
            <h2 id="museumTitle" ref={heading} tabIndex={-1}>{f.title}</h2>
            {f.date && !still && <p className="museumDate">{f.date}</p>}
          </div>
          <button type="button" className="museumClose" onClick={() => closeExhibit()} aria-label={uiText.museumClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </header>
        <div className="museumText">
          {f.picture && f.inPanel && <figure><img src={`/museum/${f.picture.file}.webp`} alt={f.picture.caption} /></figure>}
          {f.text.map((p) => <p key={p}>{p}</p>)}
        </div>
        <footer className="museumNotes">
          {f.picture && <p>{f.picture.caption}. {f.picture.credit}.</p>}
          <p>{f.source}.</p>
        </footer>
      </div>
      <nav className="museumFoot">
        <button type="button" disabled={i === 0} onClick={() => stepExhibit(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 6l-6 6 6 6" /></svg>{uiText.museumPrevious}
        </button>
        <span>{i + 1} {uiText.museumOf} {stories.length}</span>
        <button type="button" disabled={i === stories.length - 1} onClick={() => stepExhibit(1)}>
          {uiText.museumNext}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6l6 6l-6 6" /></svg>
        </button>
      </nav>
    </section>
  )
}
