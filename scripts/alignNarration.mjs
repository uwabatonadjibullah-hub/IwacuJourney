// Finds where each narration line starts and ends in public/audio/narrationFull.mp3 and writes the cue sheet,
// public/captions/narrationCues.json. Run it again after every new recording: npm run cues
// It matches the script's sentences to the pauses in the recording, so the words must be read in order.
// Fine tune by hand if needed. "beats" are the stretches of the journey each part of the narration belongs to.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { chapters, hallwayFrames } from '../src/config/journey.ts'

const RATE = 16000
const pcm = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', new URL('../public/audio/narrationFull.mp3', import.meta.url).pathname, '-f', 's16le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 })
const x = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2)
const HOP = 160
const level = []
for (let i = 0; i + HOP <= x.length; i += HOP) { let s = 0; for (let k = 0; k < HOP; k++) s += x[i + k] ** 2; level.push(10 * Math.log10(s / HOP / 1.07e9 + 1e-9)) }
const loud = [...level].sort((a, b) => a - b)[Math.floor(level.length * 0.9)]
const pauses = []
let from = -1
level.forEach((v, i) => {
  if (v < loud - 27) { if (from < 0) from = i } else if (from >= 0) { if (i - from >= 12) pauses.push([from / 100, i / 100]); from = -1 }
})
const total = level.length / 100
const speechStart = pauses[0]?.[0] === 0 ? pauses.shift()[1] : 0
const speechEnd = from >= 0 ? from / 100 : total

const beats = []
for (const c of chapters) {
  if (c.secondBeat) { beats.push({ id: c.id, lines: c.narration.slice(0, c.secondBeat.line) }, { id: `${c.id}Second`, lines: c.narration.slice(c.secondBeat.line) }); continue }
  if (c.id !== 'ch08') { if (c.narration.length) beats.push({ id: c.id, lines: c.narration }) ; continue }
  beats.push({ id: 'ch08', lines: c.narration.slice(0, 1) })
  for (const f of hallwayFrames) beats.push({ id: f.id, lines: f.narration })
}
const lines = beats.flatMap((b) => b.lines.flatMap((l) => l.text.match(/[^.]+\./g).map((s, i) => ({ beat: b.id, text: s.trim(), joins: i > 0 }))))
// Expected length: sounds spoken, with numbers counted as they are read out, and time for commas.
const sounds = (s) => (s.replace(/1 July 1962/, 'the first of July nineteen sixty two').replace('1994', 'nineteen ninety four').replace('BK', 'bee kay').replace('IV', 'the fourth').toLowerCase().match(/[aeiouy]+/g) ?? []).length * 0.2 + (s.split(',').length - 1) * 0.35 + 0.15
const want = lines.map((l) => sounds(l.text))
const gapTotal = pauses.filter((p) => p[1] - p[0] > 0.35).reduce((a, p) => a + p[1] - p[0], 0)
const scale = (speechEnd - speechStart - gapTotal * 0.8) / want.reduce((a, b) => a + b, 0)
// Best choice of pauses: lengths should fit, and sentence breaks should be the long pauses.
const N = lines.length, M = pauses.length
const cost = Array.from({ length: N }, () => Array(M + 1).fill(Infinity)), back = Array.from({ length: N }, () => Array(M + 1).fill(-1))
const fit = (i, a, b) => { const d = b - a; if (d <= 0.1) return 50; return 9 * Math.log(d / (want[i] * scale)) ** 2 }
for (let i = 0; i < N; i++) for (let j = i === N - 1 ? M : 0; j < (i === N - 1 ? M + 1 : M); j++) {
  const end = j === M ? speechEnd : pauses[j][0]
  const bonus = j === M ? 0 : -2.2 * Math.min(1.1, pauses[j][1] - pauses[j][0])
  if (i === 0) { cost[0][j] = fit(0, speechStart, end) + bonus; continue }
  for (let k = 0; k < j && k < M; k++) { const c = cost[i - 1][k] + fit(i, pauses[k][1], end) + bonus; if (c < cost[i][j]) { cost[i][j] = c; back[i][j] = k } }
}
const ends = Array(N); let j = M
for (let i = N - 1; i >= 0; i--) { ends[i] = j; j = back[i][j] }
const timed = lines.map((l, i) => ({ ...l, t: i ? pauses[ends[i - 1]][1] : speechStart, end: ends[i] === M ? speechEnd : pauses[ends[i]][0] }))
/** Splits a long sentence at the comma nearest its middle, so captions stay within two lines on a phone. */
const split = (l) => {
  if (l.text.length <= 68) return [l]
  const commas = [...l.text.matchAll(/, /g)].map((m) => m.index + 1)
  if (!commas.length) return [l]
  const at = commas.sort((a, b) => Math.max(a, l.text.length - a) - Math.max(b, l.text.length - b))[0]
  const guess = l.t + (l.end - l.t) * sounds(l.text.slice(0, at)) / (sounds(l.text.slice(0, at)) + sounds(l.text.slice(at)))
  // The breath nearest the expected moment, if there is one.
  const breath = pauses.filter((p) => p[0] > l.t + 0.3 && p[1] < l.end - 0.3 && Math.abs(p[1] - guess) < 0.7).sort((a, b) => Math.abs(a[1] - guess) - Math.abs(b[1] - guess))[0]
  const cut = breath ? breath[1] : guess
  return [{ ...l, end: breath ? breath[0] : cut, text: l.text.slice(0, at) }, { ...l, t: cut, text: l.text.slice(at).trim() }]
}
const round = (v) => Math.round(v * 100) / 100
const sheet = {}
for (const b of beats) {
  const own = timed.filter((l) => l.beat === b.id)
  sheet[b.id] = { start: round(Math.max(0, own[0].t - 0.06)), end: round(own.at(-1).end + 0.12), lines: own.flatMap(split).map((l) => ({ t: round(l.t), end: round(l.end), text: l.text })) }
}
writeFileSync(new URL('../public/captions/narrationCues.json', import.meta.url), JSON.stringify({ file: '/audio/narrationFull.mp3', beats: sheet }, null, 1) + '\n')
timed.forEach((l, i) => console.log(l.beat.padEnd(8), l.t.toFixed(2).padStart(7), (l.end - l.t).toFixed(2).padStart(6), 'fit', ((l.end - l.t) / want[i] / scale).toFixed(2), ' pause', (i < N - 1 ? pauses[ends[i]][1] - pauses[ends[i]][0] : 0).toFixed(2), l.text.slice(0, 60)))
const used = new Set(ends); console.log('unused long pauses:', pauses.filter((p, i) => !used.has(i) && p[1] - p[0] > 0.45).map((p) => p.map((v) => v.toFixed(2)).join(' to ')).join(', ') || 'none')
