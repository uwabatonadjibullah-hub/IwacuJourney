import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Canvas } from '@react-three/fiber'
import WorldView from './world/WorldView'
import { initScroll, getTime, journeyStore, seek, segments, trackPixels } from './systems/scrollTimeline'
import { goToChapter, initChapterStops, initKeyboard, currentStopIndex } from './systems/chapterStops'
import { useJourney } from './systems/useJourney'
import { initSound, soundReport, soundStore, unlock } from './systems/audioDirector'
import { autoplayStore, initAutoplay, pause, play } from './systems/autoplay'
import EnterScreen from './ui/EnterScreen'
import ChapterTitle from './ui/ChapterTitle'
import ProgressRail from './ui/ProgressRail'
import ChapterMenu from './ui/ChapterMenu'
import Captions from './ui/Captions'
import Controls from './ui/Controls'
import ClosingCard from './ui/ClosingCard'
import PlaceholderBadge from './ui/PlaceholderBadge'

const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(menuOpen)
  menuRef.current = menuOpen
  const { index, phase } = useJourney()
  const playing = useSyncExternalStore(autoplayStore.subscribe, autoplayStore.get)
  const onEnterScreen = index === 0 && phase !== 'leave' && !playing

  // Enter, Play and Replay are clicks or key presses, so sound may begin here.
  const enter = () => { unlock(); play() }
  const replay = () => { unlock(); goToChapter(0, play) }

  useEffect(() => {
    const stopScroll = initScroll()
    const stopSound = initSound()
    const stopAutoplay = initAutoplay()
    const stopStops = initChapterStops()
    const stopKeys = initKeyboard({
      onEscape: () => setMenuOpen((o) => !o),
      onEnterKey: () => { if (journeyStore.get().index === 0) enter() },
      isMenuOpen: () => menuRef.current,
    })
    if (import.meta.env.DEV) {
      // Test hooks for the Playwright checks. Not included in production builds.
      Object.assign(window, {
        __journey: {
          goToChapter, getTime, state: journeyStore.get, segments, currentStopIndex, seek, soundReport,
          sound: soundStore.get, playing: autoplayStore.get, play, pause,
        },
      })
    }
    return () => { stopKeys(); stopStops(); stopAutoplay(); stopSound(); stopScroll() }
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
      <Controls canPlay={!onEnterScreen} onPlay={enter} onPause={pause} onMenu={() => { pause(); setMenuOpen(true) }} />
      <PlaceholderBadge />
      <ProgressRail hidden={onEnterScreen} />
      <EnterScreen visible={onEnterScreen} onEnter={enter} onSkip={() => setMenuOpen(true)} />
      <ChapterMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}
