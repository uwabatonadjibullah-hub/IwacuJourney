import { chapters } from '../config/journey'
import { useJourney } from '../systems/useJourney'

/** Chapter number and title, faded in at each stop. Chapters 1 and 12 have their own cards. */
export default function ChapterTitle() {
  const { index, phase } = useJourney()
  return (
    <div className="chapterTitles" aria-live="polite">
      {chapters.map((c, i) => {
        if (i === 0 || i === chapters.length - 1) return null
        const shown = i === index && phase === 'hold'
        return (
          <div key={c.id} className={shown ? 'chapterTitle isShown' : 'chapterTitle'} aria-hidden={!shown}>
            <p className="chapterNumber">{c.number}</p>
            <h2 className="chapterHeading">{c.title}</h2>
          </div>
        )
      })}
    </div>
  )
}
