import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Canvas } from '@react-three/fiber'
import WorldView from './world/WorldView'
import { initScroll, getTime, journeyStore, seek, segments, trackPixels } from './systems/scrollTimeline'
import { goToChapter, initChapterStops, initKeyboard, currentStopIndex } from './systems/chapterStops'
import { isReady, loadStore } from './systems/preload'
import { useJourney } from './systems/useJourney'
import { initSound, soundReport, soundStore, unlock } from './systems/audioDirector'
import { autoplayStore, initAutoplay, pause, play } from './systems/autoplay'
import { closeExhibit, inHall, initMuseum, museumStore, openExhibit, picker, stories } from './systems/museum'
import { asked, continueFlow, endStroll, initStroll, strollStore } from './systems/stroll'
import { exhibitTime } from './world/path'
import EnterScreen from './ui/EnterScreen'
import ChapterTitle from './ui/ChapterTitle'
import ProgressRail from './ui/ProgressRail'
import ChapterMenu from './ui/ChapterMenu'
import Captions from './ui/Captions'
import Controls from './ui/Controls'
import ClosingCard from './ui/ClosingCard'
import PlaceholderBadge from './ui/PlaceholderBadge'
import MuseumHint from './ui/MuseumHint'
import MuseumPanel from './ui/MuseumPanel'

const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(menuOpen)
  menuRef.current = menuOpen
  const { index, phase } = useJourney()
  const playing = useSyncExternalStore(autoplayStore.subscribe, autoplayStore.get)
  const ready = useSyncExternalStore(loadStore.subscribe, isReady)
  const onEnterScreen = index === 0 && phase !== 'leave' && !playing

  // Enter, Play and Replay are clicks or key presses, so sound may begin here.
  const enter = () => { unlock(); play() }
  const replay = () => { unlock(); goToChapter(0, play) }

  useEffect(() => {
    const stopScroll = initScroll()
    const stopSound = initSound()
    const stopMuseum = initMuseum()
    const stopStroll = initStroll({
      able: () => isReady() && inHall() && !menuRef.current && museumStore.get().open < 0,
      onFrame: (x, y) => picker.at(x, y) >= 0,
    })
    const stopAutoplay = initAutoplay()
    const stopStops = initChapterStops()
    const stopKeys = initKeyboard({
      onEscape: () => { if (!isReady()) return; if (museumStore.get().open >= 0) closeExhibit(); else setMenuOpen((o) => !o) },
      onEnterKey: () => { if (journeyStore.get().index === 0) enter() },
      isMenuOpen: () => !isReady() || menuRef.current || strollStore.get() || museumStore.get().open >= 0,
    })
    if (import.meta.env.DEV) {
      // Test hooks for the Playwright checks. Not included in production builds.
      Object.assign(window, {
        __journey: {
          ready: isReady, goToChapter, getTime, state: journeyStore.get, segments, currentStopIndex, seek, soundReport,
          sound: soundStore.get, playing: autoplayStore.get, play, pause,
          stroll: { free: strollStore.get, go: continueFlow, asked },
          museum: { times: exhibitTime, open: openExhibit, close: closeExhibit, state: museumStore.get, stories, pick: (x: number, y: number) => picker.at(x, y), view: () => picker.view() },
        },
      })
    }
    return () => { stopKeys(); stopStops(); stopAutoplay(); stopStroll(); stopMuseum(); stopSound(); stopScroll() }
  }, [])

  return (
    <>
      <div className="stage" aria-hidden="true">
        <Canvas
          flat
          dpr={[1, isMobile ? 1.5 : 2]}
          gl={{ antialias: false, alpha: false, preserveDrawingBuffer: import.meta.env.DEV, powerPreference: 'high-performance' }}
        >
          <WorldView />
        </Canvas>
      </div>

      <div className="scrollTrack" style={{ height: `calc(100vh + ${trackPixels}px)` }} />

      <ChapterTitle />
      <ClosingCard onReplay={replay} />
      <Captions />
      {ready && <Controls canPlay={!onEnterScreen} onPlay={() => { closeExhibit(false); endStroll(); enter() }} onPause={pause} onMenu={() => { closeExhibit(false); pause(); setMenuOpen(true) }} />}
      <PlaceholderBadge />
      <MuseumHint hidden={menuOpen} />
      <MuseumPanel />
      <ProgressRail hidden={onEnterScreen} />
      <EnterScreen visible={onEnterScreen} onEnter={enter} onSkip={() => setMenuOpen(true)} />
      <ChapterMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}
