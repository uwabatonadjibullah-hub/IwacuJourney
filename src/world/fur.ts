/** Gorilla hair: thin shells of cut strands over the body, each one a little further out and hanging a little lower. */
import * as THREE from 'three'
import { inAir } from './air'
import { Limb } from './props'
import { mobile } from './util'

const SHELLS = mobile ? 8 : 15

const skin = () => inAir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 }), {
  key: 'gorillaSkin',
  extra: (s) => {
    // Fine wrinkles and pores on the bare face, hands and chest.
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fur; varying float vFur; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFur = fur; vO = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFur; varying vec3 vO;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float w = texture2D(uNoise, vO.xy * vec2(1.1, 3.4) + vO.z * 1.3).g + 0.35 * texture2D(uNoise, vO.xy * 6.0 + vO.zx * 2.0).g; vec3 q = vec3(dFdx(w), dFdy(w), 0.0) * (1.0 - smoothstep(0.02, 0.12, vFur)); normal = normalize(normal - q * 1.1); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, smoothstep(0.01, 0.08, vFur));')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(1.0, 0.3, smoothstep(0.02, 0.2, vFur)) * (0.75 + 0.5 * texture2D(uNoise, vO.xy * 2.3 + vO.z).g);')
      // Light from the leaves around, so faces in the shade can still be read.
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.2, 1.35, 1.3) * (0.45 + 0.55 * normal.y);')
  },
})
const hair = () => inAir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.FrontSide }), {
  key: 'gorillaHair',
  extra: (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fur; attribute float aShell; varying float vFur; varying float vH; varying vec3 vO;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vFur = fur; vH = aShell; vO = position;
        vec3 down = normalize((vec4(0.0, -1.0, 0.0, 0.0) * (modelMatrix * instanceMatrix)).xyz);
        float tuft = 0.8 + 0.4 * sin(position.x * 37.0 + 2.0 * sin(position.y * 23.0)) * sin(position.z * 31.0 + position.y * 11.0);
        float L = fur * 0.1 * tuft; vec3 comb = down - normal * dot(down, normal);
        transformed += (normal * (vH * 0.55 - vH * vH * 0.12) + comb * vH * vH * 0.75 + vec3(0.0, 0.0, -0.18) * vH * vH) * L;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFur; varying float vH; varying vec3 vO;\nfloat h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        if (vFur < 0.012) discard;
        vec3 q = mat3(0.80, 0.36, -0.48, -0.60, 0.48, -0.64, 0.0, 0.80, 0.60) * vO * 128.0; vec3 id = floor(q); float len = h31(id); vec3 off = vec3(h31(id + 7.1), h31(id + 13.7), h31(id + 29.3)) - 0.5;
        float r = length(fract(q) - 0.5 - off * 0.45); float top = 0.35 + 0.65 * len;
        if (vH > top || r > 0.66 * (1.0 - 0.78 * vH / top)) discard;
        diffuseColor.rgb *= 0.62 * (0.25 + 1.5 * vH) * (0.55 + 0.9 * h31(id + 3.0)) * (0.7 + 0.6 * texture2D(uNoise, vO.xy * 1.7 + vO.z * 1.1).g);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 j = floor(vO * 40.0); normal = normalize(normal + (vec3(h31(j), h31(j + 5.0), h31(j + 9.0)) - 0.5) * 0.55 + 1e-4); }')
      // Hair scatters light along the strand, so it glows softly at the edges.
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float e = pow(1.0 - clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0), 3.0); totalEmissiveRadiance += (vec3(0.05, 0.055, 0.065) * e + diffuseColor.rgb * vec3(1.5, 1.7, 1.6)) * vH; }')
  },
})
let mats: [THREE.Material, THREE.Material] | null = null

export class FurLimb extends Limb {
  shells: THREE.InstancedMesh
  constructor(g: THREE.BufferGeometry, private n: number) {
    mats ??= [skin(), hair()]
    super(g, mats[0], n)
    const q = g.clone()
    const h = new Float32Array(n * SHELLS)
    for (let i = 0; i < h.length; i++) h[i] = (Math.floor(i / n) + 1) / SHELLS
    q.setAttribute('aShell', new THREE.InstancedBufferAttribute(h, 1))
    this.shells = new THREE.InstancedMesh(q, mats[1], n * SHELLS)
    this.shells.frustumCulled = false
    this.shells.receiveShadow = true
    this.mesh.add(this.shells)
  }
  put(i: number, m: THREE.Matrix4) {
    this.mesh.setMatrixAt(i, m)
    for (let k = 0; k < SHELLS; k++) this.shells.setMatrixAt(k * this.n + i, m)
  }
  done() { this.mesh.instanceMatrix.needsUpdate = true; this.shells.instanceMatrix.needsUpdate = true }
}
