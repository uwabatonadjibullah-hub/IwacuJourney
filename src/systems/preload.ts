/**
 * Everything the journey shows or plays is fetched before it begins, and kept in memory.
 * Once `ready` is true nothing is asked of the network again, so scrolling never waits for wifi.
 * The list of files is made by vite.config.ts from the public folder, so a new file cannot be forgotten.
 */
import files from 'virtual:files'

export interface LoadState {
  phase: 'loading' | 'preparing' | 'stopped' | 'ready'
  /** How far along, in whole percent. */
  percent: number
}

/** What must be at hand first, so that the world can be built while the rest still arrives. */
const ORDER = ['/earth/', '/images/', '/models/', '/captions/', '/audio/', '/museum/']
const AT_ONCE = 6
/** A line that gives nothing for this long counts as broken. */
const STALL_MS = 20000
const RETRIES = 4
/** The share of the bar that belongs to fetching. The rest is building the world and drawing it once. */
const FETCHING = 80

const sizes = new Map(files)
const total = files.reduce((s, [, n]) => s + n, 0)
const got = new Map<string, number>()
const kept = new Map<string, string>()
const waiting = new Map<string, { promise: Promise<string>; done: (at: string) => void }>()
for (const [url] of files) {
  let done!: (at: string) => void
  waiting.set(url, { promise: new Promise<string>((r) => { done = r }), done })
}

let state: LoadState = { phase: 'loading', percent: 0 }
let prepared = 0
const listeners = new Set<() => void>()
export const loadStore = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
  get: () => state,
}
export const isReady = () => state.phase === 'ready'
function update(phase = state.phase) {
  let bytes = 0
  for (const [url, n] of got) bytes += Math.min(n, sizes.get(url)!)
  const percent = phase === 'ready' ? 100 : Math.max(state.percent, Math.min(99, Math.floor((bytes / total) * FETCHING + prepared * (100 - FETCHING))))
  if (phase === state.phase && percent === state.percent) return
  state = { phase, percent }
  listeners.forEach((l) => l())
}

/** Fetches one file, watching that it keeps coming. */
async function fetchFile(url: string): Promise<Blob> {
  const stop = new AbortController()
  let timer = window.setTimeout(() => stop.abort(), STALL_MS)
  try {
    const res = await fetch(url, { signal: stop.signal })
    // A server that answers a missing file with its front page has not given us the file.
    if (!res.ok || !res.body || res.headers.get('content-type')?.startsWith('text/html')) throw new Error(`${res.status} ${url}`)
    const reader = res.body.getReader()
    const parts: BlobPart[] = []
    let n = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      window.clearTimeout(timer)
      timer = window.setTimeout(() => stop.abort(), STALL_MS)
      parts.push(value)
      n += value.length
      got.set(url, n)
      update()
    }
    return new Blob(parts, { type: res.headers.get('content-type') ?? '' })
  } finally {
    window.clearTimeout(timer)
  }
}

let started = false
let queue: string[] = []
let failed: string[] = []
async function worker() {
  for (let url = queue.shift(); url; url = queue.shift()) {
    for (let k = 0; ; k++) {
      try {
        kept.set(url, URL.createObjectURL(await fetchFile(url)))
        got.set(url, sizes.get(url)!)
        waiting.get(url)!.done(kept.get(url)!)
        break
      } catch (e) {
        got.delete(url)
        if (k >= RETRIES) { console.warn('Could not load', url, e); failed.push(url); break }
        await new Promise((r) => window.setTimeout(r, 700 * 2 ** k))
      }
    }
  }
}
async function run() {
  await Promise.all(Array.from({ length: AT_ONCE }, worker))
  update(failed.length ? 'stopped' : state.phase === 'ready' ? 'ready' : 'preparing')
}
/** Begins fetching. Calling it again changes nothing. */
export function startLoading() {
  if (started) return
  started = true
  const rank = (u: string) => { const i = ORDER.findIndex((o) => u.startsWith(o)); return i < 0 ? ORDER.length : i }
  queue = files.map(([u]) => u).sort((a, b) => rank(a) - rank(b))
  void run()
  // When the connection comes back, carry on without being asked.
  window.addEventListener('online', retryLoading)
}
/** Tries again for the files that would not come. What has already arrived is kept. */
export function retryLoading() {
  if (state.phase !== 'stopped') return
  queue = failed
  failed = []
  update('loading')
  void run()
}

/** The address in memory of a file from the public folder, once it has arrived. */
export function file(url: string): Promise<string> {
  startLoading()
  const w = waiting.get(url)
  if (!w) throw new Error(`${url} is not in the public folder`)
  return w.promise
}
/** The same, at once: for sounds, which are only made after the journey has loaded. */
export const fileNow = (url: string) => kept.get(url) ?? url

const pictures = new Set<Promise<unknown>>()
/** A picture, fetched and decoded. */
export function picture(url: string): Promise<HTMLImageElement> {
  const p = file(url).then(async (at) => {
    const im = new Image()
    im.src = at
    // Some browsers will not decode very large pictures ahead of time; those are decoded when drawn.
    await im.decode().catch(() => new Promise((r) => { if (im.complete) r(0); else im.onload = im.onerror = r }))
    return im
  })
  pictures.add(p)
  void p.finally(() => pictures.delete(p))
  return p
}

/** Everything that has been asked for is here: all files, all pictures decoded, all lettering. */
export async function allHere() {
  await Promise.all([...waiting.values()].map((w) => w.promise))
  while (pictures.size) await Promise.all(pictures)
  await Promise.all([300, 400, 600, 800].map((w) => document.fonts.load(`${w} 20px Montserrat`).catch(() => {})))
}
/** The world tells how far its own preparing has come, from 0 to 1. */
export function preparing(share: number) { prepared = share; update() }
export function finishLoading() { update('ready') }
