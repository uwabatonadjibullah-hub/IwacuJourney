# Rwanda Journey website build plan

Dec 12, 2026 · @NADJIBULLAH

## Overview

The site is one continuous camera dive, driven by scroll: from the
universe, through the Milky Way and Earth, down to the hills of Rwanda,
into its culture, through the ingoro and its museum hallway of history,
and out into modern Rwanda and the Virunga. A narrator tells the story
chapter by chapter over slow piano and scene ambience. Visitors either
scroll at their own pace or press Enter and let the journey play by
itself.

**How to use this plan.** Save it as PLAN.md in the project folder and
paste the kickoff prompt from the last section into Claude Code. Claude
Code builds one milestone at a time and stops for review after each. The
first milestones use placeholder visuals, so the pacing, zoom and audio
can be judged before real assets exist.

**Working title:** Rwanda Journey. Change it in the config file once the
final name is chosen.

## Hard rules

These apply to every milestone. Claude Code checks its work against them
before reporting a milestone done.

1.  **No dash characters in anything a visitor sees or the owner
    handles.** No hyphen, en dash, em dash or minus sign in on screen
    text, titles, captions, narration subtitles, chapter names, alt
    text, asset file names or folder names. Use spaces, commas or full
    stops in text. Use underscores or camelCase in file names
    (ingoro_model.glb, chapter03Hills.webp). Package names and code
    syntax are exempt because they cannot change.

2.  **Font is Montserrat** for all text, loaded locally (self hosted),
    not from a third party at runtime.

3.  **No colour grading or colour correction** of supplied photos or
    video. Show them as delivered; the owner grades footage himself in
    Premiere Pro. Lighting and fog inside the 3D scenes are fine.

4.  **Sound starts only after a click.** Nothing plays before the
    visitor presses Enter.

5.  **Cultural accuracy.** Names stay in Kinyarwanda where they are the
    real names: ingoro, ingoma, uduseke, intore. Placeholders are
    clearly marked as placeholders and never shipped.

6.  **The 1994 Genocide against the Tutsi** is named with that exact
    wording. Its frame in the hallway is treated quietly (see chapter
    8).

7.  **Build in milestones** and stop for review at the end of each.
    Never skip ahead to polish before the journey works end to end.

## Tech stack and project structure

The site is a single page React app built with Vite, with one full
screen WebGL canvas behind a thin HTML layer for captions and controls.

| Need                 | Tool                                         | Why                                                              |
|----------------------|----------------------------------------------|------------------------------------------------------------------|
| Build and dev server | Vite + React + TypeScript                    | Fast reload; matches the owner's React class                     |
| 3D rendering         | three, @react-three/fiber, @react-three/drei | Scenes as React components; GLB loading, environment light, text |
| Scroll timeline      | gsap with ScrollTrigger                      | One master timeline scrubbed by scroll                           |
| Smooth scroll        | lenis                                        | Even, cinematic scroll on mouse wheel and touch                  |
| Audio                | howler                                       | Reliable playback, fades, sprites, mobile unlock                 |
| Post effects         | @react-three/postprocessing                  | Subtle bloom for stars, vignette, depth of field in the hallway  |
| Asset compression    | @gltf-transform/cli, sharp                   | Draco or meshopt for GLB, WebP and AVIF for images               |
| Font                 | @fontsource/montserrat                       | Self hosted Montserrat, weights 300, 400, 600, 800               |
| Checks               | Playwright                                   | Screenshots of each chapter to verify rendering                  |
| Hosting              | Vercel                                       | Static deploy from GitHub                                        |

Project structure (folders and files without dashes):

rwandaJourney/  
PLAN.md  
public/  
models/ ingoro_model.glb  
images/ chapter01Universe.webp ...  
video/ drummers_loop.mp4 ...  
audio/ narration_full.mp3, piano_bed.mp3, ambience\_\*.mp3  
captions/ narration_cues.json  
src/  
main.tsx  
App.tsx  
config/ journey.ts (chapters, timings, text)  
scenes/ one component per chapter  
systems/ scrollTimeline.ts, audioDirector.ts, chapterStops.ts  
ui/ EnterScreen, Captions, ProgressRail, SoundToggle  
styles/ global.css

Everything the story needs (chapter titles, narration text, cue times,
asset paths) lives in src/config/journey.ts, so wording and timing can
change without touching scene code.

## The journey

Twelve chapters form one unbroken dive. Each chapter has a stop point
where scrolling eases and its narration plays; the zoom between stops is
the transition.

| \#  | Chapter             | What the visitor sees                                                       | Technique                                            | Sound                        |
|-----|---------------------|-----------------------------------------------------------------------------|------------------------------------------------------|------------------------------|
| 1   | Enter               | Black screen, the title in Montserrat, an Enter button and a hint to scroll | HTML over a slow star field                          | Silence until click          |
| 2   | The universe        | Deep field of stars and nebula drifting past                                | Particle star field in 3D, layered nebula images     | Piano begins, space hum      |
| 3   | The Milky Way       | The spiral galaxy grows, camera dives into one arm                          | Galaxy image on a plane plus particles, scale zoom   | Piano, hum                   |
| 4   | Earth               | Earth turns until Africa faces us, then Rwanda                              | 3D sphere with day, night and cloud textures         | Piano, soft wind             |
| 5   | The thousand hills  | Clouds part over green hills and mist                                       | 2.5D layered images with parallax                    | Wind, birds                  |
| 6   | Culture             | Uduseke baskets, intore and the ingoma drummers in motion                   | 2.5D layers plus a looping drummer video             | Drums rise, piano ducks      |
| 7   | The ingoro          | The palace stands on its hill; the camera glides to the doorway and enters  | Artlist 3D ingoro GLB, real time lighting            | Drums fade, wind, footsteps  |
| 8   | The museum hallway  | A long hall; framed moments of history on both walls come alive as we pass  | 3D hallway, frames as image or video planes          | Piano alone, quiet room tone |
| 9   | Into the last frame | The camera dives into the final frame, which fills the screen               | Portal transition: frame plane scales to full screen | Piano swell                  |
| 10  | Modern Rwanda       | Kigali Convention Centre, Amahoro Stadium, BK Arena at golden hour          | 2.5D layered photos, slow push in                    | City ambience, piano         |
| 11  | The Virunga         | Mist over the volcanoes, into the forest, the gorillas                      | 2.5D layers plus a gorilla video loop                | Forest, birds, piano         |
| 12  | Closing             | The camera pulls back over the hills; the closing line and a replay button  | Reverse zoom, HTML closing card                      | Piano resolves               |

**Hallway frames (chapter 8).** A proposed set, in order. The owner
confirms the final list, dates and wording before the narration is
recorded.

1.  The founding of the Kingdom of Rwanda

2.  The royal court and the ingoro

3.  Mwami Kigeli IV Rwabugiri and the expanded kingdom

4.  The colonial period

5.  Independence, 1 July 1962

6.  The 1994 Genocide against the Tutsi

7.  Unity and rebuilding

8.  A nation looking forward (this is the last frame, the one we dive
    into)

**The museum (added later).** The first seven frames are large pictures
in carved gilt frames standing along the walk. Smaller pictures, 37 in
all, hang on the walls between them. A click or tap on any of them opens
it: the camera steps in front of it and its story drops down below.
Words, sources and picture credits live in src/config/museum.ts, all
drafts for the owner to approve; licences are in public/CREDITS.md.
Check it with npm run check:museum.

**A stop at every frame.** The walk rests face to face with each of the
45 frames, great and small, whether or not something is said there. The
full picture is lit and visible at once, without a click; a click or tap
only opens the words. The wheel, the keys and autoplay all go from frame
to frame and pass none by. Frame 6 keeps no picture, only its words on
dark stone.

**Walking freely.** The flight goes on by itself, or with the wheel from
frame to frame, until the visitor drags any place that is not a frame.
From then on the mouse turns the view all the way round and the wheel
walks where the visitor looks, never through a wall or a standing frame.
On a phone a swipe sideways turns and a swipe up or down walks; the arrow
keys do the same. Frames still open with a click. No new narration starts
during the walk, and light and music follow the place. The button
"Continue the Flow", top middle, carries the camera back to the path and
plays on from the nearest frame. See stroll.ts and stroller.ts.

**The walk of one hundred days.** After frame 6 the hall stays dark and
silent for a stretch of thirteen pictures that follow the 1994 Genocide
against the Tutsi in the order of the days, from the night of 6 April to
July and to Kwibuka. One hundred small lights stand along the walls, one
for each day. The pictures show places, memorials and documents, in soft
colours. No violence, no victims, no names of killers, no music.

**Frame 6 treatment.** The piano stops, the hallway light dims, the
frame shows a single still image or plain text with no animation, and
the camera holds there for a few seconds before moving on. No effects,
no zoom into it, no music under its narration.

## Scroll and zoom architecture

One master GSAP timeline drives the whole journey; scroll position,
autoplay and the progress rail all just move its playhead.

1.  **Master timeline.** The page is a tall scroll track (about 1200vh).
    ScrollTrigger maps scroll progress 0 to 1 onto the master timeline
    with scrub: 1.2 for a soft, weighted feel. Lenis smooths the input.

2.  **Chapters as timeline segments.** Each chapter owns a labelled
    segment (ch01 to ch12) with a duration taken from journey.ts. A
    chapter segment has three parts: arrive (zoom in), hold (stop point)
    and leave (zoom into the next scene).

3.  **Nested zoom.** Each scene sits inside a small region of the
    previous one. During the leave part, the camera flies toward that
    region while the current scene scales up and fades, and the next
    scene starts tiny and grows into view. Scale is exponential (each
    chapter roughly 10x deeper), so the move feels like a continuous
    dive rather than a cut.

4.  **Chapter stops.** At each hold, ScrollTrigger snaps to the chapter
    label with a gentle ease, and the scroll distance for the hold is
    long enough that a normal scroll speed rests there while the
    narration plays. Fast scrollers can push through; narration then
    fades out quickly rather than overlapping the next chapter.

5.  **Enter and autoplay.** The Enter button unlocks audio and starts
    autoplay: the timeline plays chapter by chapter, waiting at each
    hold until that chapter's narration ends, then moving on. Any wheel,
    touch or key input pauses autoplay and hands control back to scroll.
    A small play button resumes it.

6.  **Keyboard.** Space or the down arrow moves to the next chapter, the
    up arrow to the previous one. Escape opens a chapter menu.

7.  **Progress rail.** A thin vertical rail on the right shows twelve
    dots with chapter names on hover; clicking a dot tweens the timeline
    to that chapter.

8.  **Only the active scenes render.** At any moment only the current
    scene and its neighbours are mounted in the canvas; others are
    unmounted and their assets released, to keep memory low on phones.

## Audio system

An audioDirector module owns every sound, listens to the timeline and
decides what plays; scenes never play audio themselves.

**Three layers**

| Layer     | Source                                                                                                                   | Behaviour                                                                                    |
|-----------|--------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|
| Narration | One Artlist voice over take, narration_full.mp3                                                                          | Played in chapter segments using cue times; never overlaps itself                            |
| Music     | One Artlist slow piano track, piano_bed.mp3, looped seamlessly                                                           | Constant bed; ducks by about 40 percent under narration and drums; stops for hallway frame 6 |
| Ambience  | Short loops per scene, ambience_space.mp3, ambience_wind.mp3, ambience_drums.mp3, ambience_city.mp3, ambience_forest.mp3 | Crossfades over 2 seconds as chapters change                                                 |

**Narration cue sheet.** The full narration is recorded as one take (to
save Artlist free generations) and cut by time, not by file.
public/captions/narration_cues.json holds, per chapter, the start and
end time in the audio file and the caption lines with their own times:

{ "ch02": { "start": 0.0, "end": 14.2,  
"lines": \[ { "t": 0.0, "text": "Before the hills, before the drums,
there was light." } \] } }

Claude Code writes a small script that produces these times from the
audio with forced alignment (for example Whisper with word timestamps),
then the owner fine tunes them by hand.

**Captions.** Narration text shows as subtitles at the bottom centre in
Montserrat 400, on by default, with a toggle. Captions follow the cue
sheet line by line.

**Controls.** A sound toggle sits top right at all times. Volume and
mute state persist for the session. When the tab is hidden, all audio
pauses and resumes on return.

**Mobile unlock.** The Enter tap starts and immediately pauses every
Howl once, which unlocks audio on iOS and Android browsers.

## Asset pipeline and manifest

The ingoro exterior comes from Artlist; everything else is the owner's
photos and footage, free space imagery, or Artlist audio. Placeholders
stand in until each asset arrives.

**The ingoro from Artlist (one free 3D generation).**

1.  Reference image: a photo of the King's Palace in Nyanza from the
    owner, three quarter view, plain sky. If none is available, one free
    Artlist image generation makes it.

2.  Image to 3D with Artlist's free 3D model (Hyper3D Rodin v2.5 Fast),
    downloaded as a textured GLB.

3.  Clean in Blender if needed: centre the origin, set real scale
    (metres), remove floating bits, check the doorway is open.

4.  Compress: gltf-transform optimize ingoro_raw.glb ingoro_model.glb
    --compress meshopt --texture-compress webp. Target under 6 MB.

The generated model is an exterior shell. The museum hallway inside
(chapter 8) is built in code: walls, floor, ceiling beams, frames and
spotlights, textured to match the ingoro's woven interior. The camera
passes through the doorway and the scene swaps to the hallway while the
screen is filled by the dark entrance, so the cut is invisible.

**Manifest**

| Asset                                               | Chapter | Source                                                                   | Format                           |
|-----------------------------------------------------|---------|--------------------------------------------------------------------------|----------------------------------|
| Star field and nebula layers                        | 2       | Generated particles + NASA or ESA public domain images                   | WebP                             |
| Milky Way image                                     | 3       | NASA or ESA public domain                                                | WebP, 4096 px                    |
| Earth day, night, cloud textures                    | 4       | NASA Blue Marble, public domain                                          | WebP, 4096 px                    |
| Hills layers (sky, far hills, near hills, mist)     | 5       | Owner photos, separated into layers in Photoshop                         | PNG with transparency, then WebP |
| Uduseke, intore, drummers                           | 6       | Owner photos and footage                                                 | WebP layers, MP4 loop            |
| Ingoro exterior                                     | 7       | Artlist 3D                                                               | GLB                              |
| Hallway frame images                                | 8       | Owner selected archival images with permission, or painted illustrations | WebP                             |
| Kigali Convention Centre, Amahoro Stadium, BK Arena | 10      | Owner photos                                                             | WebP layers                      |
| Virunga, forest, gorillas                           | 11      | Owner photos and footage                                                 | WebP layers, MP4 loop            |
| Narration                                           | all     | Artlist voice over, one take                                             | MP3                              |
| Piano bed                                           | all     | Artlist music, slow solo piano                                           | MP3, loopable                    |
| Ambience loops                                      | all     | Free sound libraries with licences noted                                 | MP3                              |

**Video loops.** H.264 MP4, 1080 px on the long side, 6 to 10 seconds,
seamless loop, no audio track, colour left exactly as delivered. A WebM
version as a fallback.

**Licences.** Every non original asset gets a line in public/CREDITS.md
with its source and licence.

## Design system

The interface stays almost invisible: Montserrat type over the scenes, a
dark base, and the Rwandan flag colours used only as small accents.

**Type: Montserrat, self hosted**

| Use                        | Weight | Size (desktop / mobile) | Notes                                            |
|----------------------------|--------|-------------------------|--------------------------------------------------|
| Site title on Enter screen | 800    | 72 / 40 px              | Letter spacing 0.08em, uppercase                 |
| Chapter title              | 600    | 40 / 26 px              | Fades in at each stop, uppercase, spacing 0.12em |
| Chapter number             | 300    | 14 / 12 px              | Two digits, above the title (01, 02 ...)         |
| Captions                   | 400    | 20 / 16 px              | Max 2 lines, 60 characters per line              |
| Buttons and rail labels    | 600    | 13 / 12 px              | Uppercase, spacing 0.16em                        |

**Colour (proposed, owner may change)**

| Role         | Value                  | Use                                                  |
|--------------|------------------------|------------------------------------------------------|
| Base         | \#07080C               | Background, Enter screen                             |
| Text         | \#F4EFE6               | Titles and captions, warm ivory                      |
| Quiet text   | \#F4EFE6 at 60 percent | Chapter numbers, hints                               |
| Sky accent   | \#00A1DE               | Progress rail active dot, focus rings                |
| Sun accent   | \#FAD201               | Enter button hover, one highlight per screen at most |
| Green accent | \#20603D               | Closing card                                         |
| Earth        | \#B5793F               | Ingoro and hallway light warmth                      |

**UI elements**

- Enter button: outlined pill, ivory border, label ENTER, sun accent
  fill on hover.

- Caption bar: bottom centre, text shadow for legibility, no box.

- Progress rail: right edge, twelve small dots, active dot in sky
  accent.

- Sound toggle and caption toggle: top right, icon only, with labels for
  screen readers.

- Captions and titles sit on a soft dark gradient at the bottom of the
  screen only when the scene behind is bright.

## Performance, mobile and accessibility

The journey must run smoothly on a mid range Android phone over Rwandan
mobile data, not just on a fast laptop.

**Budgets**

| Measure                                                | Target                                                |
|--------------------------------------------------------|-------------------------------------------------------|
| First load before Enter (HTML, JS, font, Enter screen) | Under 1.5 MB                                          |
| Assets per chapter                                     | Under 8 MB                                            |
| Everything together, loaded before Enter               | About 24 MB, kept as small as it will go              |
| Frame rate                                             | 60 fps desktop, 30 fps or better on a mid range phone |
| Draw calls per frame                                   | Under 150                                             |
| Device pixel ratio                                     | Capped at 1.5 on mobile, 2 on desktop                 |

**Loading.** The Enter screen loads first and shows a thin loading line.
Everything else, for every chapter, is fetched and prepared behind it.
Enter, scrolling and keys wake only when all of it is ready, so nothing
is asked of the network during the flight. A short break in the line is
mended without a word; a long one is told, with a Try again button that
fetches only what is missing. Check it with npm run check:loading.

**Mobile.** Lower resolution textures (2048 px) and fewer particles
below 768 px width. Portrait framing for every scene: important subjects
stay inside the centre 60 percent of the width. Touch scroll works with
Lenis; tap to pause or resume autoplay.

**Accessibility**

- prefers-reduced-motion: replace zooms with gentle crossfades between
  chapter stills; autoplay still works.

- Captions on by default; the full narration transcript is also
  available as plain text from the chapter menu.

- Every control reachable by keyboard with a visible focus ring; labels
  for screen readers.

- A Skip intro link on the Enter screen goes straight to a chapter menu.

- Text contrast of at least 4.5 to 1 against the scene behind it, using
  the bottom gradient where needed.

**Fallback.** If WebGL is unavailable, show the chapters as a vertical
scroll of stills with captions and the same audio.

## Milestones

Eight milestones, each ending with a review. Claude Code takes
Playwright screenshots of every chapter stop at the end of each
milestone and lists what was checked.

1.  **M1 Setup.** Vite, React, TypeScript, all packages, Montserrat self
    hosted, folder structure, journey.ts with all twelve chapters.

    - Done when: npm run dev shows the Enter screen in Montserrat with
      no console errors; a grep of src and public finds no dash
      characters in visible strings or asset names.

2.  **M2 Journey skeleton.** Master timeline, Lenis, scroll track,
    chapter stops, progress rail, keyboard controls. Each chapter is a
    coloured placeholder with its number and title.

    - Done when: scrolling top to bottom passes all twelve chapters in
      order, rests at each stop, and the rail jumps to any chapter.

3.  **M3 Nested zoom.** The diving transition between every pair of
    chapters, using placeholder imagery (simple shapes or free space
    images for chapters 2 to 4).

    - Done when: the whole journey reads as one continuous dive with no
      visible cuts, at 60 fps on desktop.

4.  **M4 Audio and captions.** audioDirector, Enter unlock, autoplay,
    piano bed, ambience crossfades, cue sheet, captions, sound and
    caption toggles. Uses a temporary voice track until the Artlist
    narration exists.

    - Done when: Enter starts autoplay through all chapters with
      narration only at stops, piano ducking, and frame 6 silent; scroll
      input pauses autoplay.

5.  **M5 The ingoro and the hallway.** Load the Artlist GLB, light it,
    the doorway entry, the coded hallway with eight frames, the portal
    dive into the last frame.

    - Done when: the camera glides to the doorway, enters with no
      visible scene swap, passes all frames, holds quietly at frame 6,
      and dives into frame 8.

6.  **M6 Real assets.** Replace placeholders chapter by chapter with the
    owner's photos, footage, NASA imagery and the final Artlist
    narration and piano. Build 2.5D layer parallax for chapters 5, 6, 10
    and 11.

    - Done when: no placeholder remains, CREDITS.md lists every source,
      and colour in photos and video is untouched.

7.  **M7 Performance, mobile, accessibility.** Compression, preloading,
    mobile textures, reduced motion mode, keyboard and screen reader
    checks, WebGL fallback.

    - Done when: every budget in the performance section is met on a mid
      range Android phone and Lighthouse accessibility is 95 or higher.

8.  **M8 Launch.** GitHub repository, Vercel deploy, share image and
    page title, final review by the owner.

    - Done when: the live link works on desktop, Android and iPhone from
      first visit to closing card.

## Kickoff prompt for Claude Code

Open Claude Code in an empty folder named rwandaJourney, save this plan
there as PLAN.md, then paste the prompt below.

Read PLAN.md in this folder. It is the full build plan for a scroll
driven  
zoom journey website called Rwanda Journey.  
  
Follow it exactly, especially the Hard rules:  
1. No dash characters (hyphen, en dash, em dash, minus) in any visible
text,  
caption, title, alt text, asset file name or folder name. Package names
and  
code syntax are exempt.  
2. Montserrat only, self hosted.  
3. Never colour grade or colour correct supplied photos or video.  
4. No sound before the visitor clicks Enter.  
  
Work one milestone at a time, starting with M1. For each milestone:  
- Say in two or three lines what you are about to build.  
- Build it.  
- Run the app, take Playwright screenshots of each chapter stop, and
check  
the milestone's "Done when" criteria and the Hard rules.  
- Report what works, what you checked, and anything you could not do.  
- Stop and wait for my review before starting the next milestone.  
  
Use placeholders until I provide real assets, and mark every
placeholder  
clearly in journey.ts. Keep all story content (chapter titles, narration
text,  
cue times, asset paths) in src/config/journey.ts.  
  
If anything in PLAN.md is unclear or seems wrong, ask me before
guessing.  
Start with M1 now.

**Before M5 and M6**, give Claude Code the Artlist ingoro GLB, the
narration MP3, the piano MP3 and your photos and footage, placed in the
matching public folders with dash free names.
