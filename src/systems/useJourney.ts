import { useSyncExternalStore } from 'react'
import { journeyStore } from './scrollTimeline'

/** The current chapter index and phase. Re-renders only when either changes. */
export function useJourney() {
  return useSyncExternalStore(journeyStore.subscribe, journeyStore.get, journeyStore.get)
}
