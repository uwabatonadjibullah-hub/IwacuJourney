import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { chapters } from '../config/journey'
import { diveState } from '../systems/dive'
import { getTime, segments } from '../systems/scrollTimeline'
import { layerOrder } from './layers'

const ch = chapters[3]
const RADIUS = 0.33 // viewport heights, on a landscape screen
const RWANDA = { lat: -1.94, lon: 29.87 }
const deg = Math.PI / 180
const FINAL_Y = (-90 - RWANDA.lon) * deg
const TURN = 70 * deg // the globe turns this far, from Asia westward, until Rwanda faces us

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vPos = position;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragment = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform vec3 sunDir;
  uniform float opacity;
  uniform float cloudShift;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vPos;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(17.1, 31.7, 47.3))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 5; k++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }

  void main() {
    vec3 n = normalize(vNormalW);
    float light = dot(n, normalize(sunDir));
    float day = smoothstep(-0.12, 0.22, light);
    vec3 dayCol = texture2D(dayMap, vUv).rgb * (0.35 + 0.65 * max(light, 0.0));
    vec3 nightCol = texture2D(nightMap, vUv).rgb * 1.3;
    vec3 col = mix(nightCol, dayCol, day);
    // Stand in clouds, drawn in the shader until a public domain cloud map is added.
    vec3 q = normalize(vPos) * 3.2 + vec3(cloudShift, 0.0, 0.0);
    float cloud = smoothstep(0.52, 0.78, fbm(q + fbm(q * 1.7)));
    col = mix(col, vec3(1.0) * (0.15 + 0.85 * max(light, 0.0)), cloud * 0.75 * (0.25 + 0.75 * day));
    gl_FragColor = vec4(col, opacity);
    #include <colorspace_fragment>
  }
`

const atmoVertex = /* glsl */ `
  varying vec3 vNormalV;
  void main() {
    vNormalV = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const atmoFragment = /* glsl */ `
  uniform float opacity;
  varying vec3 vNormalV;
  void main() {
    float rim = pow(1.0 - abs(vNormalV.z), 3.0);
    gl_FragColor = vec4(vec3(0.35, 0.65, 1.0) * rim, rim * opacity);
  }
`

const easeInOut = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))

/** Chapter 4. Earth with day, night and cloud layers, turning until Rwanda faces us. */
export default function EarthScene({ index }: { index: number }) {
  const outer = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  // On a portrait phone the globe shrinks to fit inside the screen width.
  const aspect = useThree((s) => s.viewport.aspect)
  const radius = Math.min(RADIUS, aspect * 0.42)
  const [dayMap, nightMap] = useTexture([ch.assets.earthDay, ch.assets.earthNight])
  dayMap.colorSpace = nightMap.colorSpace = THREE.SRGBColorSpace
  dayMap.anisotropy = nightMap.anisotropy = 8

  const globe = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          dayMap: { value: dayMap },
          nightMap: { value: nightMap },
          sunDir: { value: new THREE.Vector3(-0.55, 0.35, 0.75) },
          opacity: { value: 1 },
          cloudShift: { value: 0 },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    [dayMap, nightMap],
  )
  const atmo = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { opacity: { value: 1 } },
        vertexShader: atmoVertex,
        fragmentShader: atmoFragment,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthTest: false,
        depthWrite: false,
      }),
    [],
  )

  useFrame(() => {
    const t = getTime()
    const st = diveState(t)
    const b = st.transforms[index]
    const o = st.opacity[index]
    const g = outer.current
    if (!g || !spin.current) return
    g.visible = o > 0.003 && b.s < 60
    if (!g.visible) return
    g.position.set(b.x, b.y, 0)
    // Grow in x and y with the dive, but never let the sphere's front reach the camera.
    g.scale.set(b.s, b.s, Math.min(b.s, 1))
    const from = segments[index - 1].holdEnd
    const to = segments[index].holdEnd - 2
    spin.current.rotation.y = FINAL_Y - TURN * (1 - easeInOut((t - from) / (to - from)))
    globe.uniforms.opacity.value = o
    globe.uniforms.cloudShift.value = t * 0.004
    atmo.uniforms.opacity.value = o
  })

  return (
    <group ref={outer} visible={false}>
      <group rotation={[RWANDA.lat * deg, 0, 0]}>
        <group ref={spin}>
          <mesh renderOrder={layerOrder(index, 1)} material={globe}>
            <sphereGeometry args={[radius, 96, 64]} />
          </mesh>
        </group>
      </group>
      <mesh renderOrder={layerOrder(index, 0)} material={atmo} scale={1.08}>
        <sphereGeometry args={[radius, 64, 32]} />
      </mesh>
    </group>
  )
}
