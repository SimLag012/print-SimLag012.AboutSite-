// The light that leaves the crystal: it rises, splits into seven, falls around the room as a ring and fades. Slow, and never a flash.
import * as THREE from 'three'
import { COLS } from './glass/forms.js'
import { topOf } from './glass/pick.js'
import { LIGHT } from './pace.js'
import { FLOOR } from './studio.js'

const STEPS = 48, TOP = 1.3, RADIUS = 2.1, RING = 96
const f = (v) => v.toFixed(3)
const tip = topOf('crystal', 3, new THREE.Vector3()) // of the tallest one

// The light keeps low where the page has text.
const dimGlsl = /* glsl */ `
  uniform vec4 uCaveWindow; varying vec2 vScreen;
  float beside() { return mix(0.06, 1.0, smoothstep(1.12, 0.84, length((vScreen - uCaveWindow.xy) / uCaveWindow.zw))); }
`

const beamVertex = /* glsl */ `
  attribute vec3 aBeam; // along 0..1, side -1..1, 0 the beam that rises or 1..${COLS} the ones that fall
  uniform float uAge; varying vec2 vAt, vScreen; varying float vBeam;
  vec3 path(float u) {
    if (aBeam.z < 0.5) return vec3(${f(tip.x)}, mix(${f(tip.y - 0.5)}, ${f(TOP)}, u), ${f(tip.z)});
    float turn = (aBeam.z - 0.5) * ${f(Math.PI * 2 / COLS)};
    return vec3(cos(turn) * ${f(RADIUS)} * u, mix(${f(TOP)}, ${f(FLOOR)}, u * u) + 0.55 * u * (1.0 - u), sin(turn) * ${f(RADIUS)} * u);
  }
  void main() {
    vec3 at = path(aBeam.x), along = path(aBeam.x + 0.01) - path(aBeam.x - 0.01);
    vAt = aBeam.xy; vBeam = aBeam.z;
    at += normalize(cross(along, at - cameraPosition)) * aBeam.y * (aBeam.z < 0.5 ? 0.16 : 0.10);
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    vScreen = gl_Position.xy / gl_Position.w * 0.5 + 0.5;
  }
`
const beamFragment = /* glsl */ `
  ${dimGlsl}
  uniform float uAge, uShare; varying vec2 vAt; varying float vBeam;
  void main() {
    float rise = smoothstep(0.0, ${f(LIGHT.split)}, uAge), fall = smoothstep(${f(LIGHT.split - 0.2)}, ${f(LIGHT.land)}, uAge);
    float across = exp(-vAt.y * vAt.y * 9.0) + 1.1 * exp(-vAt.y * vAt.y * 130.0), shown;
    if (vBeam < 0.5) shown = smoothstep(rise, rise - 0.25, vAt.x) * (1.0 - smoothstep(${f(LIGHT.split)}, ${f(LIGHT.land)}, uAge));
    else shown = step(0.001, fall) * smoothstep(fall * 1.12, fall * 1.12 - 0.12, vAt.x) * smoothstep(fall - 0.75, fall, vAt.x + 0.05) * (1.0 - smoothstep(${f(LIGHT.land)}, ${f(LIGHT.land + 0.9)}, uAge));
    gl_FragColor = vec4(vec3(0.10, 0.52, 0.86) * across * smoothstep(1.0, 0.8, abs(vAt.y)) * shown * uShare * beside(), 1.0);
  }
`
const ringVertex = `varying vec2 vAt, vScreen; void main() { vAt = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); vScreen = gl_Position.xy / gl_Position.w * 0.5 + 0.5; }`
const ringFragment = /* glsl */ `
  ${dimGlsl}
  uniform float uAge, uShare; varying vec2 vAt;
  void main() {
    // It spreads along the floor from the seven places where the beams land, and stands for a moment.
    float gap = abs(fract(vAt.x * ${f(COLS)}) - 0.5) * 2.0, spread = smoothstep(${f(LIGHT.land - 0.3)}, ${f(LIGHT.land + 0.9)}, uAge) * 1.3;
    float on = smoothstep(gap - 0.3, gap, spread) * smoothstep(${f(LIGHT.land - 0.3)}, ${f(LIGHT.land + 0.2)}, uAge) * (1.0 - smoothstep(${f(LIGHT.wake)}, ${f(LIGHT.wake + 1.6)}, uAge));
    float up = pow(max(1.0 - vAt.y, 0.0), 2.4) * (0.30 + 0.05 * sin(vAt.x * 88.0 + uAge * 1.3)) + 0.7 * exp(-vAt.y * 60.0);
    gl_FragColor = vec4(vec3(0.06, 0.36, 0.60) * up * on * uShare * beside(), 1.0);
  }
`

export function createLight({ uAge }, { uCaveWindow }) {
  const beams = [], index = []
  for (let beam = 0; beam <= COLS; beam++) for (let i = 0; i <= STEPS; i++) {
    const at = beams.length / 3
    beams.push(i / STEPS, -1, beam, i / STEPS, 1, beam)
    if (i < STEPS) index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2)
  }
  const strips = new THREE.BufferGeometry()
  strips.setIndex(index)
  strips.setAttribute('aBeam', new THREE.Float32BufferAttribute(beams, 3))
  strips.setAttribute('position', new THREE.Float32BufferAttribute(beams, 3))
  // uv.x starts where the cylinder does, on +z, and the beams are counted from +x, so the wall is turned to meet them.
  const wall = new THREE.CylinderGeometry(RADIUS, RADIUS, 1.1, RING, 1, true)
  wall.rotateY(Math.PI / 2)
  wall.translate(0, FLOOR + 0.55, 0)

  const uniforms = { uAge, uCaveWindow, uShare: { value: 0 } }
  const add = { uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }
  const object = new THREE.Group()
  const parts = [[strips, beamVertex, beamFragment], [wall, ringVertex, ringFragment]].map(([geometry, vertexShader, fragmentShader]) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ ...add, vertexShader, fragmentShader }))
    mesh.frustumCulled = false
    mesh.renderOrder = 3
    object.add(mesh)
    return mesh
  })
  object.visible = false
  return {
    object,
    // share: 0 when the glass is another project's.
    update(share) {
      uniforms.uShare.value = share
      object.visible = share > 0 && uAge.value > 0 && uAge.value < LIGHT.awake
    },
    dispose() { for (const { geometry, material } of parts) { geometry.dispose(); material.dispose() } },
  }
}
