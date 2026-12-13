import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { Chapter } from '../config/journey'
import { uiText } from '../config/journey'
import { arrival, departure, getTime } from '../systems/scrollTimeline'

interface Props {
  chapter: Chapter
  index: number
  /** How opaque the colour field is. Below 1 lets the star field show through. */
  fieldOpacity?: number
  /** Hide the big number where an HTML card already sits in the centre. */
  showMark?: boolean
}

/**
 * PLACEHOLDER. A flat colour field with a large faint chapter number.
 * Replaced by the real scene for each chapter in M3 and M6.
 */
export default function PlaceholderScene({ chapter, index, fieldOpacity = 1, showMark = true }: Props) {
  const group = useRef<THREE.Group>(null)
  const fieldMat = useRef<THREE.MeshBasicMaterial>(null)
  const markMat = useRef<THREE.MeshBasicMaterial>(null)
  const viewport = useThree((s) => s.viewport)

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 512
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])

  useEffect(() => {
    let cancelled = false
    document.fonts.ready.then(() => {
      if (cancelled) return
      const canvas = texture.image as HTMLCanvasElement
      const ctx = canvas.getContext('2d')!
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = 'rgba(244, 239, 230, 0.16)'
      ctx.font = '800 300px Montserrat'
      ctx.fillText(chapter.number, 512, 220)
      ctx.fillStyle = 'rgba(244, 239, 230, 0.45)'
      ctx.font = '600 26px Montserrat'
      ctx.letterSpacing = '6px'
      ctx.fillText(uiText.placeholderBadge.toUpperCase(), 512, 430)
      texture.needsUpdate = true
    })
    return () => { cancelled = true; texture.dispose() }
  }, [chapter.number, texture])

  useFrame(() => {
    const t = getTime()
    const a = arrival(index, t) // 0 to 1 as this chapter comes in
    const d = departure(index, t) // 0 to 1 as the next chapter covers this one
    const g = group.current
    if (!g) return
    // A simple dive hint: arriving scenes grow from small, departing scenes push past the camera.
    const s = (0.35 + 0.65 * a) * (1 + 1.5 * d * d)
    g.scale.set(s, s, 1)
    g.visible = a > 0.001 && d < 0.999
    if (fieldMat.current) fieldMat.current.opacity = a * fieldOpacity
    if (markMat.current) markMat.current.opacity = a * (1 - d)
  })

  const w = viewport.width * 1.05
  const h = viewport.height * 1.05
  const markW = Math.min(viewport.width * 0.7, 6)

  return (
    <group ref={group} renderOrder={index}>
      <mesh renderOrder={index * 2}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial ref={fieldMat} color={chapter.placeholderColour} transparent depthWrite={false} depthTest={false} />
      </mesh>
      <mesh visible={showMark} renderOrder={index * 2 + 1} position={[0, viewport.height * 0.08, 0]}>
        <planeGeometry args={[markW, markW / 2]} />
        <meshBasicMaterial ref={markMat} map={texture} transparent depthWrite={false} depthTest={false} />
      </mesh>
    </group>
  )
}
