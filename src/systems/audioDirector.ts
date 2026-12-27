/**
 * Owns every sound. Listens to the timeline and decides what plays: the narrator, the piano bed and the scene sound.
 * Nothing is created or played until `unlock` is called from a click or key press (hard rule 4).
 * The narrator also keeps the time for captions, so captions work with the sound off.
 */
import { Howl, Howler } from 'howler'
import { chapters, soundSettings as S, type Ambience } from '../config/journey'
import { beatAt, beats, SILENCE } from './beats'
import { file, fileNow } from './preload'
import { getTime, locate, segments } from './scrollTimeline'

interface Cue { start: number; end: number; lines: Array<{ t: number; end: number; text: string }> }
interface CueSheet { file: string; beats: Record<string, Cue> }

/** Goes from one level to another at a steady rate. */
const step = (from: number, to: number, by: number) => (from < to ? Math.min(to, from + by) : Math.max(to, from - by))

/** A loop whose passes overlap, so the join cannot be heard. */
class Bed {
  level = 0
  private howl: Howl
  private pass = -1
  private last = -1
  private want = false
  constructor(url: string, private length: number) {
    this.howl = new Howl({ src: [fileNow(url)], format: ['mp3'], volume: 0 })
  }
  private begin() {
    this.last = this.pass
    this.pass = this.howl.play()
    this.howl.volume(this.level, this.pass)
  }
  /** Seconds into the loop, or null while silent. */
  get position() { return this.pass >= 0 && this.want ? (this.howl.seek(this.pass) as number) : null }
  update(target: number, dt: number, fade = S.crossfade) {
    if (target === 0 && this.level < 0.002) this.level = 0
    this.level = step(this.level, target, dt / fade * Math.max(0.2, target, this.level))
    if (this.level <= 0.0005 && target === 0) {
      if (this.want) { this.howl.stop(); this.pass = this.last = -1; this.want = false }
      return
    }
    if (this.howl.state() !== 'loaded') return
    if (!this.want) { this.want = true; this.begin() }
    if ((this.howl.seek(this.pass) as number) >= this.length) this.begin()
    this.howl.volume(this.level, this.pass)
    if (this.last >= 0) this.howl.volume(this.level, this.last)
  }
  free() { this.howl.unload() }
}

let sheet: CueSheet | null = null
let unlocked = false
let voice: Howl | null = null
let voiceId = -1
let piano: Bed | null = null
const scenes = new Map<Ambience, Bed>()

/** The beat being spoken, seconds into the recording, and whether it is still going. */
let current = -1
let clock = 0
let speaking = false
let waited = 0
/** The last beat heard to its end, so resting at a stop does not repeat it. */
let heard = -1
let inside = 0

// What the interface shows.
interface SoundState { muted: boolean; unlocked: boolean; captions: boolean; caption: string }
const keep = (k: string, v: boolean) => { try { sessionStorage.setItem(k, v ? '1' : '0') } catch { /* private window */ } }
const recall = (k: string, d: boolean) => { try { const v = sessionStorage.getItem(k); return v === null ? d : v === '1' } catch { return d } }
let ui: SoundState = { muted: recall('journeyMuted', false), unlocked: false, captions: recall('journeyCaptions', true), caption: '' }
const listeners = new Set<() => void>()
const set = (p: Partial<SoundState>) => { ui = { ...ui, ...p }; listeners.forEach((l) => l()) }
export const soundStore = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
  get: () => ui,
}

/** Call from a click, tap or key press. Also turns the sound on when the visitor asks for it. */
export function unlock() {
  if (unlocked) return
  unlocked = true
  Howler.autoSuspend = false
  Howler.mute(ui.muted)
  voice = new Howl({ src: [fileNow(sheet?.file ?? '/audio/narrationFull.mp3')], format: ['mp3'], volume: S.narration })
  piano = new Bed(S.loops.piano.file, S.loops.piano.length)
  void Howler.ctx?.resume()
  set({ unlocked: true })
}
export function toggleSound() {
  if (!unlocked) { ui.muted = false; keep('journeyMuted', false); unlock(); return }
  const muted = !ui.muted
  Howler.mute(muted)
  keep('journeyMuted', muted)
  set({ muted })
}
export function toggleCaptions() {
  keep('journeyCaptions', !ui.captions)
  set({ captions: !ui.captions })
}

function hush(fade = 0.35) {
  if (voice && voiceId >= 0) {
    const id = voiceId
    voice.fade(voice.volume(id) as number, 0, fade * 1000, id)
    voice.once('fade', () => voice?.stop(id), id)
  }
  voiceId = -1
  speaking = false
}

function speak(i: number) {
  hush()
  current = i
  clock = sheet!.beats[beats[i].id].start
  speaking = true
  waited = 0
  if (voice?.state() === 'loaded') sound()
}
function sound() {
  voiceId = voice!.play()
  voice!.seek(clock, voiceId)
  voice!.volume(S.narration, voiceId)
}

/** Seconds of narration still to come in beat i: all of it if it has not begun. */
export function narrationLeft(i: number): number {
  const cue = sheet?.beats[beats[i].id]
  if (!cue || heard === i) return 0
  return current === i && speaking ? Math.max(0, cue.end - clock) : cue.end - cue.start
}
/** Where the drummers' sound is in its loop, so the drummers in the scene can keep to it. */
export const drumPosition = () => scenes.get('drums')?.position ?? null

/** While a frame is open the narrator waits: 'soft' keeps the piano, 'quiet' keeps silence. */
let reading: 'soft' | 'quiet' | null = null
export function setReading(r: typeof reading, wasTold = false) {
  if (r && speaking) { heard = current; hush() }
  reading = r
  // Someone who has just read a great window does not need to hear its line as well.
  const i = beatAt(getTime())
  if (!r && wasTold && i >= 0) current = heard = i
  inside = 0
}

/** While the visitor walks freely, a line that has begun may end, but no new one starts. */
let strolling = false
export function setStrolling(s: boolean) { strolling = s; inside = 0 }

function narrate(t: number, dt: number) {
  if (!sheet || reading) return
  const i = beatAt(t)
  // A beat begins once the picture has truly arrived, not when it only flies past.
  inside = i >= 0 ? inside + dt : 0
  // Frame 6 is spoken into complete silence, so it waits until every other sound has gone.
  const hushed = i < 0 || !beats[i].quiet || (!piano?.level && [...scenes.values()].every((b) => !b.level))
  if (i >= 0 && !strolling && i !== current && inside > 0.25 && heard !== i && hushed) speak(i)
  if (current < 0) return
  const cue = sheet.beats[beats[current].id]
  const next = beats[current + 1]
  // Moving on: a line may finish between stops, but never runs into the next one, or into the silence.
  // The beat itself always counts as part of its line, or autoplay would wait at its end for words already heard.
  const limit = next ? Math.max(next.from - 0.2, beats[current].to) : Infinity
  if (t > limit || t < beats[current].from - 0.6) { hush(); current = -1; heard = -1; return }
  if (!speaking) return
  if (voice && voiceId < 0) {
    // Not loaded yet: wait a little for it, then let the captions carry on alone.
    if (voice.state() === 'loaded') sound()
    else if (waited < 5) { waited += dt; return }
  }
  const at = voice && voiceId >= 0 && voice.playing(voiceId) ? (voice.seek(voiceId) as number) : NaN
  clock = Number.isFinite(at) && at >= cue.start - 0.2 ? Math.max(clock, at) : clock + dt
  if (clock >= cue.end) { hush(0.08); heard = current }
}

function captionNow(): string {
  if (!sheet || current < 0 || !speaking) return ''
  let text = ''
  for (const l of sheet.beats[beats[current].id].lines) if (clock >= l.t - 0.1) text = l.text
  return text
}

/** Called every frame. */
export function updateSound(dt: number) {
  const t = getTime()
  narrate(t, dt)
  const caption = captionNow()
  if (caption !== ui.caption) set({ caption })
  if (!unlocked) return

  const { index } = locate(t)
  const quiet = reading === 'quiet' || (t > SILENCE[0] && t < SILENCE[1])
  const chapter = chapters[index]
  const here: Ambience = quiet ? 'none' : chapter.ambience
  const ducked = speaking || here === 'drums'
  piano!.update(chapter.piano && !quiet ? S.piano * (ducked ? S.duck : 1) : 0, dt, quiet ? 1.2 : S.crossfade)

  // Scene sounds are unpacked a chapter ahead and let go once well behind.
  const nearby = new Set<Ambience>([index - 1, index, index + 1].map((i) => chapters[i]?.ambience).filter((a) => a && a !== 'none') as Ambience[])
  for (const a of nearby) if (!scenes.has(a)) { const l = S.loops[a as keyof typeof S.loops]; scenes.set(a, new Bed(l.file, l.length)) }
  for (const [a, bed] of scenes) {
    bed.update(a === here ? S.ambience[a] * (speaking ? S.ambienceDuck : 1) : 0, dt, quiet ? 1.2 : S.crossfade)
    if (!nearby.has(a) && bed.level <= 0.0005) { bed.free(); scenes.delete(a) }
  }
}

export function initSound(): () => void {
  let alive = true
  file('/captions/narrationCues.json').then((at) => fetch(at)).then((r) => r.json()).then((s: CueSheet) => { if (alive) sheet = s }).catch(() => { /* the journey still works without a narrator */ })
  const onHide = () => { if (unlocked) void (document.hidden ? Howler.ctx?.suspend() : Howler.ctx?.resume()) }
  document.addEventListener('visibilitychange', onHide)
  return () => { alive = false; document.removeEventListener('visibilitychange', onHide) }
}

/** For the checks: what is sounding now. */
export const soundReport = () => ({
  beat: current >= 0 ? beats[current].id : '', speaking, clock, voicePlaying: !!voice && voiceId >= 0 && voice.playing(voiceId),
  piano: piano?.level ?? 0, scenes: Object.fromEntries([...scenes].map(([a, b]) => [a, b.level])), unlocked, chapter: segments[locate(getTime()).index].id,
})
