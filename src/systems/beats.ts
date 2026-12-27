/**
 * Beats: the stretches of the timeline where the narrator speaks. One for each chapter stop,
 * and one for each frame in the hallway.
 */
import { chapters, hallwayFrames } from '../config/journey'
import { frameTime, QUIET, REMEMBER } from '../world/hall'
import { segments } from './scrollTimeline'

export interface Beat { id: string; from: number; to: number; quiet: boolean }

export const beats: Beat[] = []
for (const s of segments) {
  if (!chapters[s.index].narration.length) continue
  const second = chapters[s.index].secondBeat
  if (second) {
    beats.push({ id: s.id, from: s.holdStart, to: s.holdStart + second.at - 2.5, quiet: false })
    beats.push({ id: `${s.id}Second`, from: s.holdStart + second.at, to: s.holdEnd, quiet: false })
    continue
  }
  if (s.id !== 'ch08') { beats.push({ id: s.id, from: s.holdStart, to: s.holdEnd, quiet: false }); continue }
  beats.push({ id: s.id, from: s.holdStart - 1, to: s.holdStart + 2.4, quiet: false })
  hallwayFrames.forEach((f, i) => {
    if (f.quiet) beats.push({ id: f.id, from: QUIET[0], to: QUIET[1], quiet: true })
    else if (f.portal) beats.push({ id: f.id, from: 159.5, to: 166, quiet: false })
    else beats.push({ id: f.id, from: frameTime[i] - 1.9, to: frameTime[i] + 1.7, quiet: false })
  })
}
/** Across this stretch the piano and every other sound but the voice are silent. */
export const SILENCE: [number, number] = [QUIET[0] - 1.5, REMEMBER[1]]

export const beatAt = (t: number) => beats.findIndex((b) => t >= b.from && t <= b.to)
