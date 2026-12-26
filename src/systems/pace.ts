/**
 * Pace. Turns distance scrolled into timeline time, so that equal scrolling always feels like equal movement:
 * stretches where the camera moves fast are given more scroll, still ones less.
 * "Felt" units come from src/config/pace.json, measured from the real camera path by scripts/measurePace.mjs.
 */
import pace from '../config/pace.json'
import { chapters } from '../config/journey'

export const totalDuration = chapters.reduce((s, c) => s + c.timing.arrive + c.timing.hold + c.timing.leave, 0)

const { step, weights } = pace
const sums = [0]
weights.forEach((w, i) => sums.push(sums[i] + w * Math.min(step, Math.max(0, totalDuration - i * step))))
/** Length of the whole journey, in felt units. */
export const feltLength = sums[sums.length - 1]

export function feltAt(t: number): number {
  const x = Math.max(0, Math.min(totalDuration, t)) / step
  const i = Math.min(weights.length - 1, Math.floor(x))
  return sums[i] + (x - i) * (sums[i + 1] - sums[i])
}

export function timeAt(felt: number): number {
  const f = Math.max(0, Math.min(feltLength, felt))
  let a = 0
  let b = weights.length
  while (b - a > 1) { const m = (a + b) >> 1; if (sums[m] <= f) a = m; else b = m }
  return Math.min(totalDuration, (a + (f - sums[a]) / (sums[a + 1] - sums[a])) * step)
}
