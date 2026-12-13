import { chapters, site } from '../config/journey'
import { goToChapter } from '../systems/chapterStops'
import { useJourney } from '../systems/useJourney'

/** Chapter 12. The closing line and a replay button. */
export default function ClosingCard() {
  const { index, phase } = useJourney()
  const shown = index === chapters.length - 1 && phase === 'hold'
  return (
    <section className={shown ? 'closingCard isShown' : 'closingCard'} aria-hidden={!shown}>
      <p className="chapterNumber">{chapters[chapters.length - 1].number}</p>
      <p className="closingLine">{site.closingLine}</p>
      <button type="button" className="enterButton" tabIndex={shown ? 0 : -1} onClick={() => goToChapter(0)}>
        {site.replayLabel}
      </button>
    </section>
  )
}
