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
    narration: [{ text: 'At the ingoro, the Mwami held court, surrounded by advisers, poets and drummers.' }],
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
    timing: { arrive: 0, hold: 2, leave: 3 },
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
    timing: { arrive: 3, hold: 10, leave: 4 },
    ambience: 'space',
    piano: true,
    placeholderColour: '#0B0F2A',
    assets: {
      carina: '/images/chapter02Carina.webp',
      deepField: '/images/chapter02DeepField.webp',
    },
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
    timing: { arrive: 3, hold: 10, leave: 4 },
    ambience: 'space',
    piano: true,
    placeholderColour: '#1C1240',
    assets: { milkyWay: '/images/chapter03MilkyWay.webp' },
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
    timing: { arrive: 3, hold: 11, leave: 4 },
    ambience: 'wind',
    piano: true,
    placeholderColour: '#0A3A66',
    assets: {
      earthDay: '/images/chapter04EarthDay.webp',
      earthNight: '/images/chapter04EarthNight.webp',
      // PLACEHOLDER: clouds are drawn in the shader until a NASA cloud map is added.
    },
    placeholderFields: ['narration', 'audio', 'timing'],
  },
  {
    id: 'ch05',
    number: '05',
    title: 'The thousand hills',
    railLabel: 'The thousand hills',
    narration: [
      { text: 'Rwanda, the land of a thousand hills.' },
      { text: 'Morning mist rests in the valleys, and every hill holds a story.' },
    ],
    timing: { arrive: 3, hold: 10, leave: 4 },
    ambience: 'wind',
    piano: true,
    placeholderColour: '#2E6B3A',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch06',
    number: '06',
    title: 'Culture',
    railLabel: 'Culture',
    narration: [
      { text: 'Here, culture is carried in the hands and in the heart.' },
      { text: 'Women weave uduseke, baskets of patience and meaning.' },
      { text: 'The intore dance with pride, and the ingoma speak across the hills.' },
    ],
    timing: { arrive: 3, hold: 14, leave: 4 },
    ambience: 'drums',
    piano: true,
    placeholderColour: '#7A3B1D',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch07',
    number: '07',
    title: 'The ingoro',
    railLabel: 'The ingoro',
    narration: [
      { text: 'On a hill in Nyanza stands the ingoro, the royal palace.' },
      { text: 'Its woven walls remember the kings who lived within. Let us step inside.' },
    ],
    timing: { arrive: 3, hold: 11, leave: 4 },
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
    timing: { arrive: 3, hold: 48, leave: 3 },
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
    timing: { arrive: 2, hold: 6, leave: 3 },
    ambience: 'none',
    piano: true,
    placeholderColour: '#B5793F',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch10',
    number: '10',
    title: 'Modern Rwanda',
    railLabel: 'Modern Rwanda',
    narration: [
      { text: 'Kigali glows at golden hour.' },
      { text: 'The Kigali Convention Centre, Amahoro Stadium, BK Arena.' },
      { text: 'A city built on hope and hard work.' },
    ],
    timing: { arrive: 3, hold: 12, leave: 4 },
    ambience: 'city',
    piano: true,
    placeholderColour: '#C27A2C',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch11',
    number: '11',
    title: 'The Virunga',
    railLabel: 'The Virunga',
    narration: [
      { text: 'In the north, the Virunga volcanoes rise above the clouds.' },
      { text: 'In their forests live the mountain gorillas, protected by the people who share this land.' },
    ],
    timing: { arrive: 3, hold: 12, leave: 4 },
    ambience: 'forest',
    piano: true,
    placeholderColour: '#1F4A2E',
    assets: {},
    placeholderFields: draft,
  },
  {
    id: 'ch12',
    number: '12',
    title: 'Closing',
    railLabel: 'Closing',
    narration: [
      { text: 'From the stars to the hills, this is Rwanda.' },
      { text: 'Murakaza neza. Welcome.' },
    ],
    timing: { arrive: 4, hold: 8, leave: 0 },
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
  /** Height of the scroll track, in viewport heights. */
  scrollTrackVh: 1200,
  /** ScrollTrigger scrub smoothing, in seconds. Higher feels heavier. */
  scrub: 1.2,
  /** Milliseconds without scroll input before the page eases to the nearest stop. */
  snapIdleMs: 220,
  /** Seconds the snap ease takes. */
  snapDuration: 1.1,
  /** Shortest and longest jump when moving between chapters with keys or the rail. */
  jumpMinDuration: 1.4,
  jumpMaxDuration: 4.5,
}

/** Labels for interface controls. */
export const uiText = {
  railLabel: 'Chapters',
  menuTitle: 'Chapters',
  menuClose: 'Close',
  menuHint: 'Press Escape to close',
  placeholderBadge: 'Placeholder visual',
}

/**
 * The nested zoom. Each entry describes the move from that chapter into the next.
 * anchor: where the next scene sits inside this one, in viewport heights from the centre (x right, y up).
 * factor: how much smaller the next scene is at that spot (about 10 per chapter).
 * direction 'out' reverses the move: this chapter sits inside the next one, and the camera pulls back.
 * Scene artwork must place its doorway, galaxy, hill top and so on at the anchor.
 */
export interface Dive {
  anchor: [number, number]
  factor: number
  direction: 'in' | 'out'
  /** When the next scene fades in, as transition progress from 0 to 1. By default it fades in as it grows from 45 to 80 percent of full size. */
  fadeIn?: [number, number]
}

export const dives: Partial<Record<ChapterId, Dive>> = {
  ch01: { anchor: [0, 0], factor: 4, direction: 'in' },
  ch02: { anchor: [0.1, 0.1], factor: 12, direction: 'in' }, // a small spiral galaxy in the deep field
  ch03: { anchor: [0, -0.312], factor: 30, direction: 'in' }, // the Sun, in the Orion Spur
  ch04: { anchor: [0, 0], factor: 12, direction: 'in' }, // Rwanda, turned to face us
  ch05: { anchor: [-0.04, -0.11], factor: 10, direction: 'in' }, // a hill top village
  ch06: { anchor: [0, 0.13], factor: 12, direction: 'in' }, // the hill of the ingoro
  ch07: { anchor: [0, -0.215], factor: 20, direction: 'in', fadeIn: [0.72, 0.96] }, // the ingoro doorway: the hall appears once its darkness fills the view
  ch08: { anchor: [0, 0.02], factor: 7, direction: 'in' }, // the last frame, at the end of the hall
  ch09: { anchor: [0, 0], factor: 3, direction: 'in' }, // into the picture
  ch10: { anchor: [0.06, 0.08], factor: 10, direction: 'in' }, // the volcanoes on the far horizon
  ch11: { anchor: [0, -0.02], factor: 8, direction: 'out' }, // pull back over the hills
}

/** Chapters already visible, small, at the anchor of the chapter before (galaxy, Earth, the last frame). */
export const previewInParent: ChapterId[] = ['ch03', 'ch04', 'ch09']
