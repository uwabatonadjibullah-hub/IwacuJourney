/** Soft volumes the camera flies through: nebula gas, clouds, mist and dust. */
import * as THREE from 'three'
import { air, airGLSL } from './air'

export interface Puff { p: [number, number, number]; s: number; c?: [number, number, number]; a?: number }

export function makePuffs(list: Puff[], o: { kind: 'gas' | 'cloud'; near: number; rise?: number; stretch?: number }): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  const P = new Float32Array(list.length * 4)
  const C = new Float32Array(list.length * 4)
  const S = new Float32Array(list.length)
  list.forEach((q, i) => {
    P.set([...q.p, q.s], i * 4)
    C.set([...(q.c ?? [1, 1, 1]), q.a ?? 1], i * 4)
    S[i] = ((i * 0.61803) % 1) * 40
  })
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4))
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4))
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 1))
  g.instanceCount = list.length
  const gas = o.kind === 'gas'
  const m = new THREE.ShaderMaterial({
    uniforms: { ...air, uFade: { value: 1 }, uNear: { value: o.near }, uLight: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.4, 0.5, 0.65) }, uSpin: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 aP, aC; attribute float aS; uniform float uNear, uFade, uTime, uSpin; varying vec2 vU, vR; varying vec4 vC; varying float vS; varying vec2 vSunS; uniform vec3 uSun;
      void main(){
        vec4 mv = viewMatrix * modelMatrix * vec4(aP.xyz, 1.0); float d = -mv.z; float r = aS + uTime * 0.012 * (fract(aS * 7.3) - 0.5) + uSpin;
        vec2 c = position.xy; mv.xy += c * aP.w * vec2(1.0, ${(o.stretch ?? 1).toFixed(2)});
        vU = c; vR = mat2(cos(r), sin(r), -sin(r), cos(r)) * c; vS = aS; vC = aC;
        vC.a *= uFade * smoothstep(uNear + aP.w * 0.12, uNear + aP.w * 1.1, d);
        vSunS = (viewMatrix * vec4(uSun, 0.0)).xy;
        gl_Position = vC.a < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise; uniform vec3 uLight, uShade; uniform float uTime; varying vec2 vU, vR; varying vec4 vC; varying float vS; varying vec2 vSunS;
      float body(vec2 q, vec2 u){ float r = length(u); float n = texture2D(uNoise, q * 0.21 + vS * 0.37).r * 0.62 + texture2D(uNoise, q * 0.55 - vS * 0.21 + uTime * 0.002).g * 0.38; return smoothstep(${gas ? '0.12, 1.15' : '0.15, 0.7'}, n * 1.25 - r * r * ${gas ? '0.95' : '1.0'} ${gas ? '' : '+ 0.12'}) * smoothstep(1.0, 0.72, r); }
      void main(){
        if (length(vU) > 1.0) discard;
        float a = body(vR, vU);
        ${gas
        ? `float core = a * a; vec3 c = vC.rgb * (0.55 + 1.6 * core) * uLight; gl_FragColor = vec4(c * a * vC.a, 0.0);`
        : `float b = body(vR + vSunS * 0.0 , vU + vSunS * 0.28); float lit = clamp(0.62 + (a - b) * 1.1 + dot(vU, vSunS) * 0.38, 0.0, 1.0); vec3 c = mix(uShade, uLight, lit) * vC.rgb; float al = a * vC.a; gl_FragColor = vec4(c * al, al);`}
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  })
  void airGLSL
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  mesh.renderOrder = 20
  return mesh
}
