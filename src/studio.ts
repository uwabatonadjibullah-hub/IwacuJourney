/** A bench for looking at one model at a time. Development only: open /studio.html?show=intore. It is not part of the built site. */
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { air } from './world/air'
import { Dancers, type Kind } from './world/dancers'
import { loadParts } from './world/props'

const q = new URLSearchParams(location.search)
const show = q.get('show') ?? 'troupe'
const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
gl.shadowMap.enabled = true
gl.toneMapping = THREE.ACESFilmicToneMapping
document.body.append(gl.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color('#9db4c6')
const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 5000)
const orbit = new OrbitControls(cam, gl.domElement)
const sun = new THREE.DirectionalLight('#fff1dc', 3.2)
sun.castShadow = true
sun.shadow.mapSize.setScalar(2048)
sun.shadow.bias = -0.0004
scene.add(sun, sun.target, new THREE.HemisphereLight('#cfe0f5', '#6b5a40', 1.5))
let step: (t: number) => void = () => {}
const frame = (dist: number, height: number, look: number, range: number, angle = 0.5) => {
  cam.position.set(Math.sin(angle) * dist, height, Math.cos(angle) * dist)
  orbit.target.set(0, look, 0)
  sun.position.set(range * 1.2, range * 2, range * 1.6)
  Object.assign(sun.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: 0.1, far: range * 6 })
  sun.shadow.camera.updateProjectionMatrix()
  const g = new THREE.Mesh(new THREE.CircleGeometry(range * 6, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a5714a', roughness: 1 }))
  g.receiveShadow = true
  scene.add(g)
}
const angle = Number(q.get('angle') ?? 0.4)
const zoom = Number(q.get('zoom') ?? 1)
const up = Number(q.get('look') ?? NaN)
async function build() {
  const parts = await loadParts()
  const people: Record<string, Kind[]> = { intore: ['intore'], woman: ['woman'], man: ['man'], drummer: ['drummer'], troupe: ['woman', 'intore', 'man', 'woman', 'drummer', 'intore'] }
  if (people[show]) {
    const list = people[show]
    const d = new Dancers(list.map((kind, i) => ({ kind, x: (i - (list.length - 1) / 2) * 1.75, z: 0, face: 0 })), parts)
    scene.add(d.group)
    frame((list.length > 1 ? 8.5 : 3.6) / zoom, Number.isNaN(up) ? 1.35 : up + 0.05, Number.isNaN(up) ? 0.95 : up, 6, angle)
    step = (t) => d.update(t)
  } else await (await import('./studioPlaces')).place(show, parts, scene, (d, h, l, r) => frame(d / zoom, Number.isNaN(up) ? h : up, Number.isNaN(up) ? l : up, r, angle), (f) => (step = f))
}
const fit = () => { gl.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
addEventListener('resize', fit)
fit()
const draw = (t: number) => { air.uTime.value = t; step(t); orbit.update(); gl.render(scene, cam) }
void build().then(() => {
  Object.assign(window, { __draw: draw })
  if (!q.has('hold')) gl.setAnimationLoop((ms) => draw(ms / 1000))
})
