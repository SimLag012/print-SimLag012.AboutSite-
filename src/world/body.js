// The person of MetaShape: a body in light porcelain, like a medical scan, that takes its shape from sex, height, weight and body fat.
// The model is loaded when a visitor comes close. Until then, and if that fails, the soft glass volume stands in for it.
import * as THREE from 'three'
import female from '../assets/body/body-f.bin?url'
import male from '../assets/body/body-m.bin?url'
import { bodyFor } from '../data/body-map.js'
import { studioGlsl } from './studio.js'
import { unzip } from './unzip.js'

const FILES = { female, male }
const PORCELAIN = [1.06, 0.98, 0.94], CLOTHING = [0.66, 0.53, 0.52]
const SCAN = 1.5 // seconds
const UNIT = 0.92, FEET = -0.86 // size of a metre in the scene, top of the glass plinth

const vertexShader = /* glsl */ `
  #include <common>
  #include <color_pars_vertex>
  #include <morphtarget_pars_vertex>
  varying vec3 vPos, vTurned; varying float vUp;
  void main() {
    #include <color_vertex>
    #include <morphinstance_vertex>
    #include <beginnormal_vertex>
    #include <morphnormal_vertex>
    #include <begin_vertex>
    #include <morphtarget_vertex>
    vec4 at = modelMatrix * vec4(transformed, 1.0);
    vPos = at.xyz; vUp = (at.y - ${FEET.toFixed(3)}) / 1.9;
    vTurned = mat3(modelMatrix) * objectNormal;
    gl_Position = projectionMatrix * viewMatrix * at;
  }
`
const fragmentShader = /* glsl */ `
  #include <common>
  #include <color_pars_fragment>
  uniform float uShown, uScan; uniform vec3 uClay; varying vec3 vPos, vTurned; varying float vUp;
  ${studioGlsl}
  float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main() {
    // It rises out of the plinth, with a soft edge.
    if (uShown * 1.25 - vUp < 0.18 * grain(gl_FragCoord.xy)) discard;
    vec3 n = normalize(vTurned), rd = normalize(vPos - cameraPosition), d = toRig(n);
    float facing = max(dot(-rd, n), 0.0), edge = pow(1.0 - facing, 2.6);
    // Wide soft lamps keep the face calm.
    float key = 0.5 + 0.5 * dot(d, normalize(vec3(-0.55, 0.60, 0.58))), back = 0.5 + 0.5 * dot(d, normalize(vec3(0.85, 0.25, -0.45)));
    // The vertex colour is the soft shadow of the model.
    vec3 c = uClay * vColor.r * uFill * (0.34 + 0.66 * key * key + 0.14 * back * back * back);
    // At its outline the porcelain is thin, and the room shines through.
    c = mix(c, backdrop(vPos, rd) * 0.94 + vec3(0.05, 0.035, 0.03), edge * 0.62);
    c += studio(vPos, reflect(rd, n), 0.7) * 0.05;
    // A line of light passes over it when its measures change.
    float line = (vUp - uScan * 1.15) / 0.012;
    c += vec3(0.34, 0.12, 0.13) * exp(-line * line) * step(0.001, uScan);
    gl_FragColor = vec4(encode(c), 1.0);
  }
`

/** onReady is called when the first person can be shown. */
export function createBody({ studio, reducedMotion, onReady, onChange }) {
  const object = new THREE.Group(), shared = { ...studio, uShown: { value: 0 }, uScan: { value: 0 } }
  const make = (clay) => new THREE.ShaderMaterial({
    uniforms: { ...shared, uClay: { value: new THREE.Vector3(...clay) } }, vertexShader, fragmentShader, vertexColors: true, toneMapped: false })
  const materials = { body: make(PORCELAIN), clothing: make(CLOTHING) }
  const people = new Map() // sex -> { scene, meshes }, or null while it loads and when it fails
  let standing = null, disposed = false, size = 1, turn = 0, measures = ''

  async function load(sex) {
    people.set(sex, null)
    try {
      const [{ GLTFLoader }, file] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), unzip(FILES[sex])])
      const { scene } = await new GLTFLoader().parseAsync(file, '')
      const meshes = scene.getObjectsByProperty('isMesh', true)
      for (const mesh of meshes) {
        const { name } = mesh.material
        mesh.material.dispose()
        mesh.material = /cloth/i.test(name) ? materials.clothing : materials.body
        mesh.frustumCulled = false
      }
      if (disposed) return meshes.forEach(({ geometry }) => geometry.dispose())
      people.set(sex, { scene, meshes })
      onReady()
      onChange()
    } catch (error) {
      console.warn('The body could not be loaded, so the glass volume stays.', error)
    }
  }

  return {
    object,
    // 1 while a person stands there. The glass turns from a volume into the plinth with it.
    shown: () => shared.uShown.value,
    // person: sex, age, height, weight, fat in percent, turn in radians. share: 0 when the glass is another project's.
    update({ person, near, share, delta, time }) {
      if (near && !people.has(person.sex)) load(person.sex)
      const wanted = people.get(person.sex) ?? standing, { uShown, uScan } = shared
      const goal = wanted && wanted === standing ? share : 0
      uShown.value = reducedMotion ? goal : goal > uShown.value ? Math.min(goal, uShown.value + delta / 1.3) : Math.max(goal, uShown.value - delta / 0.5)
      if (wanted !== standing && uShown.value === 0) {
        if (standing) object.remove(standing.scene)
        standing = wanted
        object.add(standing.scene)
        size = 0
        if (reducedMotion) uShown.value = share
      }
      object.visible = Boolean(standing) && uShown.value > 0
      if (!object.visible) return
      const k = size && !reducedMotion ? 1 - Math.exp(-delta * 5) : 1, { weights, scale } = bodyFor(person)
      for (const { morphTargetInfluences: now } of standing.meshes) weights.forEach((weight, i) => { now[i] += (weight - now[i]) * k })
      const next = [person.sex, person.height, Math.round(person.weight)].join()
      if (next !== measures && uScan.value === 0 && !reducedMotion) uScan.value = 0.001
      measures = next
      if (uScan.value > 0) uScan.value = uScan.value < 1 ? uScan.value + delta / SCAN : 0
      size += (scale - size) * k
      turn += (person.turn - turn) * (reducedMotion ? 1 : 1 - Math.exp(-delta * 6))
      object.scale.setScalar(size * UNIT)
      object.position.y = FEET
      object.rotation.y = -0.28 + turn + (reducedMotion ? 0 : 0.05 * Math.sin(time * 0.35))
    },
    dispose() {
      disposed = true
      for (const one of people.values()) one?.meshes.forEach(({ geometry }) => geometry.dispose())
      for (const material of Object.values(materials)) material.dispose()
    },
  }
}
