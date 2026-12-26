// The main cave of the game, built from its own blocks (assets/stoneks/cave.bin, made by a tool from the owner's export). Two draw
// calls: boxes and crystals. Studs are drawn by the shader. It is seen by its own camera and ends up as a picture behind the glass.
import * as THREE from 'three'
import file from '../assets/stoneks/cave.bin?url'
import { unzip } from './unzip.js'

const CELL = 5, LOW = [138, -5, -178] // the grid of the light, as in the tool
const SHELL = 100 // blocks longer than this are the outer walls: they cast no shadow, so that light comes in
const SUN = new THREE.Vector3(-0.558, 0.728, -0.399)
const HALL = new THREE.Vector3(312, 40, 10)
const FOV = 62, TRAVEL = 3.2 // seconds from one place to the next
// Where the visitor stands and what they look at: the cave, the market, the Old Man's house.
const VIEWS = [
  { eye: [158, 40, 88], at: [330, 26, -28] },
  { eye: [450, 35, -108], at: [396, 8, -52] },
  { eye: [412, 57, 66], at: [472, 49, 42] },
].map(({ eye, at }) => {
  const from = new THREE.Vector3(...eye), way = new THREE.Vector3(...at).sub(from).normalize()
  return { eye: from, turn: Math.atan2(-way.x, -way.z), tilt: Math.asin(way.y) }
})

const turned = 'vec3 turned(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }'
const instance = `
  attribute vec3 aPlace, aSize; attribute vec4 aTurn; attribute vec2 aKind; ${turned}
  vec3 grow(vec3 p) { return p * aSize * 655.34; } // from -1..1 to 1/50 of a stud
  vec3 world() { return aPlace * 655.34 + turned(aTurn, grow(position)); }
`
const vertex = /* glsl */ `
  ${instance}
  uniform sampler2D uPalette; uniform mat4 uSunView;
  varying vec3 vWorld, vNormal2, vRight, vUp, vShade; varying vec2 vFace; flat varying vec3 vColor; flat varying float vKind;
  void main() {
    vec3 a = abs(normal), right = a.x > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), up = a.y > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    vec3 local = grow(position), corner = local + abs(grow(vec3(0.5)));
    vFace = vec2(dot(corner, right), dot(corner, up));
    vRight = turned(aTurn, right); vUp = turned(aTurn, up); vNormal2 = turned(aTurn, normal);
    vWorld = world();
    vShade = (uSunView * vec4(vWorld + vNormal2 * 0.7, 1.0)).xyz * 0.5 + 0.5;
    vColor = pow(texelFetch(uPalette, ivec2(int(aKind.x + 0.5), 0), 0).rgb, vec3(2.2));
    vKind = aKind.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`
const fragment = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uLight; uniform vec3 uGrid, uSun; uniform sampler2D uShade; uniform float uTime;
  varying vec3 vWorld, vNormal2, vRight, vUp, vShade; varying vec2 vFace; flat varying vec3 vColor; flat varying float vKind;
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
    vec4 light = texture(uLight, (vWorld + n * 3.0 - LOW) / uGrid);
    light *= light;
    vec3 seen = c * (vec3(0.20, 0.31, 0.42) * light.a * (0.75 + 0.45 * n.y + 0.15 * n.x) * 2.1 + light.rgb * 2.4);
    if (vKind < 1.5 || vKind > 2.5) seen += c * max(dot(n, uSun), 0.0) * sunlight() * vec3(1.15, 1.05, 0.98);
    if (vKind > 1.5 && vKind < 3.5) {
      vec2 flow = vKind < 2.5 ? vec2(vFace.x * 1.1 + vFace.y * 0.02, vFace.y * 0.10 + uTime * 0.9) : vec2(vFace.x * 0.20 - uTime * 0.12, vFace.y * 0.34);
      float streak = sin(flow.x * 5.0 + sin(flow.y * 3.0) * 1.4) * sin(flow.y * 6.0 + sin(flow.x * 2.0) * 2.0);
      seen = seen * 0.7 + c * (0.42 + 0.22 * streak) + vec3(0.25, 0.42, 0.55) * smoothstep(0.72, 1.0, streak) * 0.6;
    }
    if (vKind > 3.5) seen = c * (1.1 + 0.9 * abs(dot(n, normalize(cameraPosition - vWorld))));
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

/** Loads at once. onReady is called when it can be drawn, onError when it cannot. */
export function createCavern({ renderer, onReady, onError }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 700), size = new THREE.Vector2()
  scene.background = new THREE.Color(0.027, 0.075, 0.12) // the colour that far things fade to
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: THREE.SRGBColorSpace })
  const uniforms = { uPalette: { value: null }, uLight: { value: null }, uGrid: { value: new THREE.Vector3() }, uSun: { value: SUN }, uShade: { value: null }, uSunView: { value: new THREE.Matrix4() }, uTime: { value: 0 } }
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment, side: THREE.DoubleSide, toneMapped: false })
  const garbage = [target, material], from = new THREE.Vector3(), goal = new THREE.Vector3()
  const now = { place: null, turn: 0, tilt: 0, t: 1 }
  let gone = false, ready = false

  function build(buffer) {
    const [blocks, crystals, colours, ...grid] = new Uint32Array(buffer, 0, 6), count = blocks + crystals
    let at = 24
    const take = (Type, length) => { const part = new Type(buffer.slice(at, at + length * Type.BYTES_PER_ELEMENT)); at += part.byteLength; return part }
    const texture = (Kind, ...of) => { const made = new Kind(...of); made.needsUpdate = true; garbage.push(made); return made }
    uniforms.uPalette.value = texture(THREE.DataTexture, take(Uint8Array, colours * 4), colours, 1)
    const places = take(Int16Array, count * 3), sizes = take(Int16Array, count * 3), turns = take(Int16Array, count * 4), kinds = take(Uint8Array, count * 2)
    // Two bytes are not a multiple of four, so the last part is copied from where the others end.
    const light = texture(THREE.Data3DTexture, take(Uint8Array, grid[0] * grid[1] * grid[2] * 4).map((v) => v * 4), ...grid)
    light.minFilter = light.magFilter = THREE.LinearFilter
    uniforms.uLight.value = light
    uniforms.uGrid.value.set(...grid).multiplyScalar(CELL)
    const add = (shape, first, amount) => {
      const geometry = new THREE.InstancedBufferGeometry(), part = (array, items, normalized) => new THREE.InstancedBufferAttribute(array.slice(first * items, (first + amount) * items), items, normalized)
      geometry.setIndex(shape.index)
      for (const name of ['position', 'normal']) geometry.setAttribute(name, shape.getAttribute(name))
      geometry.setAttribute('aPlace', part(places, 3, true))
      geometry.setAttribute('aSize', part(sizes, 3, true))
      geometry.setAttribute('aTurn', part(turns, 4, true))
      geometry.setAttribute('aKind', part(kinds, 2, false))
      geometry.instanceCount = amount
      const mesh = new THREE.Mesh(geometry, material)
      mesh.frustumCulled = false
      scene.add(mesh)
      garbage.push(geometry)
    }
    add(new THREE.BoxGeometry(), 0, blocks)
    add(crystalShape(), blocks, crystals)
  }

  // The light does not move, so its shadows are drawn once.
  function drawShade() {
    const view = new THREE.OrthographicCamera(-235, 235, 175, -175, 1, 700)
    view.position.copy(SUN).normalize().multiplyScalar(330).add(HALL)
    view.lookAt(HALL)
    view.updateMatrixWorld()
    uniforms.uSunView.value.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
    const shade = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) })
    scene.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `${instance} void main() {
      vec3 s = aSize * 655.34; gl_Position = max(s.x, max(s.y, s.z)) > ${SHELL.toFixed(1)} || aKind.y > 1.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(world(), 1.0); }`,
      fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' })
    const before = renderer.getRenderTarget()
    renderer.setRenderTarget(shade)
    renderer.render(scene, view)
    renderer.setRenderTarget(before)
    scene.overrideMaterial.dispose()
    scene.overrideMaterial = null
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
    // look: how far the visitor has turned and tilted their head, in radians. centre: middle of the free space, -1..1 on the screen.
    render({ place, look, centre, time, delta }) {
      const view = VIEWS[place], jump = now.place === null || delta > 1
      if (place !== now.place) {
        from.copy(camera.position)
        Object.assign(now, { place, t: jump ? 1 : 0 })
      }
      now.t = Math.min(1, now.t + delta / TRAVEL)
      const k = now.t * now.t * now.t * (now.t * (now.t * 6 - 15) + 10), ease = jump ? 1 : 1 - Math.exp(-delta * (now.t < 1 ? 2.2 : 7))
      camera.position.lerpVectors(from, goal.copy(view.eye), k)
      camera.position.y += 26 * Math.sin(Math.PI * k) * (now.t < 1 ? 1 : 0)
      const aim = view.turn + look.turn, apart = Math.atan2(Math.sin(aim - now.turn), Math.cos(aim - now.turn))
      now.turn += apart * ease
      now.tilt += (view.tilt + look.tilt - now.tilt) * ease
      const sway = jump ? 0 : 1
      camera.rotation.set(now.tilt + 0.010 * sway * Math.sin(time * 0.31), now.turn + 0.035 * sway * Math.sin(time * 0.17), 0, 'YXZ')
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x, size.y)
      camera.aspect = size.x / size.y
      camera.updateProjectionMatrix()
      camera.projectionMatrix.elements[8] = -centre.x
      camera.projectionMatrix.elements[9] = -centre.y
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      uniforms.uTime.value = time
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
    },
    dispose() { gone = true; for (const item of garbage) item.dispose() },
  }
}
