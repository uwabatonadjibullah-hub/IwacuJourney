/**
 * All story content lives here: titles, narration text, timings, asset paths.
 * Scene code reads from this file and never hard codes wording.
 *
 * PLACEHOLDER MARKING
 * Anything not yet final carries `placeholder: true` (or a field listed in
 * `placeholderFields`). Nothing marked placeholder may ship. Run
 * `npm run check:dashes` before every review; it also lists open placeholders.
 *
 * Hard rule reminder: no hyphen, en dash, em dash or minus sign in any
 * string a visitor sees. Use spaces, commas or full stops.
 */

export const site = {
  /** Working title. Change it here once the final name is chosen. */
  title: 'Rwanda Journey',
  tagline: 'From the stars to the hills',
  enterLabel: 'Enter',
  scrollHint: 'Scroll to begin, or press Enter to let the journey play',
  skipIntroLabel: 'Skip intro',
  loadingLabel: 'Loading the journey',
  preparingLabel: 'Preparing the view',
  loadingNote: 'Everything loads first, so your flight stays smooth',
  stoppedLabel: 'The connection was lost',
  stoppedNote: 'What has already arrived is kept',
  retryLabel: 'Try again',
  closingLine: 'From the stars to the hills, this is Rwanda.',
  replayLabel: 'Replay',
  placeholder: true, // title and tagline are not final
}

export type ChapterId =
  | 'ch01' | 'ch02' | 'ch03' | 'ch04' | 'ch05' | 'ch06'
  | 'ch07' | 'ch08' | 'ch09' | 'ch10' | 'ch11' | 'ch12'

export type Ambience = 'none' | 'space' | 'wind' | 'drums' | 'city' | 'forest'

export interface CaptionLine {
  /** The caption text, exactly as it should appear on screen. */
  text: string
}

export interface Timing {
  /** Seconds of zoom in toward this chapter's stop. */
  arrive: number
  /** Seconds resting at the stop (autoplay waits longer if narration runs on). */
  hold: number
  /** Seconds of zoom out of this chapter into the next. */
  leave: number
  /** Seconds into the hold where the camera comes to rest, at the chapter's best view. */
  rest: number
  /** Seconds into the hold after which the chapter title clears. Shown throughout if left out. */
  titleFor?: number
}

export interface HallwayFrame {
  id: string
  title: string
  /** Year or date shown under the title, if any. */
  date?: string
  narration: CaptionLine[]
  /** Frame 6: piano stops, light dims, no animation, camera holds. */
  quiet?: boolean
  /** The last frame is the one the camera dives into (chapter 9). */
  portal?: boolean
  /** Image or video path once the owner supplies it. */
  media?: string
  placeholder: boolean
}

export interface Chapter {
  id: ChapterId
  /** Two digit number shown above the title. */
  number: string
  title: string
  /** Short label for the progress rail and chapter menu. */
  railLabel: string
  narration: CaptionLine[]
  timing: Timing
  /** Bright scenes get a soft shade behind the captions. */
  bright?: boolean
  /** Holds the narration from line `line` back until `at` seconds into the hold, so words and picture meet. */
  secondBeat?: { line: number; at: number }
  ambience: Ambience
  /** Piano bed plays under this chapter. */
  piano: boolean
  /** Flat colour used while the scene is still a placeholder. */
  placeholderColour: string
  /** Asset paths, relative to /public. Filled in from M6 onward. */
  assets: Record<string, string>
  /** Which parts of this chapter are still placeholders. */
  placeholderFields: Array<'narration' | 'visuals' | 'audio' | 'timing'>
  frames?: HallwayFrame[]
}

/** Draft narration written as a starting point. The owner rewrites or approves it before recording. */
const draft: Chapter['placeholderFields'] = ['narration', 'visuals', 'audio', 'timing']

export const hallwayFrames: HallwayFrame[] = [
  {
    id: 'frame01',
    title: 'The founding of the Kingdom of Rwanda',
    narration: [{ text: 'It began with a kingdom, founded on these hills many centuries ago.' }],
    placeholder: true,
  },
  {
    id: 'frame02',
    title: 'The royal court and the ingoro',
    narration: [{ text: 'At court, the king and the queen mother ruled among advisers, poets and drummers.' }],
    placeholder: true,
  },
  {
    id: 'frame03',
    title: 'Mwami Kigeli IV Rwabugiri and the expanded kingdom',
    narration: [{ text: 'Under Mwami Kigeli IV Rwabugiri, the kingdom grew to its widest reach.' }],
    placeholder: true,
  },
  {
    id: 'frame04',
    title: 'The colonial period',
    narration: [{ text: 'Then came the colonial period, and with it, divisions that would cost the nation dearly.' }],
    placeholder: true,
  },
  {
    id: 'frame05',
    title: 'Independence',
    date: '1 July 1962',
    narration: [{ text: 'On 1 July 1962, Rwanda became independent.' }],
    placeholder: true,
  },
  {
    id: 'frame06',
    title: 'The 1994 Genocide against the Tutsi',
    date: '1994',
    narration: [
      { text: 'In one hundred days, the 1994 Genocide against the Tutsi took more than one million lives.' },
      { text: 'We remember them.' },
    ],
    quiet: true,
    placeholder: true,
  },
  {
    id: 'frame07',
    title: 'Unity and rebuilding',
    narration: [{ text: 'From the deepest loss, Rwandans chose unity, and began to rebuild together.' }],
    placeholder: true,
  },
  {
    id: 'frame08',
    title: 'A nation looking forward',
    narration: [{ text: 'And today, a nation looks forward.' }],
    portal: true,
    placeholder: true,
  },
]

export const chapters: Chapter[] = [
  {
    id: 'ch01',
    number: '01',
    title: 'Enter',
    railLabel: 'Enter',
    narration: [],
    timing: { arrive: 0, hold: 2, leave: 3, rest: 0.05 },
    ambience: 'none',
    piano: false,
    placeholderColour: '#07080C',
    assets: {},
    placeholderFields: ['timing'],
  },
  {
    id: 'ch02',
    number: '02',
    title: 'The universe',
    railLabel: 'The universe',
    narration: [
      { text: 'Before the hills, before the drums, there was light.' },
      { text: 'Light that crossed the dark for billions of years, past stars that have no names.' },
    ],
    timing: { arrive: 3, hold: 10, leave: 4, rest: 4 },
    ambience: 'space',
    piano: true,
    placeholderColour: '#0B0F2A',
    assets: {},
    placeholderFields: ['narration', 'audio', 'timing'],
  },
  {
    id: 'ch03',
    number: '03',
    title: 'The Milky Way',
    railLabel: 'The Milky Way',
    narration: [
      { text: 'Among countless galaxies, one spiral turns slowly in the dark.' },
      { text: 'In one of its arms, a small yellow star keeps a blue world warm.' },
    ],
    timing: { arrive: 3, hold: 10, leave: 4, rest: 4 },
    ambience: 'space',
    piano: true,
    placeholderColour: '#1C1240',
    assets: {},
    placeholderFields: ['narration', 'audio', 'timing'],
  },
  {
    id: 'ch04',
    number: '04',
    title: 'Earth',
    railLabel: 'Earth',
    narration: [
      { text: 'That world is ours. As it turns, Africa rises to meet us.' },
      { text: 'Just south of the equator, in the heart of the continent, lies Rwanda.' },
    ],
    timing: { arrive: 3, hold: 11, leave: 4, rest: 5 },
    ambience: 'wind',
    piano: true,
    placeholderColour: '#0A3A66',
    assets: {
      earthDay: '/images/chapter04EarthDay.webp',
      earthNight: '/images/chapter04EarthNight.webp',
      clouds: '/earth/clouds.webp',
    },
    placeholderFields: ['narration', 'audio', 'timing'],
  },
  {
    id: 'ch05',
    bright: true,
    number: '05',
    title: 'The thousand hills',
    railLabel: 'The thousand hills',
    narration: [
      { text: 'Rwanda, the land of a thousand hills.' },
      { text: 'Morning mist rests in the valleys, and every hill holds a story.' },
    ],
    timing: { arrive: 3, hold: 10, leave: 4, rest: 7 },
    ambience: 'wind',
    piano: true,
    placeholderColour: '#2E6B3A',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch06',
    bright: true,
    number: '06',
    title: 'Culture',
    railLabel: 'Culture',
    narration: [
      { text: 'Here, culture is carried in the hands and in the heart.' },
      { text: 'Women weave uduseke, baskets of patience and meaning.' },
      { text: 'The intore dance with pride, and the ingoma speak across the hills.' },
    ],
    timing: { arrive: 3, hold: 14, leave: 4, rest: 9 },
    ambience: 'drums',
    piano: true,
    placeholderColour: '#7A3B1D',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch07',
    bright: true,
    number: '07',
    title: 'The ingoro',
    railLabel: 'The ingoro',
    narration: [
      { text: 'On a hill in Nyanza stands the ingoro, the royal palace.' },
      { text: 'For centuries the royal court moved from hill to hill. Here, at Nyanza, it came to rest. Let us step inside.' },
    ],
    timing: { arrive: 3, hold: 11, leave: 4, rest: 8 },
    ambience: 'wind',
    piano: true,
    placeholderColour: '#8C6A3F',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch08',
    number: '08',
    title: 'The museum hallway',
    railLabel: 'The museum hallway',
    narration: [
      { text: 'Walk with us through the story of a nation.' },
      ...hallwayFrames.flatMap((f) => f.narration),
    ],
    timing: { arrive: 3, hold: 48, leave: 3, rest: 0.6, titleFor: 1.2 },
    ambience: 'none',
    piano: true,
    placeholderColour: '#2A1E14',
    assets: {},
    placeholderFields: draft,
    frames: hallwayFrames,
  },
  {
    id: 'ch09',
    number: '09',
    title: 'Into the last frame',
    railLabel: 'Into the last frame',
    narration: [{ text: 'Through that last frame, the story opens into today.' }],
    timing: { arrive: 2, hold: 6, leave: 3, rest: 1.2 },
    ambience: 'none',
    piano: true,
    placeholderColour: '#B5793F',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch10',
    bright: true,
    number: '10',
    title: 'Modern Rwanda',
    railLabel: 'Modern Rwanda',
    narration: [
      { text: 'Kigali glows at golden hour.' },
      { text: 'The Kigali Convention Centre, Amahoro Stadium, BK Arena.' },
      { text: 'A city built on hope and hard work.' },
    ],
    timing: { arrive: 3, hold: 12, leave: 4, rest: 0.5 },
    ambience: 'city',
    piano: true,
    placeholderColour: '#C27A2C',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch11',
    bright: true,
    number: '11',
    title: 'The Virunga',
    railLabel: 'The Virunga',
    narration: [
      { text: 'In the north, the Virunga volcanoes rise above the clouds.' },
      { text: 'In their forests live the mountain gorillas, protected by the people who share this land.' },
    ],
    timing: { arrive: 3, hold: 12, leave: 4, rest: 11.6 },
    secondBeat: { line: 1, at: 8.8 },
    ambience: 'forest',
    piano: true,
    placeholderColour: '#1F4A2E',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch12',
    bright: true,
    number: '12',
    title: 'Closing',
    railLabel: 'Closing',
    narration: [
      { text: 'From the stars to the hills, this is Rwanda.' },
      { text: 'Murakaza neza. Welcome.' },
    ],
    timing: { arrive: 4, hold: 8, leave: 0, rest: 7.95 },
    ambience: 'none',
    piano: true,
    placeholderColour: '#20603D',
    assets: {},
    placeholderFields: draft,
  },
]

/** Brand palette from the design system section of PLAN.md. */
export const colours = {
  base: '#07080C',
  text: '#F4EFE6',
  quietText: 'rgba(244, 239, 230, 0.6)',
  sky: '#00A1DE',
  sun: '#FAD201',
  green: '#20603D',
  earth: '#B5793F',
}

/** Scroll and timeline feel. See "Scroll and zoom architecture" in PLAN.md. */
export const journeySettings = {
  /**
   * How far one notch of the wheel carries the flight, in felt units (see systems/pace.ts).
   * Lower is slower and gentler. This is the main control for scroll pace.
   */
  feltPerNotch: 0.9,
  /** Fastest the flight can move while scrolling, in felt units per second. */
  topSpeed: 3.2,
  /** How far scrolling may run ahead of the picture, in felt units. Small, so the camera stops soon after the wheel. */
  maxLead: 2.4,
  /** Autoplay cruising speed, in felt units per second. It slows down by itself to wait for the narration. */
  autoplaySpeed: 1.7,
  /**
   * The museum walk stops at every frame. Felt units per second while scrolling, on the way between two frames and
   * at a frame, so none can be rushed past, and while the journey plays by itself. Then the seconds autoplay
   * rests at a frame when nothing is said there, for the hundred days a little longer.
   */
  museum: { walkSpeed: 1.6, standSpeed: 0.9, autoplaySpeed: 1, maxLead: 1.5, linger: 4, lingerQuiet: 5,
    // Walking freely: metres for one notch of the wheel and for a swipe over the whole screen, metres a second at most,
    // metres that may be saved up, and radians turned by a drag as long as the screen is high.
    strollPerNotch: 0.9, strollPerSwipe: 6, strollSpeed: 2.8, strollLead: 1.8, turnPerScreen: 1.7,
  },
  /** Milliseconds without scroll input before the page settles into a stop close by. */
  snapIdleMs: 260,
  /** How close a stop must be to settle into it, in felt units. */
  settleWithin: 1.5,
  /** Jumps between chapters with keys, menu or rail: felt units per second, and shortest and longest time. */
  jumpSpeed: 2.8,
  jumpMinDuration: 3.4,
  jumpMaxDuration: 9,
}

/** Sound levels, from 0 to 1, and fades in seconds. */
export const soundSettings = {
  narration: 1,
  piano: 0.42,
  /** What the piano falls to under narration and drums, as a share of its level. */
  duck: 0.6,
  ambience: { none: 0, space: 0.2, wind: 0.24, drums: 0.4, city: 0.26, forest: 0.4 } as Record<Ambience, number>,
  /** What scene sound falls to under narration, as a share of its level. */
  ambienceDuck: 0.5,
  crossfade: 2,
  /** Loop lengths in seconds, as printed by scripts/makeBeds.py. Passes overlap by the fade baked into each file. */
  loops: {
    piano: { file: '/audio/pianoBed.mp3', length: 96 },
    space: { file: '/audio/ambienceSpace.mp3', length: 36 },
    wind: { file: '/audio/ambienceWind.mp3', length: 36 },
    drums: { file: '/audio/ambienceDrums.mp3', length: 31.2195 },
    city: { file: '/audio/ambienceCity.mp3', length: 36 },
    forest: { file: '/audio/ambienceForest.mp3', length: 36 },
  },
  /** The voice is a generated stand in, and the beds are made in code. None of them may ship without approval. */
  placeholder: true,
}

/** Labels for interface controls. */
export const uiText = {
  railLabel: 'Chapters',
  menuTitle: 'Chapters',
  menuClose: 'Close',
  menuOpen: 'Open the chapter menu',
  menuHint: 'Press Escape to close',
  placeholderBadge: 'Placeholder visual',
  play: 'Play the journey',
  pause: 'Pause the journey',
  soundOn: 'Turn sound on',
  soundOff: 'Turn sound off',
  captionsOn: 'Show captions',
  captionsOff: 'Hide captions',
  transcript: 'Read the full story',
  transcriptBack: 'Back to chapters',
  museumHint: 'Click a frame to read it, drag anywhere else to look around',
  museumHintTouch: 'Tap a frame to read it, swipe sideways to look around',
  strollContinue: 'Continue the Flow',
  strollHint: 'Drag to look around, scroll to walk, click a frame to read it',
  strollHintTouch: 'Swipe sideways to turn, up to walk, tap a frame to read it',
  museumRead: 'Read the nearest frame',
  museumAll: 'All frames',
  museumIndex: 'Every frame in the museum',
  museumClose: 'Close this frame',
  museumPrevious: 'Previous',
  museumNext: 'Next',
  museumOf: 'of',
}
