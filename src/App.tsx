import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import StarField from './scenes/StarField'
import EnterScreen from './ui/EnterScreen'

const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches

export default function App() {
  const [entered, setEntered] = useState(false)

  return (
    <>
      <div className="stage" aria-hidden="true">
        <Canvas
          dpr={[1, isMobile ? 1.5 : 2]}
          camera={{ position: [0, 0, 5], fov: 60, near: 0.1, far: 2000 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={['#07080C']} />
          <StarField count={isMobile ? 2500 : 6000} />
        </Canvas>
      </div>
      <EnterScreen visible={!entered} onEnter={() => setEntered(true)} onSkip={() => setEntered(true)} />
    </>
  )
}
