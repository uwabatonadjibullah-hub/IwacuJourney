import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface Props {
  count?: number
  radius?: number
}

/** A slow drifting field of stars. Used behind the Enter screen and in chapter 2. */
export default function StarField({ count = 6000, radius = 400 }: Props) {
  const ref = useRef<THREE.Points>(null)

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colours = new Float32Array(count * 3)
    const warm = new THREE.Color('#F4EFE6')
    const cool = new THREE.Color('#9FC6FF')
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      // Uniform points inside a sphere, kept away from the camera.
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
    if (!ref.current) return
    ref.current.rotation.y += delta * 0.006
    ref.current.rotation.x += delta * 0.002
  })

  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial size={1.4} sizeAttenuation vertexColors transparent opacity={0.9} depthWrite={false} />
    </points>
  )
}
