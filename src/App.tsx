import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { journeySettings } from './config/journey'
import SceneManager from './scenes/SceneManager'
import { initScroll, getTime, journeyStore, segments } from './systems/scrollTimeline'
import { goToChapter, initChapterStops, initKeyboard, currentStopIndex } from './systems/chapterStops'
import { useJourney } from './systems/useJourney'
import EnterScreen from './ui/EnterScreen'
import ChapterTitle from './ui/ChapterTitle'
import ProgressRail from './ui/ProgressRail'
import ChapterMenu from './ui/ChapterMenu'
import ClosingCard from './ui/ClosingCard'

const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches

export default function App() {
  const track = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(menuOpen)
  menuRef.current = menuOpen
  const { index, phase } = useJourney()
  const onEnterScreen = index === 0 && phase !== 'leave'

  // Enter will also unlock audio and start autoplay (M4). For now it travels to chapter 2.
  const enter = () => goToChapter(1)

  useEffect(() => {
    if (!track.current) return
    const stopScroll = initScroll(track.current)
    const stopStops = initChapterStops()
    const stopKeys = initKeyboard({
      onEscape: () => setMenuOpen((o) => !o),
      onEnterKey: () => { if (journeyStore.get().index === 0) enter() },
      isMenuOpen: () => menuRef.current,
    })
    if (import.meta.env.DEV) {
      // Test hooks for the Playwright checks. Not included in production builds.
      Object.assign(window, { __journey: { goToChapter, getTime, state: journeyStore.get, segments, currentStopIndex } })
    }
    return () => { stopKeys(); stopStops(); stopScroll() }
  }, [])

  return (
    <>
      <div className="stage" aria-hidden="true">
        <Canvas
          dpr={[1, isMobile ? 1.5 : 2]}
          camera={{ position: [0, 0, 5], fov: 60, near: 0.1, far: 2000 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={['#07080C']} />
          <SceneManager mobile={isMobile} />
        </Canvas>
      </div>

      <div ref={track} className="scrollTrack" style={{ height: `${journeySettings.scrollTrackVh}vh` }} />

      <ChapterTitle />
      <ClosingCard />
      <ProgressRail hidden={onEnterScreen} />
      <EnterScreen visible={onEnterScreen} onEnter={enter} onSkip={() => setMenuOpen(true)} />
      <ChapterMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  )
}
