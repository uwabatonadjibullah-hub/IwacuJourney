/**
 * The air. One physical model gives the black of space, the blue rim of the Earth, the morning haze
 * over the hills and the golden hour over Kigali, so the dive passes through all of them with no switch.
 */
import * as THREE from 'three'
import { noiseTexture } from './util'

export const EARTH_R = 6371000

export const air = {
  uSun: { value: new THREE.Vector3(0.3, 0.9, 0.2) },
  uSunPower: { value: 20 },
  /** Centre of the planet, in kilometres, in the current stage's space. */
  uPlanet: { value: new THREE.Vector3(0, -6371, 0) },
  uHaze: { value: 1 },
  uTime: { value: 0 },
  uAlt: { value: 0 },
  uNoise: { value: noiseTexture },
  // Ground mist: colour, density per metre, height it fills to, and how fast it thins above that.
  uMistCol: { value: new THREE.Color(0.8, 0.85, 0.9) },
  uMistSun: { value: new THREE.Color(1, 0.8, 0.5) },
  uMistK: { value: 0 },
  uMistTop: { value: 0 },
  uMistFall: { value: 60 },
}

export const airGLSL = /* glsl */ `
  uniform vec3 uSun, uPlanet; uniform float uSunPower, uHaze, uTime, uAlt; uniform sampler2D uNoise;
  uniform vec3 uMistCol, uMistSun; uniform float uMistK, uMistTop, uMistFall;
  const float RE = 6371.0;
  const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3);
  const float BM = 3.6e-3;
  float airMass(float mu) { float m = max(mu, 0.0); return 1.0 / (m + 0.025 * exp(-11.0 * m)) * (1.0 + max(-mu, 0.0) * 45.0); }
  vec3 sunThrough(vec3 p) {
    float r = length(p); float h = max(r - RE, 0.0); float mu = dot(p, uSun) / r;
    float dip = sqrt(max(1.0 - (RE * RE) / (r * r), 0.0));
    float m = airMass(mu + dip * 0.9);
    return exp(-(BR * 8.0 * exp(-h / 8.0) + BM * uHaze * 1.2 * exp(-h / 1.2)) * m);
  }
  vec2 hitSphere(vec3 o, vec3 d, float R) { float b = dot(o, d); float c = dot(o, o) - R * R; float q = b * b - c; if (q < 0.0) return vec2(1e9, -1e9); q = sqrt(q); return vec2(-b - q, -b + q); }
  // Light gathered along a ray, and how much of what lies behind it gets through.
  void scatter(vec3 o, vec3 d, float far, int N, out vec3 L, out vec3 T) {
    L = vec3(0.0); T = vec3(1.0);
    vec2 s = hitSphere(o, d, RE + 90.0);
    float a = max(s.x, 0.0); float b = min(s.y, far);
    if (b <= a) return;
    float inside = s.x < 0.0 ? 1.0 : 0.0;
    float mu = dot(d, uSun);
    float pR = 0.0597 * (1.0 + mu * mu);
    float g = 0.76; float pM = 0.1194 * (1.0 - g * g) * (1.0 + mu * mu) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
    float prev = a; vec3 od = vec3(0.0);
    for (int i = 0; i < 16; i++) {
      if (i >= N) break;
      float f = (float(i) + 1.0) / float(N); f = mix(f, f * f, inside);
      float t = mix(a, b, f); float dt = t - prev; vec3 p = o + d * (prev + dt * 0.5); prev = t;
      float h = max(length(p) - RE, 0.0);
      float dr = exp(-h / 8.0) * dt; float dm = exp(-h / 1.2) * dt * uHaze;
      vec3 step_ = BR * dr + BM * dm;
      vec3 sun = sunThrough(p); vec3 Ti = exp(-(od + step_ * 0.5));
      vec3 many = (BR * dr + BM * dm) * (sun * 0.055 + vec3(0.004, 0.006, 0.012) * smoothstep(-0.2, 0.15, dot(normalize(p), uSun)));
      L += Ti * (sun * (BR * dr * pR + BM * dm * pM) + many);
      od += step_;
    }
    L *= uSunPower; T = exp(-od);
  }
  // Exponential height fog, with drifting banks.
  vec4 mist(vec3 cam, vec3 p) {
    if (uMistK <= 0.0) return vec4(0.0);
    vec3 v = p - cam; float dist = length(v); vec3 d = v / max(dist, 1e-3);
    float k = d.y / uMistFall; float base = exp(-(cam.y - uMistTop) / uMistFall);
    float od = uMistK * base * (abs(k * dist) < 1e-3 ? dist : (1.0 - exp(-k * dist)) / k);
    float n = texture2D(uNoise, p.xz * 0.00045 + uTime * 0.0012).r * 0.65 + texture2D(uNoise, p.xz * 0.0021 - uTime * 0.002).r * 0.35;
    od *= (0.35 + 1.4 * n * n * 1.6) * exp(-dist / 11000.0);
    float s = pow(max(dot(d, uSun), 0.0), 6.0);
    return vec4(mix(uMistCol, uMistSun, s), 1.0 - exp(-clamp(od, 0.0, 12.0)));
  }
`

/** Teaches a standard three.js material to sit in the same air, and optionally to sway in the wind. */
export function inAir<T extends THREE.Material>(m: T, opts: { wind?: number; extra?: (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }) => void; key?: string } = {}): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAirP; uniform float uTime;')
      .replace('#include <project_vertex>', /* glsl */ `
        vec4 airP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          airP = instanceMatrix * airP;
        #endif
        airP = modelMatrix * airP;
        ${opts.wind ? `float sway = max(position.y, 0.0) * ${opts.wind.toFixed(4)};
        vec2 gust = vec2(sin(uTime * 1.3 + airP.x * 0.11 + airP.z * 0.07) + 0.5 * sin(uTime * 3.1 + airP.x * 0.9), cos(uTime * 1.1 + airP.z * 0.13) * 0.7);
        airP.xz += gust * sway;` : ''}
        vAirP = airP.xyz;
        vec4 mvPosition = viewMatrix * airP;
        gl_Position = projectionMatrix * mvPosition;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAirP;\n${airGLSL}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n{ vec4 mm = mist(cameraPosition, vAirP); gl_FragColor.rgb = mix(gl_FragColor.rgb, mm.rgb, mm.a); }')
    opts.extra?.(s)
  }
  m.customProgramCacheKey = () => `air${opts.wind ?? 0}${opts.key ?? ''}`
  return m
}

/** Draws the sky behind everything. Stars already drawn show through wherever the air is thin. */
export function makeSky(): THREE.Mesh {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  const m = new THREE.ShaderMaterial({
    uniforms: { ...air, uInv: { value: new THREE.Matrix4() }, uGlow: { value: 1 } },
    vertexShader: `uniform mat4 uInv; varying vec3 vD; void main(){ vec4 p = uInv * vec4(position.xy, 1.0, 1.0); vD = p.xyz / p.w; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `${airGLSL} uniform float uGlow; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); vec3 o = cameraPosition * 0.001 - uPlanet; vec3 L, T;
        vec2 e = hitSphere(o, d, RE - 2.0);
        scatter(o, d, e.x > 0.0 && e.x < 1e8 ? e.x : 1e6, 14, L, T);
        float mu = dot(d, uSun);
        if (e.x > 1e8 || e.x < 0.0) L += T * uGlow * (smoothstep(0.99993, 0.99997, mu) * 90.0 + pow(max(mu, 0.0), 900.0) * 1.6 + pow(max(mu, 0.0), 60.0) * 0.10);
        // High thin cloud, drifting, seen from the ground.
        float low = 1.0 - smoothstep(9000.0, 26000.0, uAlt);
        if (low > 0.0 && d.y > 0.02) {
          vec2 q = d.xz / (d.y + 0.12); float c = texture2D(uNoise, q * 0.09 + uTime * 0.0012).r * 0.6 + texture2D(uNoise, q * vec2(0.31, 0.2) + uTime * 0.002).g * 0.4;
          c = smoothstep(0.5, 0.85, c) * smoothstep(0.02, 0.2, d.y) * low;
          vec3 lit = sunThrough(vec3(0.0, RE + 6.0, 0.0)) * uSunPower * (0.055 + 0.12 * pow(max(mu, 0.0), 8.0));
          L = mix(L, lit + L * 0.4, c * 0.55);
        }
        vec4 mm = mist(cameraPosition, cameraPosition + d * 9000.0); L = mix(L, mm.rgb, mm.a); T *= 1.0 - mm.a;
        gl_FragColor = vec4(L, dot(T, vec3(0.3333)) * smoothstep(0.16, 0.0, dot(L, vec3(0.3333))));
      }`,
    depthTest: false,
    depthWrite: false,
    // Not marked transparent, so it is drawn first, before the solid ground.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.SrcAlphaFactor,
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return mesh
}
