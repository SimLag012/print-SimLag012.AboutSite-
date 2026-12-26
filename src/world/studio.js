// The photo studio as one GLSL function: cyclorama, floor, softboxes and dark flags. The backdrop, every reflection and
// every refraction read the same function, so nothing needs an environment map.
import * as THREE from 'three'

export const FLOOR = -1.05
const v3 = (v) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`

// Azimuth and elevation in degrees seen from the glass (0 = straight behind it, 180 = behind the camera), half size as tangents.
// Positive power is a softbox, negative is a black flag that hides that share of the light.
const PANELS = [
  { az: -62, el: 34, w: 0.42, h: 0.62, power: 3.4 },
  { az: 58, el: 16, w: 0.13, h: 0.95, power: 4.2 },
  { az: 8, el: 74, w: 1.10, h: 0.07, power: 2.6 },
  { az: 175, el: 74, w: 1.30, h: 0.16, power: -0.92 },
  { az: 150, el: 38, w: 1.10, h: 0.13, power: 2.6 },
  { az: -150, el: 8, w: 0.12, h: 0.9, power: 3.2 },
  { az: -38, el: -4, w: 0.10, h: 0.50, power: -0.97 },
  { az: 37, el: 6, w: 0.09, h: 0.60, power: -0.95 },
  { az: 84, el: -4, w: 0.20, h: 0.55, power: -0.94 },
  { az: -88, el: -12, w: 0.26, h: 0.50, power: -0.96 },
  { az: 0, el: 40, w: 1.10, h: 0.16, power: -0.95 },
  { az: -20, el: -46, w: 1.00, h: 0.20, power: -0.97 },
]

const panel = ({ az, el, w, h, power }) => {
  const a = az * Math.PI / 180, e = el * Math.PI / 180
  const z = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e))
  const x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x)
  const mask = `panel(d, ${v3(x)}, ${v3(y)}, ${v3(z)}, vec2(${w.toFixed(3)}, ${h.toFixed(3)}), soft)`
  return power < 0 ? `c *= 1.0 - ${(-power).toFixed(3)} * ${mask};` : `c += ${power.toFixed(3)} * uKey * ${mask};`
}
const flags = PANELS.filter((p) => p.power < 0), boxes = PANELS.filter((p) => p.power > 0)

export const createStudioUniforms = () => ({
  uRig: { value: new THREE.Vector2(1, 0) }, // cos and sin of the camera azimuth: the lights travel with the camera
  uWall: { value: new THREE.Color(1, 1, 1) },
  uGround: { value: new THREE.Color(1, 1, 1) },
  uKey: { value: new THREE.Color(1, 1, 1) }, // lamps
  uFill: { value: new THREE.Color(1, 1, 1) }, // light on matt glass
  uGlow: { value: new THREE.Color(0, 0, 0) }, // low light along the horizon
  uFootprint: { value: null },
  uPoster: { value: null }, // the name, painted on the wall in screen space
  uPosterShift: { value: 2 }, // how far it has scrolled up, in screen heights; from 1 it is out of sight
  uEncode: { value: 0 }, // 1 while drawing to the compact screen target
})

export const studioGlsl = /* glsl */ `
  uniform vec2 uRig; uniform vec3 uWall, uGround, uKey, uFill, uGlow; uniform float uEncode; uniform sampler2D uFootprint;
  const float FLOOR = ${FLOOR.toFixed(3)};
  const float BACK = -1.7;
  const vec2 PRINT = vec2(2.6, 1.6);
  // Tone curve and square root, so that edges are averaged as the eye sees them.
  vec3 encode(vec3 c) {
    if (uEncode < 0.5) return c;
    vec3 x = max(c - 0.72, 0.0);
    return sqrt(max(min(c, 0.72) + 0.28 * (1.0 - exp(-x / 0.28)), 0.0));
  }
  vec3 toRig(vec3 v) { return vec3(uRig.x * v.x - uRig.y * v.z, v.y, uRig.y * v.x + uRig.x * v.z); }
  uniform sampler2D uPoster; uniform float uPosterShift;
  // at: 0..1 across the screen. Colour with its share of the pixel, not premultiplied.
  vec4 poster(vec2 at, float blur) {
    at.y -= uPosterShift;
    if (uPosterShift >= 1.0 || at.y < 0.0 || at.y > 1.0) return vec4(0.0);
    vec4 c = textureLod(uPoster, at, blur);
    return vec4(pow(c.rgb / max(c.a, 0.004), vec3(2.2)), c.a);
  }
  float panel(vec3 d, vec3 x, vec3 y, vec3 z, vec2 size, float soft) {
    float k = dot(d, z);
    if (k <= 0.02) return 0.0;
    vec2 p = abs(vec2(dot(d, x), dot(d, y)) / k) - size;
    float s = 0.012 + soft * 0.9;
    vec2 m = smoothstep(vec2(s), vec2(-s), p);
    return m.x * m.y * mix(1.0, 0.55, soft);
  }
  vec3 wall(vec3 d) {
    float side = d.x / max(-d.z, 0.35);
    float up = d.y;
    float v = mix(0.60, 0.46, smoothstep(-0.10, 0.26, up));
    v += 0.17 * exp(-pow(max(up + 0.165, 0.0) / 0.035, 2.0)) * (1.0 - 0.45 * smoothstep(0.1, 0.5, abs(side - 0.12)));
    v += 0.05 * exp(-dot(vec2(side - 0.05, up - 0.02), vec2(side - 0.05, up - 0.02)) / 0.05);
    v -= 0.13 * smoothstep(0.10, 0.60, abs(side));
    v *= mix(0.46, 1.0, smoothstep(0.35, -0.55, d.z));
    v += 0.22 * smoothstep(0.30, 0.85, up);
    float low = (up + 0.10) / 0.16;
    return v * uWall * vec3(0.998, 0.994, 1.024) + uGlow * exp(-low * low) * (0.35 + 0.65 * exp(-pow((side - 0.25) / 0.45, 2.0)));
  }
  vec3 ground(vec3 o, vec3 at, float soft) {
    vec2 p = at.xz;
    float v = 0.72 + 0.10 * exp(-dot((p - vec2(1.5, -1.0)) * vec2(0.34, 0.5), (p - vec2(1.5, -1.0)) * vec2(0.34, 0.5)));
    v *= mix(0.84, 1.0, smoothstep(5.0, 0.4, p.y)) * (1.0 - 0.22 * smoothstep(1.2, 4.5, abs(p.x)));
    vec3 c = v * uGround * vec3(0.998, 0.994, 1.024) + uGlow * 0.35 * exp(-dot((p - vec2(0.8, -1.6)) * 0.45, (p - vec2(0.8, -1.6)) * 0.45));
    vec2 uv = p / PRINT * 0.5 + 0.5;
    vec2 inside = smoothstep(vec2(0.0), vec2(0.08), uv) * smoothstep(vec2(1.0), vec2(0.92), uv);
    vec4 print = texture2D(uFootprint, uv) * inside.x * inside.y;
    c *= 1.0 - 0.42 * min(print.a, 1.3) / (1.0 + 0.35 * print.a);
    return c + print.rgb * 0.30 * uFill;
  }
  // o and d in world space. soft: 0 for a polished surface, 1 for a fully frosted one.
  vec3 studio(vec3 o, vec3 dir, float soft) {
    vec3 d = toRig(dir);
    o = toRig(o);
    vec3 c = wall(d);
    if (d.y < -0.004) {
      vec3 at = o + d * ((FLOOR - o.y) / d.y);
      float w = smoothstep(BACK - 0.9, BACK + 1.7, at.z) * smoothstep(-0.004, -0.03 - soft * 0.2, d.y);
      if (w > 0.0) c = mix(c, ground(o, at, soft), w);
    }
    ${flags.map(panel).join('\n    ')}
    ${boxes.map(panel).join('\n    ')}
    return c;
  }
  // What the camera sees directly: the same room without the lamps.
  vec3 backdrop(vec3 o, vec3 dir) {
    vec3 d = toRig(dir);
    o = toRig(o);
    vec3 c = wall(d);
    if (d.y < -0.004) {
      vec3 at = o + d * ((FLOOR - o.y) / d.y);
      c = mix(c, ground(o, at, 0.0), smoothstep(BACK - 0.9, BACK + 1.7, at.z));
    }
    return c;
  }
  float ridge(float x, float at, float width) { x = (x - at) / width; return exp(-x * x); }
  // Light that arrives on a matt surface.
  vec3 irradiance(vec3 n) {
    vec3 d = toRig(n);
    float v = 0.50 + 0.10 * d.y - 0.06 * d.z;
    v += 0.20 * pow(max(dot(d, normalize(vec3(-0.72, 0.55, -0.42))) * 0.5 + 0.5, 0.0), 4.0);
    v += 0.30 * pow(max(dot(d, normalize(vec3(0.80, 0.30, 0.30))) * 0.5 + 0.5, 0.0), 5.0);
    // Lamps and flags over and under the glass: as the surface turns they pass one after the other and draw its folds.
    float u = d.y + 0.22 * d.x;
    v += 0.12 * ridge(u, 0.34, 0.16) - 0.40 * ridge(u, 0.64, 0.17) + 0.30 * ridge(u, 0.85, 0.05) - 0.44 * ridge(u, 1.0, 0.10);
    v += 0.10 * ridge(u, -0.30, 0.14) - 0.18 * ridge(u, -0.58, 0.14) + 0.46 * ridge(u, -0.83, 0.055) - 0.32 * ridge(u, -0.98, 0.08);
    return max(v, 0.05) * vec3(0.985, 0.985, 1.03) * uFill;
  }
`

const vertexShader = 'varying vec3 vDir; varying vec2 vUv; uniform mat4 uUnproject; void main() { vUv = uv; vec4 p = uUnproject * vec4(position.xy, 1.0, 1.0); vDir = p.xyz / p.w - cameraPosition; gl_Position = vec4(position.xy, 1.0, 1.0); }'

export function createBackdrop(uniforms) {
  const uUnproject = { value: new THREE.Matrix4() }
  const material = new THREE.ShaderMaterial({
    vertexShader, uniforms: { ...uniforms, uUnproject }, depthTest: false, depthWrite: false, toneMapped: false,
    fragmentShader: `varying vec3 vDir; varying vec2 vUv; ${studioGlsl} void main() {
      vec4 name = poster(vUv, 0.0);
      gl_FragColor = vec4(encode(mix(backdrop(cameraPosition, normalize(vDir)), name.rgb, name.a)), 0.0);
    }`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  return {
    mesh,
    update(camera) { uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse) },
    dispose() { mesh.geometry.dispose(); material.dispose() },
  }
}
