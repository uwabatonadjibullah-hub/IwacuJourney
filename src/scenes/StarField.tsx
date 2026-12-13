import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { diveState } from '../systems/dive'
import { getTime } from '../systems/scrollTimeline'

interface Props {
  count?: number
  radius?: number
}

/**
 * The star field behind chapters 1 to 4. It stretches outward as the dive deepens,
 * so the stars rush past, and fades as we drop through Earth's atmosphere.
 */
export default function StarField({ count = 6000, radius = 400 }: Props) {
  const ref = useRef<THREE.Points>(null)
  const mat = useRef<THREE.PointsMaterial>(null)

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colours = new Float32Array(count * 3)
    const warm = new THREE.Color('#F4EFE6')
    const cool = new THREE.Color('#9FC6FF')
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const r = radius * Math.cbrt(0.05 + 0.95 * Math.random())
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      positions[i * 3 + 2] = r * Math.cos(phi)
      c.copy(warm).lerp(cool, Math.random())
      colours.set([c.r, c.g, c.b], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3))
    return g
  }, [count, radius])

  useFrame((_, delta) => {
    const p = ref.current
    if (!p || !mat.current) return
    const depth = diveState(getTime()).depth
    const s = Math.pow(1.6, depth)
    p.scale.set(s, s, 1)
    p.rotation.z += delta * 0.004
    const fade = 1 - Math.min(1, Math.max(0, (depth - 3.2) / 0.5))
    mat.current.opacity = 0.9 * fade
    p.visible = fade > 0.003
  })

  return (
    <points ref={ref} geometry={geometry} renderOrder={-1}>
      <pointsMaterial ref={mat} size={1.4} sizeAttenuation vertexColors transparent opacity={0.9} depthWrite={false} depthTest={false} />
    </points>
  )
}
