// The main cave of the game, built from its own blocks (assets/stoneks/cave.bin, made by a tool from the owner's export). Five draw
// calls: boxes, crystals, round things, boxes that move, and flames, mist and signs as points. The shader draws the studs and moves the
// people. The cave is seen by its own camera and ends up as a picture behind the glass.
import * as THREE from 'three'
import file from '../assets/stoneks/cave.bin?url'
import { PLACES } from '../data/cave-people.js'
import { CARTS, createCarts } from './carts.js'
import { createRoutes } from './route.js'
import { unzip } from './unzip.js'

const CELL = 5, LOW = [138, -5, -178] // the grid of the light, as in the tool
const SHELL = 100 // blocks longer than this are the outer walls: they cast no shadow, so that light comes in
const SUN = new THREE.Vector3(-0.558, 0.728, -0.399)
const HALL = new THREE.Vector3(312, 40, 10)
const FOV = 62, ACROSS = 58 // degrees up and down, and the least from side to side on an upright screen
const LIGHT_PIXELS = 1.1e6 // of the picture on a phone
const PACE = 95 // studs per second from one place to the next
const NEAR = 10.5 // studs between the visitor and the person they talk to
// Where the visitor stands and what they look at, in the order of PLACES.
const VIEWS = [
  { eye: [168, 38, 124], at: [330, 20, 6] },
  { eye: [450, 35, -108], at: [396, 8, -52] },
  { eye: [251, 21, 20], at: [180, 5, 9] },
  { eye: [412, 57, 66], at: [472, 49, 42] },
].map(({ eye, at }) => { // the place after these is a seat in a mine cart
  const from = new THREE.Vector3(...eye)
  return { eye: from, ...towards(from, new THREE.Vector3(...at)) }
})
const PEOPLE = PLACES.flatMap(({ people }, place) => people.map(({ at, faces }, index) => {
  const head = new THREE.Vector3(...at), side = faces * Math.PI / 180, eye = new THREE.Vector3(Math.sin(side) * NEAR, 1.6, Math.cos(side) * NEAR).add(head)
  return { place, index, head, view: { eye, ...towards(eye, head.clone().setY(head.y - 1)) } }
}))
const FLAMES = [[406.1, 13.4, -74.8], [328.4, 27.8, 152.3]], FALLS = [[409.5, 4, 23.6], [479, 40.5, 23.6]], WELDING = [206.7, 1.6, 4.2]

function towards(from, to) {
  const way = to.clone().sub(from).normalize()
  return { turn: Math.atan2(-way.x, -way.z), tilt: Math.asin(way.y) }
}

const turned = 'vec3 turned(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }'
const instance = `
  attribute vec3 aPlace, aSize; attribute vec4 aTurn; attribute vec2 aKind; uniform float uTime; ${turned}
  vec3 grow(vec3 p) { return p * aSize * 655.34; } // from -1..1 to 1/50 of a stud
  #ifdef MOVES
  attribute vec3 aPivot, aAxis; attribute vec4 aMove; // the way it moves, how far, how fast, when
  uniform vec4 uCart[${CARTS}], uCartTurn[${CARTS}], uToss[2]; uniform vec2 uCartGo[${CARTS}];
  float angle, size; vec3 drift; vec4 base; // base: how the thing it belongs to is turned
  bool rides() { return abs(aMove.x * 32.767 - 7.5) < 1.0; } // carts and flying stones leave no shadow behind
  void prepare() {
    vec4 m = aMove * 32.767;
    float way = floor(m.x + 0.5), breath = step(15.5, way), t = uTime * m.z + m.w;
    way -= breath * 16.0;
    drift = vec3(0.0, breath * 0.045 * sin(uTime * 1.7 + m.w), 0.0);
    angle = m.y * sin(t); size = 1.0; base = vec4(0.0, 0.0, 0.0, 1.0);
    if (way == 1.0) angle = m.y * sin(t) * sin(t * 0.37 + m.w) * 1.4;
    if (way == 2.0) angle = m.y * (pow(0.5 + 0.5 * sin(t), 3.0) - 0.2);
    if (way == 3.0) {
      angle = 0.25 + m.y * abs(sin(uTime * 7.0 + m.w * 9.0));
      drift = vec3(sin(uTime * 0.17 + m.w * 5.0) * 16.0, sin(uTime * 0.7 + m.w * 3.0) * 2.5, cos(uTime * 0.13 + m.w * 4.0) * 16.0);
    }
    if (way == 4.0) angle = t;
    if (way == 7.0) {
      // Part of a cart: body, wheel, tub, load or lamp.
      int cart = int(m.z + 0.5);
      float part = floor(m.y + 0.5);
      drift = uCart[cart].xyz; base = uCartTurn[cart];
      angle = part == 1.0 ? uCartGo[cart].x : part == 4.0 ? 0.16 * sin(uTime * 2.6 + m.z * 2.0) : part > 1.0 ? uCart[cart].w : 0.0;
      if (part == 3.0) size = smoothstep(m.w, m.w + 0.14, uCartGo[cart].y);
    }
    if (way == 8.0) {
      // A stone that flies from its heap into the cart, or the other way round.
      vec4 toss = uToss[int(m.y + 0.5)];
      float f = fract(uTime * m.z + m.w), k = m.y < 0.5 ? f : 1.0 - f;
      drift = (toss.xyz + vec3(0.0, 5.0, 0.0) - aPlace * 655.34) * k + vec3(0.0, sin(f * 3.1416) * 3.6, 0.0);
      size = toss.w * smoothstep(0.0, 0.1, f) * smoothstep(1.0, 0.9, f);
    }
  }
  vec3 spun(vec3 v) { return turned(vec4(normalize(aAxis) * sin(angle * 0.5), cos(angle * 0.5)), v); }
  vec3 swing(vec3 v) { return turned(base, spun(v)); }
  vec3 world() {
    vec3 pivot = aPivot * 655.34, at = turned(base, pivot) + drift;
    // A butterfly that comes too near to the eye is folded away.
    float fold = abs(aMove.x * 32.767 - 3.0) > 0.5 ? 1.0 : smoothstep(24.0, 45.0, distance(at, cameraPosition));
    return at + fold * swing(aPlace * 655.34 - pivot + turned(aTurn, grow(position) * size));
  }
  #else
  bool rides() { return false; }
  void prepare() {}
  vec3 swing(vec3 v) { return v; }
  vec3 world() { return aPlace * 655.34 + turned(aTurn, grow(position)); }
  #endif
`
const vertex = /* glsl */ `
  ${instance}
  uniform sampler2D uPalette; uniform mat4 uSunView;
  varying vec3 vWorld, vNormal2, vRight, vUp, vShade, vLocal; varying vec2 vFace; flat varying vec3 vColor; flat varying float vKind;
  void main() {
    prepare();
    vec3 a = abs(normal), right = a.x > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), up = a.y > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    vec3 local = grow(position), corner = local + abs(grow(vec3(0.5)));
    vFace = vec2(dot(corner, right), dot(corner, up));
    vLocal = position;
    vRight = swing(turned(aTurn, right)); vUp = swing(turned(aTurn, up)); vNormal2 = swing(turned(aTurn, normal));
    vWorld = world();
    vShade = (uSunView * vec4(vWorld + vNormal2 * 0.7, 1.0)).xyz * 0.5 + 0.5;
    vColor = pow(texelFetch(uPalette, ivec2(int(aKind.x + 0.5), 0), 0).rgb, vec3(2.2));
    vKind = aKind.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`
const fragment = /* glsl */ `
  uniform vec3 uCartLamp[${CARTS}];
  precision highp sampler3D;
  uniform sampler3D uLight; uniform vec3 uGrid, uSun; uniform sampler2D uShade; uniform float uTime;
  varying vec3 vWorld, vNormal2, vRight, vUp, vShade, vLocal; varying vec2 vFace; flat varying vec3 vColor; flat varying float vKind;
  const vec3 LOW = vec3(${LOW.map((v) => v.toFixed(1)).join(', ')});
  float sunlight() {
    float lit = 0.0;
    for (int i = 0; i < 4; i++) lit += step(vShade.z - 0.0012, texture2D(uShade, vShade.xy + (vec2(i % 2, i / 2) - 0.5) / 2048.0).r);
    return lit * 0.25;
  }
  void main() {
    vec3 n = normalize(vNormal2), c = vColor;
    float wide = max(fwidth(vFace.x), fwidth(vFace.y)), detail = smoothstep(0.42, 0.10, wide), top = 0.0;
    if (vKind < 0.5) {
      // One stud on every unit: a flat square top with a bevel around it.
      vec2 p = fract(vFace) - 0.5, q = abs(p) - 0.25;
      float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.05, edge = smoothstep(0.075, 0.0, abs(d)) * detail;
      vec2 slope = q.x > q.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y));
      n = normalize(n + (vRight * slope.x + vUp * slope.y) * edge * 0.8);
      top = smoothstep(0.02, -0.02, d) * detail;
      c *= 1.0 + 0.10 * top - 0.05 * detail;
    }
    if (vKind > 4.5 && vLocal.z < -0.25) {
      // A plain face: two eyes and a smile, or two closed lids.
      vec2 p = vLocal.xy;
      p.x = abs(p.x);
      float eye = vKind > 5.5 ? max(abs(p.x - 0.17) - 0.085, abs(p.y - 0.07) - 0.018) : length((p - vec2(0.15, 0.10)) / vec2(1.0, 1.7)) - 0.05;
      float smile = vKind > 5.5 ? length(p + vec2(0.0, 0.16)) - 0.035 : max(abs(length(p - vec2(0.0, 0.03)) - 0.23) - 0.018, p.y + 0.09);
      c = mix(c, vec3(0.012), smoothstep(0.012, -0.004, min(eye, smile)));
    }
    vec4 light = texture(uLight, (vWorld + n * 3.0 - LOW) / uGrid);
    light *= light;
    for (int i = 0; i < ${CARTS}; i++) {
      vec3 d = uCartLamp[i] - vWorld;
      light.rgb += vec3(0.10, 0.26, 0.42) * max(0.25, dot(normalize(d), normalize(vNormal2) * (gl_FrontFacing ? 1.0 : -1.0))) / (1.0 + dot(d, d) * 0.035);
    }
    light.rgb *= 1.0 + 0.07 * sin(uTime * 8.3 + vWorld.x * 0.11) * sin(uTime * 5.1 + vWorld.z * 0.13); // flames are never still
    vec3 seen = c * (vec3(0.20, 0.31, 0.42) * light.a * (0.75 + 0.45 * n.y + 0.15 * n.x) * 2.6 + light.rgb * vec3(2.6, 2.75, 3.0));
    if (vKind < 1.5 || vKind > 2.5 && vKind < 3.5 || vKind > 4.5) seen += c * max(dot(n, uSun), 0.0) * sunlight() * vec3(1.15, 1.05, 0.98);
    if (vKind > 1.5 && vKind < 3.5) {
      vec2 flow = vKind < 2.5 ? vec2(vFace.x * 1.1 + vFace.y * 0.02, vFace.y * 0.10 + uTime * 0.9) : vec2(vFace.x * 0.20 - uTime * 0.12, vFace.y * 0.34);
      float streak = sin(flow.x * 5.0 + sin(flow.y * 3.0) * 1.4) * sin(flow.y * 6.0 + sin(flow.x * 2.0) * 2.0);
      seen = seen * 0.7 + c * (0.42 + 0.22 * streak) + vec3(0.25, 0.42, 0.55) * smoothstep(0.72, 1.0, streak) * 0.6;
    }
    if (vKind > 3.5 && vKind < 4.5) seen = c * (1.1 + 0.9 * abs(dot(n, normalize(cameraPosition - vWorld)))) * (0.70 + 0.45 * abs(dot(n, vec3(0.36, 0.80, 0.48)))) * (0.92 + 0.22 * sin(uTime * 0.9 + vWorld.x * 0.21 + vWorld.z * 0.13));
    seen *= mix(1.0, 0.30, smoothstep(72.0, 108.0, vWorld.y)); // the roof is lost in the dark
    float far = 1.0 - exp(-distance(cameraPosition, vWorld) * 0.0030);
    seen = mix(seen, vec3(0.018, 0.050, 0.082), far);
    gl_FragColor = vec4(1.0 - exp(-seen * 1.55), 1.0);
  }
`

// Three thin crystals from one root, in a box from -0.5 to 0.5.
function crystalShape() {
  const points = [], normals = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3()
  for (const [x, z, lean, long, wide] of [[0, 0, 0.04, 1, 0.26], [-0.22, 0.05, -0.16, 0.62, 0.17], [0.22, -0.05, 0.18, 0.50, 0.16]]) {
    const at = (i, h, w) => new THREE.Vector3(x + lean * h + Math.cos(i * Math.PI / 2) * w, h - 0.5, z + Math.sin(i * Math.PI / 2) * w)
    const face = (...corners) => {
      const [p, q, r] = corners
      n.crossVectors(b.subVectors(q, p), c.subVectors(r, p)).normalize()
      for (const corner of corners) { a.copy(corner); points.push(a.x, a.y, a.z); normals.push(n.x, n.y, n.z) }
    }
    for (let i = 0; i < 4; i++) {
      const low = [at(i, 0, wide * 0.6), at(i + 1, 0, wide * 0.6)], high = [at(i, long * 0.7, wide), at(i + 1, long * 0.7, wide)]
      face(low[1], low[0], high[0]); face(low[1], high[0], high[1]); face(high[1], high[0], at(0, long, 0))
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
}

// A cylinder with soft edges in a box from -0.5 to 0.5: heads, helmets, bottles, apples.
function roundShape() {
  const profile = [[0, -0.5], [0.36, -0.5], [0.46, -0.45], [0.5, -0.34], [0.5, 0.34], [0.46, 0.45], [0.36, 0.5], [0, 0.5]]
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 14)
}

// Flames, mist, sparks, the glow of lamps, and a small speech bubble above everybody who can be spoken to.
const FLAME = 0, MIST = 1, SPARK = 2, GLOW = 3, BUBBLE = 4, DUST = 5, LAMP = 6
const pointVertex = /* glsl */ `
  attribute vec4 aPoint; attribute float aSeed; // what it is, and for a bubble its place
  uniform float uTime, uScale, uPlace; uniform vec3 uCartLamp[${CARTS}]; varying float vWhat, vLight;
  float rnd(float k) { return fract(sin(aSeed * 91.7 + k * 37.3) * 4375.5) * 2.0 - 1.0; }
  void main() {
    vWhat = aPoint.w; vLight = 1.0;
    vec3 p = aPoint.xyz;
    float size = 3.6;
    if (vWhat == ${FLAME}.0) {
      float f = fract(uTime * 1.5 + rnd(1.0));
      p += vec3(rnd(2.0) * 0.35 * (1.0 - f) + sin(uTime * 6.0 + aSeed) * 0.12 * f, f * 2.3, rnd(3.0) * 0.35 * (1.0 - f));
      size = 1.7 * (1.0 - f * 0.75); vLight = 1.0 - f;
    } else if (vWhat == ${MIST}.0) {
      float f = fract(uTime * 0.16 + rnd(1.0));
      p += vec3(-abs(rnd(2.0)) * 3.0 - f * 4.0, f * 5.0, rnd(3.0) * 7.0);
      size = 3.5 + f * 5.0; vLight = sin(f * 3.1416) * 0.20;
    } else if (vWhat == ${SPARK}.0) {
      float f = fract(uTime * 1.9 + rnd(1.0)), on = step(-0.2, sin(uTime * 2.3) + sin(uTime * 5.9) * 0.6);
      p += vec3(rnd(2.0), 1.4 + rnd(4.0), rnd(3.0)) * f * 2.4 - vec3(0.0, f * f * 3.4, 0.0);
      size = 0.20; vLight = (1.0 - f) * on;
      if (aSeed < 0.5) { p = aPoint.xyz; size = 5.0; vLight = on * (0.35 + 0.2 * sin(uTime * 47.0)); }
    } else if (vWhat == ${DUST}.0) {
      // It floats in a box that goes with the visitor.
      vec3 home = vec3(rnd(1.0), rnd(2.0), rnd(3.0)) * 24.0 + vec3(sin(uTime * 0.21 + aSeed), uTime * 0.35 * (0.6 + 0.4 * rnd(4.0)), cos(uTime * 0.17 + aSeed)) * 2.0;
      p = cameraPosition + mod(home - cameraPosition + 24.0, 48.0) - 24.0;
      size = 0.13; vLight = (0.35 + 0.3 * sin(uTime * 0.8 + aSeed * 2.4)) * smoothstep(24.0, 14.0, distance(p, cameraPosition)) * smoothstep(3.0, 7.0, distance(p, cameraPosition));
    } else if (vWhat == ${LAMP}.0) {
      p = uCartLamp[int(aSeed + 0.5)]; size = 5.0;
    } else if (vWhat == ${BUBBLE}.0) {
      p.y += 2.3 + 0.12 * sin(uTime * 2.0 + aSeed);
      size = 1.5; vLight = step(abs(aSeed - uPlace), 0.5);
    }
    vec4 view = viewMatrix * vec4(p, 1.0);
    gl_Position = vLight > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
    if (vWhat == ${BUBBLE}.0) gl_Position.z = -0.9 * gl_Position.w; // a roof must not hide it
    gl_PointSize = max(size * uScale / -view.z, vWhat == ${BUBBLE}.0 ? 13.0 : 1.0);
  }
`
// The colours are multiplied with their share already, so light can add and mist can cover in one draw call.
const pointFragment = /* glsl */ `
  varying float vWhat, vLight;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p), soft = pow(max(0.0, 1.0 - d), 1.6) * vLight;
    vec4 c = vec4(vec3(1.0, 0.62, 0.26) * soft * 0.32, 0.0);
    if (abs(vWhat - ${FLAME}.0) < 0.5) c = vec4(mix(vec3(1.0, 0.26, 0.04), vec3(1.0, 0.82, 0.42), vLight) * soft * 2.2, 0.0);
    if (abs(vWhat - ${MIST}.0) < 0.5) c = vec4(vec3(0.62, 0.78, 0.90), 1.0) * soft;
    if (abs(vWhat - ${SPARK}.0) < 0.5) c = vec4(vec3(0.75, 0.90, 1.0) * soft * 1.6, 0.0);
    if (abs(vWhat - ${DUST}.0) < 0.5) c = vec4(vec3(0.70, 0.82, 0.95) * soft, 0.0);
    if (vWhat > ${LAMP}.0 - 0.5) c = vec4(vec3(0.20, 0.55, 1.0) * soft * 0.5, 0.0);
    if (abs(vWhat - ${BUBBLE}.0) < 0.5) {
      vec2 q = abs(p - vec2(0.0, -0.12)) - vec2(0.62, 0.36);
      float box = length(max(q, 0.0)) - 0.2, tail = max(abs(p.x) - (0.92 - p.y) * 0.5, abs(p.y - 0.66) - 0.26);
      float dots = length(vec2(abs(abs(p.x) - 0.21) - 0.21, p.y + 0.12)) - 0.11;
      c = vec4(mix(vec3(0.97), vec3(0.08, 0.13, 0.19), smoothstep(0.04, -0.04, dots)), 1.0) * smoothstep(0.05, -0.03, min(box, tail));
    }
    gl_FragColor = c;
  }
`

/** Loads at once. onReady is called when it can be drawn, onError when it cannot. */
export function createCavern({ renderer, light = false, onReady, onError }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 700), size = new THREE.Vector2()
  scene.background = new THREE.Color(0.027, 0.075, 0.12) // the colour that far things fade to
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: light ? 2 : 4, colorSpace: THREE.SRGBColorSpace })
  const uniforms = { uPalette: { value: null }, uLight: { value: null }, uGrid: { value: new THREE.Vector3() }, uSun: { value: SUN }, uShade: { value: null }, uSunView: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uScale: { value: 1 }, uPlace: { value: 0 } }
  const paint = (defines) => new THREE.ShaderMaterial({ uniforms, defines, vertexShader: vertex, fragmentShader: fragment, side: THREE.DoubleSide, toneMapped: false })
  const still = paint({}), moving = paint({ MOVES: 1 })
  const garbage = [target, still, moving], from = new THREE.Vector3(), goal = new THREE.Vector3(), spot = new THREE.Vector3(), seat = new THREE.Vector3()
  const now = { place: null, person: null, turn: 0, tilt: 0, t: 1, time: 1 }
  let gone = false, ready = false, carts = null, route = null, way = null

  function build(buffer) {
    const [blocks, crystals, rounds, movers, colours, x, y, z, rails] = new Uint32Array(buffer, 0, 9), grid = [x, y, z], resting = blocks + crystals, count = resting + rounds + movers
    let at = 36
    const take = (Type, length) => { const part = new Type(buffer.slice(at, at + length * Type.BYTES_PER_ELEMENT)); at += part.byteLength; return part }
    const texture = (Kind, ...of) => { const made = new Kind(...of); made.needsUpdate = true; garbage.push(made); return made }
    uniforms.uPalette.value = texture(THREE.DataTexture, take(Uint8Array, colours * 4), colours, 1)
    const places = take(Int16Array, count * 3), sizes = take(Int16Array, count * 3), turns = take(Int16Array, count * 4), kinds = take(Uint8Array, count * 2)
    const pivots = take(Int16Array, (rounds + movers) * 3), axes = take(Int16Array, (rounds + movers) * 3), moves = take(Int16Array, (rounds + movers) * 4)
    carts = createCarts(Float32Array.from(take(Int16Array, rails * 3), (v) => v / 50))
    Object.assign(uniforms, carts.uniforms)
    route = createRoutes({ places, sizes, turns, kinds, count: blocks })
    // Two bytes are not a multiple of four, so the last part is copied from where the others end.
    const light = texture(THREE.Data3DTexture, take(Uint8Array, grid[0] * grid[1] * grid[2] * 4).map((v) => v * 4), ...grid)
    light.minFilter = light.magFilter = THREE.LinearFilter
    uniforms.uLight.value = light
    uniforms.uGrid.value.set(...grid).multiplyScalar(CELL)
    const add = (shape, first, amount) => {
      const geometry = new THREE.InstancedBufferGeometry(), moved = first >= resting
      const part = (array, items, normalized, start = first) => new THREE.InstancedBufferAttribute(array.slice(start * items, (start + amount) * items), items, normalized)
      geometry.setIndex(shape.index)
      for (const name of ['position', 'normal']) geometry.setAttribute(name, shape.getAttribute(name))
      geometry.setAttribute('aPlace', part(places, 3, true))
      geometry.setAttribute('aSize', part(sizes, 3, true))
      geometry.setAttribute('aTurn', part(turns, 4, true))
      geometry.setAttribute('aKind', part(kinds, 2, false))
      if (moved) {
        geometry.setAttribute('aPivot', part(pivots, 3, true, first - resting))
        geometry.setAttribute('aAxis', part(axes, 3, true, first - resting))
        geometry.setAttribute('aMove', part(moves, 4, true, first - resting))
      }
      geometry.instanceCount = amount
      const mesh = new THREE.Mesh(geometry, moved ? moving : still)
      mesh.frustumCulled = false
      scene.add(mesh)
      garbage.push(geometry)
    }
    add(new THREE.BoxGeometry(), 0, blocks)
    add(crystalShape(), blocks, crystals)
    add(roundShape(), resting, rounds)
    add(new THREE.BoxGeometry(), resting + rounds, movers)

    const points = [], seeds = [], point = (where, what, seed) => { points.push(...where, what); seeds.push(seed) }
    for (const flame of FLAMES) { point(flame, GLOW, 0); for (let i = 0; i < 12; i++) point(flame, FLAME, i) }
    for (const fall of FALLS) for (let i = 0; i < 34; i++) point(fall, MIST, i)
    for (let i = 0; i < 22; i++) point(WELDING, SPARK, i)
    for (let i = 0; i < 150; i++) point([0, 0, 0], DUST, i)
    for (let i = 0; i < CARTS; i++) point([0, 0, 0], LAMP, i)
    for (const { head, place } of PEOPLE) point(head.toArray(), BUBBLE, place)
    // The warm things that glow are the lamps.
    const lamps = [], palette = uniforms.uPalette.value.image.data
    for (let i = 0; i < count; i++) {
      if (kinds[i * 2 + 1] !== 4 || palette[kinds[i * 2] * 4] < 200) continue
      const lamp = new THREE.Vector3().fromArray(places, i * 3).divideScalar(50)
      if (lamps.every((other) => other.distanceTo(lamp) > 3)) { lamps.push(lamp); point(lamp.toArray(), GLOW, 0) }
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(seeds.flatMap(() => [0, 0, 0]), 3))
    geometry.setAttribute('aPoint', new THREE.Float32BufferAttribute(points, 4)).setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1))
    const glow = new THREE.Points(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: pointVertex, fragmentShader: pointFragment, depthWrite: false, toneMapped: false,
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))
    glow.frustumCulled = false
    glow.name = 'glow'
    scene.add(glow)
    garbage.push(geometry, glow.material)
  }

  // The light does not move, so its shadows are drawn once.
  function drawShade() {
    const view = new THREE.OrthographicCamera(-235, 235, 175, -175, 1, 700)
    view.position.copy(SUN).normalize().multiplyScalar(330).add(HALL)
    view.lookAt(HALL)
    view.updateMatrixWorld()
    uniforms.uSunView.value.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
    const wide = light ? 1024 : 2048, shade = new THREE.WebGLRenderTarget(wide, wide, { depthTexture: new THREE.DepthTexture(wide, wide, THREE.UnsignedIntType) })
    const cast = (defines) => new THREE.ShaderMaterial({ uniforms, defines, side: THREE.DoubleSide, vertexShader: `${instance} void main() {
      prepare(); vec3 s = aSize * 655.34; gl_Position = max(s.x, max(s.y, s.z)) > ${SHELL.toFixed(1)} || aKind.y > 1.5 && aKind.y < 4.5 || rides() ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(world(), 1.0); }`,
      fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' })
    const before = renderer.getRenderTarget(), casts = new Map([[still, cast({})], [moving, cast({ MOVES: 1 })]]), solids = scene.children.filter((mesh) => mesh.name !== 'glow')
    scene.getObjectByName('glow').visible = false
    for (const mesh of solids) mesh.material = casts.get(mesh.material)
    renderer.setRenderTarget(shade)
    renderer.render(scene, view)
    renderer.setRenderTarget(before)
    scene.getObjectByName('glow').visible = true
    for (const [material, shadow] of casts) {
      for (const mesh of solids) if (mesh.material === shadow) mesh.material = material
      shadow.dispose()
    }
    uniforms.uShade.value = shade.depthTexture
    garbage.push(shade)
  }

  unzip(file).then((buffer) => {
    if (gone) return
    build(buffer)
    drawShade()
    ready = true
    onReady()
  }).catch((error) => { if (!gone) onError(error) })

  return {
    texture: target.texture,
    ready: () => ready,
    // The person under a point of the screen (-1..1), as their number in this place, or null. Far people are easier to meet than they look.
    meet(x, y) {
      let found = null, best = 1
      for (const person of PEOPLE) {
        if (person.place !== now.place) continue
        spot.copy(person.head).setY(person.head.y + 0.3).project(camera)
        const reach = Math.max(light ? 0.07 : 0.045, 2.6 / camera.position.distanceTo(person.head) / Math.tan(camera.fov * Math.PI / 360))
        const away = spot.z < 1 ? Math.hypot((spot.x - x) * camera.aspect, (spot.y - y) * 0.7) / reach : 9
        if (away < best) { best = away; found = person }
      }
      return found?.index ?? null
    },
    // look: how far the visitor has turned and tilted their head, in radians. person: who they talk to, a number in this place, or null.
    // centre: middle of the free space, -1..1 on the screen.
    render({ place, person, look, centre, time, delta, band }) {
      const jump = now.place === null || delta > 1, fixed = person === null ? VIEWS[place] : PEOPLE.find((one) => one.place === place && one.index === person).view
      if (place !== now.place || person !== now.person) {
        if (fixed) goal.copy(fixed.eye)
        else carts.station(goal)
        way = route(jump ? goal : camera.position, goal)
        Object.assign(now, { time: 1.3 + way.length / PACE, place, person, t: jump ? 1 : 0 })
        if (!fixed) now.cart = carts.board(time, jump ? 0 : now.time)
      }
      carts.update(time)
      const view = fixed ?? carts.seat(now.cart, seat)
      now.t = Math.min(1, now.t + delta / now.time)
      const k = now.t * now.t * (3 - 2 * now.t), ease = jump ? 1 : 1 - Math.exp(-delta * (now.t < 1 ? 3.2 : 7))
      if (now.t < 1) way.at(k, camera.position)
      else camera.position.copy(view.eye)
      let aim = view.turn + look.turn, up = view.tilt + look.tilt
      if (now.t < 0.7 && way.length > 60) {
        // On a long way the visitor looks ahead, and turns to the new place in good time.
        const ahead = towards(camera.position, way.at(k + 25 / way.length, from))
        aim = ahead.turn
        up = ahead.tilt * 0.5 - 0.1
      }
      now.turn += Math.atan2(Math.sin(aim - now.turn), Math.cos(aim - now.turn)) * ease
      now.tilt += (up - now.tilt) * ease
      const sway = jump ? 0 : person === null ? 1 : 0.4
      camera.rotation.set(now.tilt + 0.010 * sway * Math.sin(time * 0.31), now.turn + 0.035 * sway * Math.sin(time * 0.17), 0, 'YXZ')
      renderer.getDrawingBufferSize(size)
      camera.aspect = size.x / size.y
      const share = band ? Math.min(1, band[1]) - Math.max(0, band[0]) : 1
      if (light) size.multiplyScalar(Math.min(1, Math.sqrt(LIGHT_PIXELS / (size.x * size.y * share)))).round()
      target.setSize(size.x, size.y)
      // Only the part between the texts is drawn.
      target.scissorTest = Boolean(band)
      if (band) target.scissor.set(0, Math.floor(Math.max(0, band[0]) * size.y), size.x, Math.ceil(share * size.y) + 1)
      camera.fov = Math.min(100, Math.max(FOV, Math.atan(Math.tan(ACROSS * Math.PI / 360) / camera.aspect) * 360 / Math.PI))
      camera.updateProjectionMatrix()
      camera.projectionMatrix.elements[8] = -centre.x
      camera.projectionMatrix.elements[9] = -centre.y
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      uniforms.uTime.value = time
      uniforms.uPlace.value = now.t < 1 ? -1 : place // nobody can be spoken to on the way
      uniforms.uScale.value = size.y * camera.projectionMatrix.elements[5] / 2
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
    },
    dispose() { gone = true; for (const item of garbage) item.dispose() },
  }
}
