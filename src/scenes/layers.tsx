import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { diveState, sceneOrder, weighted } from '../systems/dive'
import { getTime } from '../systems/scrollTimeline'

/** Shared soft edged alpha masks, so a layer smaller than the screen melts into the one behind. */
const masks = new Map<string, THREE.Texture>()
export function softMask(ex: number, ey: number, round = false): THREE.Texture | null {
  if (ex <= 0 && ey <= 0) return null
  const key = `${ex}_${ey}_${round}`
  const hit = masks.get(key)
  if (hit) return hit
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const ramp = (u: number, e: number) => (e <= 0 ? 1 : Math.min(1, Math.min(u, 1 - u) / e))
  const sm = (x: number) => x * x * (3 - 2 * x)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size
      const v = (y + 0.5) / size
      const a = round
        ? sm(Math.min(1, Math.max(0, (0.5 - Math.hypot(u - 0.5, v - 0.5)) / ex)))
        : sm(ramp(u, ex)) * sm(ramp(v, ey))
      const i = (y * size + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(a * 255)
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  masks.set(key, tex)
  return tex
}

export interface LayerPlacement {
  /** Chapter index this layer belongs to. */
  chapter: number
  /** Centre, in viewport heights within the scene. */
  pos: [number, number]
  /** Width and height, in viewport heights. */
  size: [number, number]
  /** Parallax weight. Above 1 is nearer the camera, below 1 is further away. */
  weight?: number
  /** Order within the scene, drawn back to front. */
  layer?: number
  /** Opacity of the layer itself. */
  opacity?: number
  /** Slow sideways drift: amplitude x, amplitude y (viewport heights), period in seconds of timeline. */
  drift?: [number, number, number]
}

type Fadeable = THREE.Material & { opacity: number }

/** Moves a mesh with its scene through the dive, every frame. */
export function useDiveLayer(
  ref: React.RefObject<THREE.Object3D | null>,
  material: React.RefObject<Fadeable | null>,
  { chapter, pos, size, weight = 1, opacity = 1, drift }: LayerPlacement,
  zScale?: (s: number) => number,
) {
  useFrame(() => {
    const obj = ref.current
    if (!obj) return
    const t = getTime()
    const st = diveState(t)
    const b = weighted(st.transforms[chapter], weight)
    const o = st.opacity[chapter] * opacity
    const big = b.s * Math.max(size[0], size[1])
    obj.visible = o > 0.003 && big < 120
    if (!obj.visible) return
    let px = pos[0]
    let py = pos[1]
    if (drift) {
      const ph = (t / drift[2]) * Math.PI * 2
      px += Math.sin(ph) * drift[0]
      py += Math.cos(ph * 0.7) * drift[1]
    }
    obj.position.set(px * b.s + b.x, py * b.s + b.y, 0)
    obj.scale.set(size[0] * b.s, size[1] * b.s, zScale ? zScale(b.s) : 1)
    if (material.current) material.current.opacity = o
  })
}

export const layerOrder = (chapter: number, layer = 0) => sceneOrder[chapter] + layer

interface ImageLayerProps extends LayerPlacement {
  src: string
  additive?: boolean
  edge?: [number, number]
  /** A round soft mask in place of a rectangular one. */
  round?: boolean
}

/** A supplied image on a plane. Shown exactly as delivered: no tone mapping, no colour change. */
export function ImageLayer({ src, additive, edge = [0.18, 0.18], round, ...place }: ImageLayerProps) {
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const map = useTexture(src)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const mask = useMemo(() => softMask(edge[0], edge[1], round), [edge[0], edge[1], round])
  useDiveLayer(mesh, mat, place)
  return (
    <mesh ref={mesh} renderOrder={layerOrder(place.chapter, place.layer)} visible={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        ref={mat}
        map={map}
        alphaMap={mask}
        transparent
        toneMapped={false}
        depthTest={false}
        depthWrite={false}
        blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending}
      />
    </mesh>
  )
}

export type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void

interface PaintedLayerProps extends LayerPlacement {
  paint: Painter
  round?: boolean
  /** Canvas pixels per viewport height. Smooth gradients need few, detailed shapes more. */
  res?: number
  edge?: [number, number]
  additive?: boolean
}

const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches

/** PLACEHOLDER artwork drawn in code onto a canvas, standing in until the owner's photos arrive. */
export function PaintedLayer({ paint, res = 600, edge = [0.12, 0.12], additive, round, ...place }: PaintedLayerProps) {
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const texture = useMemo(() => {
    const scale = mobile ? 0.6 : 1
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(8, Math.min(2048, Math.round(place.size[0] * res * scale)))
    canvas.height = Math.max(8, Math.min(2048, Math.round(place.size[1] * res * scale)))
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }, [place.size[0], place.size[1], res])
  useEffect(() => {
    const canvas = texture.image as HTMLCanvasElement
    paint(canvas.getContext('2d')!, canvas.width, canvas.height)
    texture.needsUpdate = true
    return () => texture.dispose()
  }, [paint, texture])
  const mask = useMemo(() => softMask(edge[0], edge[1], round), [edge[0], edge[1], round])
  useDiveLayer(mesh, mat, place)
  return (
    <mesh ref={mesh} renderOrder={layerOrder(place.chapter, place.layer)} visible={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        ref={mat}
        map={texture}
        alphaMap={mask}
        transparent
        toneMapped={false}
        depthTest={false}
        depthWrite={false}
        blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending}
      />
    </mesh>
  )
}
