/**
 * Kigali's landmarks, after the owner's photos and video: the Convention Centre and its hotel, Amahoro Stadium,
 * BK Arena, and the towers of the city centre. All in metres, all solid, with their evening lights on.
 */
import * as THREE from 'three'
import { inAir } from './air'
import { canvas, treeKinds, vertexPaint } from './props'
import { clamp, instanced, lerp, mat, merge, paint, rng, smooth } from './util'

const std = (o: THREE.MeshStandardMaterialParameters) => inAir(new THREE.MeshStandardMaterial(o))
const bare = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n }
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, ry = 0) => bare(paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c))
export const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })
/** A surface from two directions, with its texture coordinates. */
function skin(nu: number, nv: number, at: (u: number, v: number) => [number, number, number]) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...at(i / nu, j / nv)); uv.push(i / nu, j / nv) }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
/** Rounded oval, as a stadium stands on the ground. e above 2 squares it off. */
const oval = (a: number, rx: number, rz: number, e: number): [number, number] => { const [s, c] = [Math.sin(a), Math.cos(a)]; return [rx * Math.sign(s) * Math.abs(s) ** (2 / e), rz * Math.sign(c) * Math.abs(c) ** (2 / e)] }
export const lampPosts = (at: Array<[number, number]>, h = 7, y: (x: number, z: number) => number = () => 0) => {
  const g = new THREE.Group()
  g.add(instanced(paint(new THREE.CylinderGeometry(0.09, 0.14, h, 5).translate(0, h / 2, 0), '#6a665e'), vertexPaint(), at.map(([x, z]) => mat(x, y(x, z), z))))
  g.add(instanced(new THREE.SphereGeometry(0.42, 8, 6), glow(5.5, 3.6, 1.6), at.map(([x, z]) => mat(x, y(x, z) + h, z))))
  return g
}
/** Name in lights. */
function sign(text: string, colour: THREE.Color, bend: (u: number, v: number) => [number, number, number]) {
  const t = canvas(1024, 128, (g) => { g.clearRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.font = '800 104px Montserrat, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 68, 1000) })
  return new THREE.Mesh(skin(24, 1, bend), new THREE.MeshBasicMaterial({ map: t, color: colour, transparent: true, depthWrite: false, side: THREE.DoubleSide }))
}

// Kigali Convention Centre ---------------------------------------------------------------------------
export function convention() {
  const g = new THREE.Group()
  const lift = 10
  const H = 44
  const R = 33
  const TURNS = 10
  // The dome is one ribbon that climbs in ten turns, each turn leaning out over the one below.
  const shape = (y: number) => { const u = clamp(y / H); return R * (u < 0.24 ? lerp(0.87, 1, Math.sin((u / 0.24) * Math.PI * 0.5)) : Math.sqrt(Math.max(0, 1 - ((u - 0.24) / 0.79) ** 2.25))) }
  const pitch = H / TURNS
  const ribbon = skin((TURNS + 2) * 72, 6, (u, v) => {
    const turn = u * (TURNS + 0.6) - 1
    const y = clamp(turn * pitch * 0.97 + v * pitch * 1.02, 0, H * 0.985)
    const a = -turn * Math.PI * 2
    const r = shape(y) * (1.045 - 0.05 * v) + 0.45 * Math.sin(v * Math.PI)
    return [Math.sin(a) * r, y + lift, Math.cos(a) * r]
  })
  const led = inAir(new THREE.MeshStandardMaterial({ color: '#70757b', roughness: 0.34, metalness: 0.25, side: THREE.DoubleSide }), {
    key: 'dome',
    extra: (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vQ = uv;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec2 vQ;').replace('#include <emissivemap_fragment>', /* glsl */ `
        float y = (vO.y - ${lift.toFixed(1)}) / ${H.toFixed(1)}; float a = atan(vO.x, vO.z);
        // Panel joints, and the bright tube along the lower edge of every turn.
        float rib = fract(a * 48.0 / 6.28318); float px = fwidth(a * 48.0 / 6.28318); float joint = 1.0 - smoothstep(0.035, 0.035 + px, min(rib, 1.0 - rib)); joint *= 1.0 - smoothstep(0.2, 0.7, px);
        float tube = smoothstep(0.17, 0.05, vQ.y); float wash = 0.32 + 0.75 * exp(-vQ.y * 2.4) + 0.25 * smoothstep(0.8, 1.0, vQ.y);
        float edge = y + 0.02 * sin(a * 2.0 + uTime * 0.2);
        vec3 blue = vec3(0.07, 0.20, 1.0), yellow = vec3(1.0, 0.44, 0.03), green = vec3(0.02, 0.70, 0.07);
        vec3 flag = mix(green, mix(yellow, blue, smoothstep(0.50, 0.53, edge)), smoothstep(0.27, 0.30, edge));
        float run = 0.85 + 0.15 * sin(uTime * 0.9 - y * 8.0 + a * 2.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16), joint * 0.8);
        totalEmissiveRadiance += flag * wash * run * (1.0 - 0.7 * joint) * 0.95 + mix(flag, vec3(1.0), 0.2) * tube * 1.9;`)
    },
  })
  const dome = new THREE.Mesh(ribbon, led)
  // Dark structure and warm rooms seen between the turns.
  const core = new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: 30 }, (_, i) => new THREE.Vector2(Math.max(0.05, shape((i / 29) * H) * 0.955), (i / 29) * H + lift)), 72), std({ color: '#1b1c20', roughness: 0.5, emissive: '#ffb060', emissiveIntensity: 0.06 }))
  const solid: THREE.BufferGeometry[] = []
  const add = (...a: Parameters<typeof box>) => solid.push(box(...a))
  // Mast, and the small crown it rises from.
  solid.push(bare(paint(new THREE.CylinderGeometry(0.16, 0.5, 15, 8).translate(0, lift + H + 6.5, 0), '#dfe3e6')), bare(paint(new THREE.CylinderGeometry(2.4, 4.6, 2.6, 20).translate(0, lift + H - 0.6, 0), '#b9bdc2')))
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; solid.push(bare(paint(new THREE.CylinderGeometry(0.1, 0.16, 6, 5).rotateX(0.32).translate(0, lift + H + 3, 1.6).rotateY(a), '#dfe3e6'))) }
  // The halls lie under one broad flat roof, turned to the road, with a colonnade on two sides.
  const T = 0.42
  const rot = (x: number, z: number): [number, number] => [x * Math.cos(T) + z * Math.sin(T), -x * Math.sin(T) + z * Math.cos(T)]
  const slab = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => { const [px, pz] = rot(x, z); add(w, h, d, px, y, pz, c, T) }
  slab(126, 1.5, 112, 12, 9.4, 2, '#b3a893')
  slab(118, 8.6, 100, 12, 4.4, -1, '#4b4640')
  slab(70, 7, 44, 100, 3.5, -26, '#5a544c'); slab(74, 1.2, 48, 100, 7.4, -26, '#a89d8a')
  for (let i = 0; i < 30; i++) slab(1.1, 8.8, 1.1, -47 + i * 4.05, 4.4, 55, '#d8c9ac')
  for (let i = 0; i < 26; i++) slab(1.1, 8.8, 1.1, -48, 4.4, -50 + i * 4.05, '#d8c9ac')
  // Low walls and rooflights on the terrace around the dome.
  for (const [x, z, w, d] of [[-38, 30, 14, 5], [60, 40, 6, 22], [52, -40, 26, 5]] as const) slab(w, 1.4, d, x, 10.6, z, '#8f8674')
  // The canopy between the halls and the hotel.
  add(46, 1.1, 24, -62, 11.6, -30, '#5d7383', 0.3)
  for (const [x, z] of [[-80, -24], [-66, -20], [-52, -22], [-78, -40], [-60, -40]]) add(0.9, 11, 0.9, x, 5.5, z, '#d8c9ac')

  // The hotel: six floors round a court, wrapped in slim timber fins, windows warm behind them.
  const HX = -128
  const HZ = -20
  const outline = (a: number, k: number): [number, number] => { const r = 58 * (1 + 0.13 * Math.cos(5 * (a + 0.35)) * 0.8); const [x, z] = [Math.sin(a) * r * 1.12 * k, Math.cos(a) * r * 0.82 * k]; return [HX + x * 0.94 + z * 0.34, HZ + z * 0.94 - x * 0.34] }
  const hotelH = 25
  const facade = (k: number, flip: boolean) => skin(160, 1, (u, v) => { const [x, z] = outline((flip ? -u : u) * 6.28319, k); return [x, 1 + v * (hotelH - 1), z] })
  const rooms = inAir(new THREE.MeshStandardMaterial({ color: '#7d5f45', roughness: 0.7, side: THREE.DoubleSide }), {
    key: 'hotel',
    extra: (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = uv;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <emissivemap_fragment>', /* glsl */ `
        vec2 q = vec2(vQ.x * 104.0, vQ.y * 6.0); vec2 id = floor(q), f = fract(q); float w = fwidth(q.x * 5.0);
        float fin = smoothstep(0.25, 0.4, abs(fract(q.x * 5.0) - 0.5) * 2.0); fin = mix(fin, 0.62, smoothstep(0.3, 1.2, w));
        float floorLine = smoothstep(0.88, 0.92, f.y) + smoothstep(0.05, 0.02, f.y); float shut = step(0.55, fract(sin(dot(id, vec2(12.98, 78.2))) * 43758.5)); float on = step(0.3, fract(sin(dot(id, vec2(39.3, 11.1))) * 9758.5));
        float open = (1.0 - floorLine) * mix(1.0, 0.12, shut) * (0.35 + 0.65 * fin) * smoothstep(0.0, 0.06, f.x) * smoothstep(1.0, 0.94, f.x);
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.55 + 0.6 * fin), vec3(0.62, 0.55, 0.45), clamp(floorLine, 0.0, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05), open * 0.6); totalEmissiveRadiance += vec3(1.0, 0.60, 0.22) * open * (0.22 + 1.05 * on);`)
    },
  })
  const hotel = new THREE.Mesh(facade(1, false), rooms)
  const court = new THREE.Mesh(facade(0.62, true), rooms)
  const roof = new THREE.Mesh(skin(160, 1, (u, v) => { const [x, z] = outline(u * 6.28319, lerp(1.025, 0.6, v)); return [x, hotelH + 0.9, z] }), std({ color: '#4a4f55', roughness: 0.7, side: THREE.DoubleSide }))
  const brim = new THREE.Mesh(skin(160, 1, (u, v) => { const [x, z] = outline(u * 6.28319, 1.03); return [x, hotelH - 0.4 + v * 1.4, z] }), std({ color: '#33363b', roughness: 0.6, side: THREE.DoubleSide }))
  for (let i = 0; i < 26; i++) { const a = i * 0.2417; const [x, z] = outline(a, 0.8); add(5, 1.5, 3.4, x, hotelH + 1.6, z, i % 3 ? '#6d737a' : '#83898f', a) }
  const mass = new THREE.Mesh(merge(solid), vertexPaint({ rough: 0.75 }))
  // Light under the colonnade and along the roof edge.
  const warm: THREE.BufferGeometry[] = []
  const strip = (w: number, h: number, d: number, x: number, y: number, z: number) => { const [px, pz] = rot(x, z); warm.push(bare(new THREE.BoxGeometry(w, h, d).rotateY(T).translate(px, y, pz))) }
  strip(112, 5.4, 0.4, 12, 4.2, 49.4); strip(0.4, 5.4, 96, -47.2, 4.2, -1)
  const inside = new THREE.Mesh(merge(warm), glow(1.6, 0.95, 0.4))
  const line: THREE.BufferGeometry[] = []
  for (const [w, d, x, z] of [[126, 0.35, 12, 58.1], [126, 0.35, 12, -54.1], [0.35, 112, -51.1, 2], [0.35, 112, 75.1, 2]] as const) { const [px, pz] = rot(x, z); line.push(bare(new THREE.BoxGeometry(w, 0.35, d).rotateY(T).translate(px, 10.3, pz))) }
  g.add(dome, core, mass, hotel, court, roof, brim, inside, new THREE.Mesh(merge(line), glow(4.4, 2.5, 0.9)))
  for (const m of [dome, mass, hotel, roof]) m.castShadow = true
  for (const m of [mass, roof, hotel]) m.receiveShadow = true

  // Gardens: round lawns between winding pale paths, with small lights along them.
  const garden = canvas(1024, 1024, (c) => {
    c.fillStyle = '#34501f'; c.fillRect(0, 0, 1024, 1024)
    const S = 1024 / 460
    const p = (x: number, z: number): [number, number] => [(x + 250) * S, (z + 230) * S]
    const r = rng(4)
    c.fillStyle = '#968a76'; c.save(); c.translate(...p(12, 0)); c.rotate(-0.42); c.fillRect(-82 * S, -74 * S, 180 * S, 150 * S); c.restore(); c.beginPath(); c.ellipse(...p(-128, -20), 88 * S, 74 * S, 0, 0, 7); c.fill()
    const lawn = (x: number, z: number, a: number, b: number, t: number) => { c.save(); c.translate(...p(x, z)); c.rotate(t); c.beginPath(); c.ellipse(0, 0, a * S, b * S, 0, 0, 7); c.strokeStyle = '#b5a489'; c.lineWidth = 7 * S; c.stroke(); c.fillStyle = ['#38571f', '#3f6024', '#33511d'][Math.floor(r() * 3)]; c.fill(); c.restore() }
    for (const [x, z, a, b, t] of [[-150, 105, 38, 22, 0.3], [-88, 82, 26, 15, -0.3], [-70, 128, 44, 22, 0.15], [-10, 138, 40, 24, -0.2], [-168, 160, 36, 20, 0.1], [-100, 175, 44, 18, 0], [-20, 188, 50, 18, 0.05], [58, 132, 34, 20, 0.5], [60, 180, 40, 18, 0], [122, 120, 30, 24, 0.3], [130, 170, 34, 22, -0.2], [-205, 70, 18, 34, 0.2], [-205, 130, 16, 24, 0], [150, 40, 26, 44, 0.2], [150, -60, 24, 44, 0], [-128, -20, 30, 18, 0.35], [-60, -110, 40, 18, 0.1], [40, -120, 50, 20, 0]] as const) lawn(x, z, a, b, t)
    c.strokeStyle = '#4a4a4c'; c.lineWidth = 8 * S; c.beginPath(); c.moveTo(...p(-250, 50)); c.bezierCurveTo(...p(-170, 74), ...p(-110, 58), ...p(-62, 44)); c.bezierCurveTo(...p(-40, 66), ...p(-20, 96), ...p(30, 100)); c.bezierCurveTo(...p(80, 100), ...p(110, 90), ...p(210, 96)); c.stroke()
  })
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(460, 460).rotateX(-Math.PI / 2).translate(-20, 0.5, 0), std({ map: garden, roughness: 1 }))
  const base = new THREE.Mesh(new THREE.BoxGeometry(460, 14, 460).translate(-20, -6.6, 0), std({ color: '#7f7a5e', roughness: 1 }))
  plaza.receiveShadow = true
  const lights: Array<[number, number]> = []
  const r = rng(6)
  for (const [x, z, a, b, t] of [[-150, 105, 41, 25, 0.3], [-88, 82, 29, 18, -0.3], [-70, 128, 47, 25, 0.15], [-10, 138, 43, 27, -0.2], [58, 132, 37, 23, 0.5], [-100, 175, 47, 21, 0], [-20, 188, 53, 21, 0.05], [122, 120, 33, 27, 0.3]] as const) for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.283 + r() * 0.2; const [u, v] = [Math.cos(q) * a, Math.sin(q) * b]; lights.push([x + u * Math.cos(t) - v * Math.sin(t), z + u * Math.sin(t) + v * Math.cos(t)]) }
  g.add(plaza, base, instanced(new THREE.SphereGeometry(0.5, 6, 5), glow(5, 3, 1.1), lights.map(([x, z]) => mat(x, 1.3, z))))
  const trees: THREE.Matrix4[] = []
  for (let i = 0; i < 90; i++) { const a = r() * 6.283; const d = 150 + 60 * r(); const x = Math.cos(a) * d - 20; const z = Math.sin(a) * d; if (z < -30 || Math.abs(x + 20) > 175) trees.push(mat(clamp(x, -245, 205), 0.4, clamp(z, -222, 222), r() * 6, 1.1 + r() * 0.8)) }
  const grove = instanced(treeKinds.figFar(), vertexPaint({ side: THREE.DoubleSide }), trees)
  grove.castShadow = true
  g.add(grove)
  return g
}

// Amahoro Stadium -----------------------------------------------------------------------------------
export function stadium() {
  const g = new THREE.Group()
  const [RX, RZ, E] = [140, 112, 2.45]
  const wallTop = 31
  // Seats: a mosaic that runs from green at the pitch through yellow to blue under the roof.
  const seats = canvas(2048, 256, (c) => {
    const r = rng(15)
    for (let y = 0; y < 64; y++) for (let x = 0; x < 1024; x++) {
      const v = 1 - y / 64 + (r() - 0.5) * 0.3
      const aisle = x % 32 < 1
      c.fillStyle = aisle ? '#8d9288' : v < 0.3 ? ['#1c8a3e', '#23a04a', '#177a35'][x % 3] : v < 0.68 ? ['#f0c419', '#e6b80e', '#f6d23c'][x % 3] : ['#1f6fc0', '#2a82d6', '#1b5fa8'][x % 3]
      c.fillRect(x * 2, y * 4, 2, 3)
    }
    // Lit ways out.
    for (let x = 0; x < 32; x++) { c.fillStyle = '#fff1dc'; c.fillRect(x * 64 + 28, 120, 9, 13); c.fillStyle = '#d2402a'; c.fillRect(x * 64 + 28, 116, 9, 4) }
  })
  const tier = (r0: number, y0: number, r1: number, y1: number, v0: number, v1: number) => {
    const q = skin(160, 1, (u, v) => { const [x, z] = oval(u * 6.28319, RX * lerp(r0, r1, v), RZ * lerp(r0, r1, v), lerp(2.25, E, v)); return [x, lerp(y0, y1, v), z] })
    const uv = q.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, lerp(v0, v1, uv.getY(i)))
    return q
  }
  const bowl = std({ map: seats, roughness: 0.7, side: THREE.DoubleSide, emissiveMap: seats, emissive: '#ffffff', emissiveIntensity: 0.32 })
  seats.wrapS = THREE.RepeatWrapping
  const grey = std({ color: '#8d9194', roughness: 0.8, side: THREE.DoubleSide })
  const low = new THREE.Mesh(tier(0.6, 4, 0.77, 15, 0, 0.5), bowl)
  const top = new THREE.Mesh(tier(0.775, 19, 0.955, 34, 0.42, 1), bowl)
  const riser = new THREE.Mesh(merge([bare(tier(0.77, 15, 0.775, 19, 0, 1)), bare(tier(0.6, 1.4, 0.6, 4, 0, 1))]), grey)
  const ribbon = new THREE.Mesh(tier(0.768, 17, 0.768, 18, 0, 1), glow(0.5, 1.5, 2.6))
  // Athletics track and pitch.
  const field = canvas(2048, 1400, (c) => {
    c.fillStyle = '#7d8a70'; c.fillRect(0, 0, 2048, 1400)
    const S = 2048 / 196
    c.translate(1024, 700)
    const oblong = (rx: number, rz: number) => { c.beginPath(); c.moveTo(-(rx - rz) * S, -rz * S); c.lineTo((rx - rz) * S, -rz * S); c.arc((rx - rz) * S, 0, rz * S, -Math.PI / 2, Math.PI / 2); c.lineTo(-(rx - rz) * S, rz * S); c.arc(-(rx - rz) * S, 0, rz * S, Math.PI / 2, Math.PI * 1.5); c.closePath() }
    oblong(92, 52); c.fillStyle = '#a8402f'; c.fill()
    c.strokeStyle = '#f0ddd4'; c.lineWidth = 1.6
    for (let i = 0; i <= 8; i++) { oblong(90 - i * 1.25, 50 - i * 1.25); c.stroke() }
    oblong(79.5, 39.5); c.fillStyle = '#3f9a35'; c.fill()
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#47a83a' : '#368a2e'; c.fillRect((-52.5 + i * 7.5) * S, -34 * S, 7.5 * S, 68 * S) }
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.strokeRect(-52.5 * S, -34 * S, 105 * S, 68 * S); c.beginPath(); c.moveTo(0, -34 * S); c.lineTo(0, 34 * S); c.stroke(); c.beginPath(); c.arc(0, 0, 9.15 * S, 0, 7); c.stroke()
    for (const s of [-1, 1]) { c.strokeRect(s > 0 ? 36 * S : -52.5 * S, -20.15 * S, 16.5 * S, 40.3 * S); c.strokeRect(s > 0 ? 47 * S : -52.5 * S, -9.15 * S, 5.5 * S, 18.3 * S) }
  })
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(196, 134).rotateX(-Math.PI / 2).translate(0, 1.5, 0), std({ map: field, roughness: 1, emissiveMap: field, emissive: '#ffffff', emissiveIntensity: 0.42 }))
  // The roof: a broad dark ring, its outer and inner edges scalloped by the membrane bays.
  const BAYS = 84
  const roof = new THREE.Mesh(skin(BAYS * 6, 14, (u, v) => {
    const a = u * 6.28319
    const sc = Math.abs(Math.sin(u * BAYS * Math.PI)) ** 0.7
    const r = lerp(1.055, 0.6, v) + (v < 0.01 ? 0.006 * sc : 0) - (v > 0.99 ? 0.014 * sc - 0.006 : 0)
    const y = wallTop + 0.5 + 8.2 * Math.sin(Math.min(1, v * 1.9) * Math.PI * 0.5) - 5.2 * smooth(0.45, 1, v) + 0.75 * sc * Math.sin(Math.min(1, v * 1.2) * Math.PI * 0.85 + 0.35)
    const [x, z] = oval(a, RX * r, RZ * r, lerp(E, 2.2, v))
    return [x, y, z]
  }), std({ color: '#25272b', roughness: 0.62, side: THREE.DoubleSide }))
  const rim = new THREE.Mesh(skin(200, 1, (u, v) => { const [x, z] = oval(u * 6.28319, RX * (0.612 + 0.004 * v), RZ * (0.612 + 0.004 * v), 2.2); return [x, wallTop + 2.4 + v * 0.7, z] }), glow(3.4, 3.7, 4.2))
  // The skin: pierced metal in a woven triangle pattern, washed with the colours of the flag at night.
  const mesh = inAir(new THREE.MeshStandardMaterial({ color: '#4f4a43', roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }), {
    key: 'stadium',
    extra: (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = uv;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <emissivemap_fragment>', /* glsl */ `
        vec2 q = vec2(vQ.x * 220.0, vQ.y * 9.0); vec2 f = fract(vec2(q.x + mod(floor(q.y), 2.0) * 0.5, q.y)); float px = max(fwidth(q.x), fwidth(q.y));
        float tri = abs(f.x - 0.5) * 2.0 - (1.0 - f.y); float hole = smoothstep(0.02, -0.06, tri + 0.22); vec2 h = fract(q * 5.0) - 0.5; hole *= mix(smoothstep(0.42, 0.34, length(h)), 0.55, smoothstep(0.08, 0.3, px)); hole = mix(hole, 0.27, smoothstep(0.4, 1.2, px));
        float c = vQ.x * 11.0 + 0.25 * sin(uTime * 0.15); float k = mod(floor(c), 3.0); float n = mod(k + 1.0, 3.0); float m = smoothstep(0.62, 1.0, fract(c));
        vec3 col0 = k < 0.5 ? vec3(0.01, 0.26, 1.0) : k < 1.5 ? vec3(0.01, 0.62, 0.10) : vec3(1.0, 0.42, 0.06); vec3 col1 = n < 0.5 ? vec3(0.01, 0.26, 1.0) : n < 1.5 ? vec3(0.01, 0.62, 0.10) : vec3(1.0, 0.42, 0.06); vec3 wash = mix(col0, col1, m);
        float bay = fract(vQ.x * 84.0); float column = 1.0 - smoothstep(0.05, 0.11, min(bay, 1.0 - bay)); float under = smoothstep(0.34, 0.20, vQ.y) * (1.0 - column); float front = max(smoothstep(0.055, 0.045, abs(vQ.x - 0.5)), smoothstep(0.075, 0.06, abs(vQ.x - 0.274)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05), hole * 0.75); diffuseColor.rgb *= 1.0 - 0.35 * column;
        totalEmissiveRadiance += wash * (0.30 + 0.75 * exp(-pow((vQ.y - 0.45) * 2.0, 2.0))) * (0.55 + 0.9 * hole) * mix(1.0, 0.3, front);
        totalEmissiveRadiance += vec3(1.0, 0.68, 0.36) * under * (0.25 + 0.75 * step(0.18, fract(vQ.y * 24.0))) * 0.55 * (1.0 - front);`)
    },
  })
  const wall = new THREE.Mesh(skin(336, 4, (u, v) => { const k = 0.985 + 0.065 * v ** 1.3; const [x, z] = oval((u + 0.5) * 6.28319, RX * k, RZ * k, E); return [x, 0.4 + v * wallTop, z] }), mesh)
  // The name stands over the main gate, and again on the west side, where the journey arrives.
  const far = (k: number, a: number, b: number) => a * 1.068 * (1 - Math.abs(k / (b * 1.068)) ** E) ** (1 / E)
  const label = (at: (u: number, v: number) => [number, number, number]) => sign('AMAHORO STADIUM', new THREE.Color(0.7, 3.4, 5.2), at)
  const name = label((u, v) => { const x = lerp(-40, 40, u); return [x, 13 + v * 9, far(x, RZ, RX)] })
  const west = label((u, v) => { const z = lerp(-16, 64, u); return [-far(z, RX, RZ), 13 + v * 9, z] })
  // Gates below the name.
  const gate = instanced(new THREE.BoxGeometry(7, 5, 0.6), glow(2.4, 2.2, 1.9), [-42, -14, 14, 42].map((x) => mat(x, 3.2, RZ * 0.99)))
  g.add(low, top, riser, ribbon, pitch, roof, rim, wall, name, west, gate)
  for (const m of [roof, wall]) m.castShadow = true
  for (const m of [low, top, pitch, wall, roof]) m.receiveShadow = true
  return g
}

// BK Arena ------------------------------------------------------------------------------------------
export function arena() {
  const g = new THREE.Group()
  const [RX, RZ, E] = [70, 54, 2.12]
  const roof = new THREE.Mesh(skin(144, 12, (u, v) => { const k = lerp(1.1, 0.001, v); const [x, z] = oval(u * 6.28319, RX * k, RZ * k, E); return [x, 19 + 6.6 * (1 - (1 - Math.min(1, v * 1.02)) ** 2.4) + (v < 0.02 ? -0.8 : 0), z] }), std({ color: '#2f3236', roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide }))
  // Upper face: tall folded panels in timber brown, wider at the top.
  const N = 76
  const folded = skin(N * 2, 1, (u, v) => { const i = Math.round(u * N * 2); const k = (v ? 1.085 : 1.02) + (i % 2 ? 0.016 : -0.006); const [x, z] = oval(u * 6.28319, RX * k, RZ * k, E); return [x, lerp(9.6, 18.8, v), z] }).toNonIndexed()
  folded.computeVertexNormals()
  const cladding = new THREE.Mesh(folded, std({ color: '#7a5c45', roughness: 0.6, side: THREE.DoubleSide }))
  const glass = inAir(new THREE.MeshStandardMaterial({ color: '#3d4247', roughness: 0.2, metalness: 0.2, side: THREE.DoubleSide }), {
    key: 'arena',
    extra: (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = uv;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <emissivemap_fragment>', /* glsl */ `
        float b = fract(vQ.x * 76.0), w = fwidth(vQ.x * 76.0); float bar = 1.0 - smoothstep(0.04, 0.04 + w, min(b, 1.0 - b)); float shelf = smoothstep(0.06, 0.03, abs(vQ.y - 0.48)); float lit = 0.55 + 0.45 * fract(sin(floor(vQ.x * 76.0) * 12.98 + floor(vQ.y * 2.0) * 4.1) * 43758.5);
        totalEmissiveRadiance += vec3(1.0, 0.76, 0.46) * (1.0 - bar) * (1.0 - shelf) * lit * (0.6 + 0.8 * vQ.y) * 1.25;`)
    },
  })
  const windows = new THREE.Mesh(skin(152, 1, (u, v) => { const k = lerp(0.93, 1.0, v); const [x, z] = oval(u * 6.28319, RX * k, RZ * k, E); return [x, lerp(0.4, 9.8, v), z] }), glass)
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 38; i++) { const [x, z] = oval((i / 38) * 6.28319, RX * 1.05, RZ * 1.05, E); parts.push(bare(paint(new THREE.CylinderGeometry(0.42, 0.42, 13, 6).rotateX(0.0).translate(x, 6, z), '#d9d2c4'))) }
  // The deck people arrive on.
  const deck = new THREE.Mesh(skin(120, 1, (u, v) => { const k = lerp(1.18, 0.9, v); const [x, z] = oval(u * 6.28319, RX * k, RZ * k, E); return [x, 0.75, z] }), std({ color: '#a89c88', roughness: 0.9, side: THREE.DoubleSide }))
  const posts = new THREE.Mesh(merge(parts), vertexPaint())
  const name = sign('BK ARENA', new THREE.Color(1.6, 3.4, 5), (u, v) => { const [x, z] = oval(lerp(-0.42, 0.42, u), RX * 1.075, RZ * 1.075, E); return [x, 9.4 + v * 6.6, z + 1.4] })
  g.add(roof, cladding, windows, deck, posts, name)
  for (const m of [roof, cladding]) m.castShadow = true
  deck.receiveShadow = roof.receiveShadow = true
  return g
}

/** The ground the stadium and the arena share: forecourts, car parks, the avenue of trees and the lit road. Both buildings stand at the given spots. */
export function sportsPark(stadiumAt: [number, number], arenaAt: [number, number]) {
  const g = new THREE.Group()
  const W = 640
  const D = 680
  const [cx, cz] = [(stadiumAt[0] + arenaAt[0]) / 2, (stadiumAt[1] + arenaAt[1]) / 2]
  const lamps: Array<[number, number]> = []
  const trees: THREE.Matrix4[] = []
  const cars: THREE.Matrix4[] = []
  const paints: THREE.Color[] = []
  const r = rng(9)
  const map = canvas(2048, 2048, (c) => {
    const p = (x: number, z: number): [number, number] => [((x - cx) / W + 0.5) * 2048, ((z - cz) / D + 0.5) * 2048]
    const S = 2048 / W
    c.fillStyle = '#4c5e32'; c.fillRect(0, 0, 2048, 2048)
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '40,60,24' : '120,96,60'},0.18)`; c.beginPath(); c.arc(r() * 2048, r() * 2048, 10 + r() * 50, 0, 7); c.fill() }
    // Earth red apron round the stadium.
    const [sx, sz] = stadiumAt
    c.save(); c.translate(...p(sx, sz)); c.beginPath(); c.ellipse(0, 0, 178 * S, 150 * S, 0, 0, 7); c.fillStyle = '#a5714b'; c.fill(); c.beginPath(); c.ellipse(0, 0, 160 * S, 132 * S, 0, 0, 7); c.fillStyle = '#b39474'; c.fill(); c.restore()
    // The arena forecourt: paving laid in curved rows.
    const [ax, az] = arenaAt
    c.save(); c.translate(...p(ax, az)); for (let i = 9; i >= 0; i--) { c.beginPath(); c.ellipse(0, 0, (92 + i * 6.5) * S, (74 + i * 6) * S, 0, 0, 7); c.fillStyle = i % 2 ? '#9c8d79' : '#7d7264'; c.fill() } c.restore()
  })
  // Car parks and avenue, south of the stadium.
  const [sx, sz] = stadiumAt
  const flat: THREE.BufferGeometry[] = []
  const slab = (w: number, d: number, x: number, z: number, y: number, c: string) => flat.push(bare(paint(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), c)))
  slab(104, 74, sx + 82, sz + 196, 0.75, '#6f6c67'); slab(76, 74, sx - 66, sz + 196, 0.75, '#6f6c67'); slab(46, 84, sx + 5, sz + 190, 0.8, '#a28f78'); slab(8, 84, sx + 5, sz + 190, 0.95, '#3c5226')
  for (const [x0, w] of [[sx + 82, 96], [sx - 66, 68]]) for (let j = 0; j < 4; j++) {
    const z = sz + 170 + j * 17
    slab(w, 0.35, x0, z, 0.9, '#e8e2d4')
    for (let i = 0; i < w / 3; i++) { slab(0.3, 5, x0 - w / 2 + i * 3, z - 2.6, 0.9, '#e0dace'); if (r() < 0.62) { cars.push(mat(x0 - w / 2 + i * 3 + 1.5, 0.8, z - 2.7, 0)); paints.push(new THREE.Color(['#e9e9e6', '#2a2c30', '#8d9196', '#a03226', '#c9c5bb', '#23406b'][Math.floor(r() * 6)])) } }
    for (let i = 0; i < w / 22; i++) lamps.push([x0 - w / 2 + 11 + i * 22, z + 4])
  }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { lamps.push([sx + 5 + s * 9, sz + 154 + i * 9]); trees.push(mat(sx + 5 + s * 15, 0.5, sz + 156 + i * 9, r() * 6, 0.75 + r() * 0.2)) }
  for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; lamps.push([sx + Math.sin(a) * 168, sz + Math.cos(a) * 141]); lamps.push([arenaAt[0] + Math.sin(a) * 104, arenaAt[1] + Math.cos(a) * 86]); if (i % 2) lamps.push([arenaAt[0] + Math.sin(a) * 136, arenaAt[1] + Math.cos(a) * 114]) }
  for (let i = 0; i < 70; i++) { const x = cx - W / 2 + 8 + r() * 14; trees.push(mat(x, 0.3, cz - D / 2 + (i / 70) * D, r() * 6, 1 + r() * 0.7)) }
  for (let i = 0; i < 60; i++) trees.push(mat(cx - W / 2 + (i / 60) * W, 0.3, cz + D / 2 - 8 - r() * 10, r() * 6, 1 + r() * 0.7), mat(cx - W / 2 + (i / 60) * W, 0.3, cz - D / 2 + 8 + r() * 10, r() * 6, 1 + r() * 0.7))
  for (let i = 0; i < 40; i++) { const a = r() * 6.283; trees.push(mat(arenaAt[0] + Math.sin(a) * (146 + r() * 10), 0.3, arenaAt[1] + Math.cos(a) * (124 + r() * 10), r() * 6, 0.8 + r() * 0.5)) }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(cx, 0.35, cz), std({ map, roughness: 1 }))
  const base = new THREE.Mesh(new THREE.BoxGeometry(W, 60, D).translate(cx, -30.1, cz), std({ color: '#77684a', roughness: 1 }))
  const plots = new THREE.Mesh(merge(flat), vertexPaint({ rough: 1 }))
  ground.receiveShadow = plots.receiveShadow = true
  const car = merge([box(1.8, 0.8, 4.3, 0, 0.75, 0, '#ffffff'), box(1.55, 0.62, 2.2, 0, 1.42, -0.15, '#30363d')])
  const grove = instanced(treeKinds.figFar(), vertexPaint({ side: THREE.DoubleSide }), trees)
  grove.castShadow = true
  g.add(ground, base, plots, instanced(car, vertexPaint({ rough: 0.35, metal: 0.3 }), cars, paints), grove, lampPosts(lamps, 8, () => 0.4))
  return g
}

// The towers of the city centre -----------------------------------------------------------------------
/** Curtain walling shared by every block: storeys, mullions and lit rooms. Colour carries the wall, the second colour the glass. */
export function towers(at: Array<[number, number]>, h: (x: number, z: number) => number) {
  const g = new THREE.Group()
  const frame: THREE.BufferGeometry[] = []
  const glassy: THREE.BufferGeometry[] = []
  const F = 3.7
  // The glass front of the City Tower looks west, to the Convention Centre.
  const TURN = -1.2
  /** kind 0 bands of white and glass, 1 blue glass with white side walls, 2 white grid. */
  const block = (x: number, z: number, w: number, d: number, n: number, ry: number, kind: number, wall: string, tint: string, round = false) => {
    const y = h(x, z) - 2
    const H = n * F
    const m = mat(x, y, z, ry)
    const put = (q: THREE.BufferGeometry, list = frame) => list.push(bare(q.applyMatrix4(m)))
    const B = (bw: number, bh: number, bd: number, bx: number, by: number, bz: number, c: string, list = frame) => put(paint(new THREE.BoxGeometry(bw, bh, bd).translate(bx, by, bz), c), list)
    const C = (rad: number, bh: number, by: number, c: string, list = frame) => put(paint(new THREE.CylinderGeometry(rad, rad, bh, 40).scale(1, 1, d / w).translate(0, by, 0), c), list)
    if (round) C(w * 0.485, H, H / 2 + 2, tint, glassy); else B(w - 0.8, H, d - 0.8, 0, H / 2 + 2, 0, tint, glassy)
    if (kind !== 1) for (let i = 0; i <= n; i++) round ? C(w * 0.5, 1.35, 2 + i * F, wall) : B(w + 0.5, 1.25, d + 0.5, 0, 2 + i * F, 0, wall)
    if (kind === 1) { for (const s of [-1, 1]) B(3.2, H + 3, d + 0.8, (s * (w - 2.6)) / 2, H / 2 + 3, 0, wall); for (let i = 0; i <= n; i++) B(w - 3, 0.35, d - 0.2, 0, 2 + i * F, 0, '#6d8592') }
    if (kind === 2) { for (let i = 0; i <= w / 4.4; i++) B(0.9, H, d + 0.7, -w / 2 + i * 4.4, H / 2 + 2, 0, wall); for (let i = 0; i <= d / 4.4; i++) B(w + 0.7, H, 0.9, 0, H / 2 + 2, -d / 2 + i * 4.4, wall) }
    B(w * 0.5, 3.4, d * 0.5, 0, H + 4.4, 0, wall); B(w + 5, 5, d + 5, 0, 3, 0, '#a89e8e')
    return { y: y + H + 4, m }
  }
  // Kigali City Tower, with the open lattice spire on its roof.
  at.forEach(([X, Z], q) => {
    if (q === 0) {
      const t = block(X, Z, 31, 27, 20, TURN, 1, '#e9ebea', '#2c5a6e')
      const spike = (a: [number, number, number], b: [number, number, number], rad: number) => { const p = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, rad, 5); frame.push(bare(paint(p, '#eef0ef').applyMatrix4(mat(X, t.y, Z, TURN)))) }
      const W = [11, 7.6, 4.7, 2.3, 0.5]
      const Y = [2, 6.5, 11.5, 17, 23]
      for (let k = 0; k < 4; k++) for (let s = 0; s < 4; s++) { const c = (w: number, i: number): [number, number] => [[-w, -w], [w, -w], [w, w], [-w, w]][i % 4] as [number, number]; const [a, b, d, e] = [c(W[k], s), c(W[k], s + 1), c(W[k + 1], s), c(W[k + 1], s + 1)]; spike([a[0], Y[k], a[1]], [d[0], Y[k + 1], d[1]], 0.32); spike([a[0], Y[k], a[1]], [b[0], Y[k], b[1]], 0.26); spike([a[0], Y[k], a[1]], [e[0], Y[k + 1], e[1]], 0.18); spike([b[0], Y[k], b[1]], [d[0], Y[k + 1], d[1]], 0.18) }
      spike([0, 23, 0], [0, 31, 0], 0.22)
    } else if (q === 1) block(X, Z, 42, 26, 13, -0.15, 0, '#eef0ee', '#33424d', true)
    else if (q === 2) { block(X, Z, 30, 26, 17, 0.5, 2, '#e6e8e8', '#33506a'); block(X + 24, Z + 8, 16, 22, 15, 0.5, 0, '#f0f1ef', '#2d3f50') }
    else if (q === 3) block(X, Z, 34, 24, 12, 0.1, 1, '#3a4650', '#1b2630')
    else if (q === 4) { block(X, Z, 34, 24, 8, -0.3, 0, '#b4543a', '#54403a'); block(X + 30, Z - 4, 26, 24, 7, -0.3, 0, '#c8603a', '#4d3a34', true) }
    else if (q === 5) block(X, Z, 58, 18, 5, 0.12, 0, '#eceae4', '#5d6a72')
    else if (q === 6) block(X, Z, 36, 26, 8, -0.4, 2, '#d9cfbb', '#4a5a63')
    else if (q === 7) block(X, Z, 46, 20, 7, 0.4, 0, '#d57b33', '#6b4028')
  })
  const glass = inAir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.45 }), {
    key: 'curtain',
    extra: (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vWn = normal;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vWn;').replace('#include <emissivemap_fragment>', /* glsl */ `
        vec2 q = vec2(dot(vO.xz, normalize(vec2(-vWn.z, vWn.x) + 1e-4)) / 2.2, vO.y / 3.7); vec2 id = floor(q), f = fract(q); float px = max(fwidth(q.x), fwidth(q.y));
        float bar = max(1.0 - smoothstep(0.04, 0.09, min(f.x, 1.0 - f.x)), 1.0 - smoothstep(0.05, 0.1, min(f.y, 1.0 - f.y))); float on = step(0.66, fract(sin(dot(floor(id / vec2(2.0, 1.0)), vec2(12.9, 78.2))) * 43758.5)); on = mix(on, 0.34, smoothstep(0.5, 1.4, px));
        diffuseColor.rgb *= 1.0 - 0.4 * bar * (1.0 - smoothstep(0.3, 1.0, px)); vec3 r = reflect(normalize(vO - cameraPosition), normalize(vWn)); totalEmissiveRadiance += diffuseColor.rgb * (0.5 + 1.6 * smoothstep(-0.2, 0.7, r.y)) + vec3(1.0, 0.68, 0.36) * on * (1.0 - bar) * 0.55 * step(abs(vWn.y), 0.5);`)
    },
  })
  const a = new THREE.Mesh(merge(frame), vertexPaint({ rough: 0.55 }))
  const b = new THREE.Mesh(merge(glassy), glass)
  a.castShadow = b.castShadow = true
  a.receiveShadow = true
  g.add(a, b)
  return g
}

/** A roadside palm: the tall trunk and drooping crown of the Kigali boulevards. */
export function palm() {
  const parts: THREE.BufferGeometry[] = [bare(paint(new THREE.CylinderGeometry(0.17, 0.28, 6.4, 7).translate(0, 3.2, 0), '#8a7860'))]
  for (let i = 0; i < 15; i++) {
    const up = i < 6 ? 1.0 : 0.25
    const f = new THREE.PlaneGeometry(0.75, 3.4, 2, 6).translate(0, 1.7, 0)
    const p = f.attributes.position
    for (let k = 0; k < p.count; k++) { const t = p.getY(k) / 3.4; const w = Math.sin(Math.min(1, t * 1.1 + 0.12) * Math.PI) ** 0.6; p.setXYZ(k, p.getX(k) * w, 6.3 + Math.sin(t * 2.1) * (0.9 + up) - t * t * (2.6 - up * 1.1) - Math.abs(p.getX(k)) * 0.8, t * (2.9 - up * 0.7)) }
    f.rotateY((i / (i < 6 ? 6 : 9)) * 6.283 + (i < 6 ? 0.4 : 0))
    f.computeVertexNormals()
    parts.push(bare(paint(f, (_x, y) => new THREE.Color('#4d7a2c').multiplyScalar(0.55 + 0.12 * (y - 4)))))
  }
  return merge(parts)
}
