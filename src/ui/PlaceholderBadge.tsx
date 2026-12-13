import { chapters, uiText } from '../config/journey'
import { useJourney } from '../systems/useJourney'

/** Marks chapters whose visuals are still placeholders, so none can be mistaken for final. */
export default function PlaceholderBadge() {
  const { index } = useJourney()
  const shown = index > 0 && chapters[index].placeholderFields.includes('visuals')
  return <p className={shown ? 'placeholderBadge isShown' : 'placeholderBadge'} aria-hidden="true">{uiText.placeholderBadge}</p>
}
