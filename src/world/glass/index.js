// The glass sculpture. prepare() draws what the final pass needs: the caustic on the floor and the layers behind the front one.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { FORMS, formOf, ROWS } from './forms.js'
import { createMaterials } from './material.js'
import { createCellGeometry } from './mesh.js'
import { createString } from './pointer.js'
import { createShots } from './shots.js'

const LAYERS = { high: 3, medium: 2, low: 1 }
const HOLD = 0.2 // share of the way to the next stop during which a form rests
const SHOT = { high: 0.78, border: 0.035, aspect: 1.6 } // half height of a screenshot on its pane, clear glass around it
// Glass of a pane that has no screenshot.
const WASH = { homelab: [0.34, 0.62, 0.52], 'urban-analyzer': [0.10, 0.40, 0.80], stoneks: [0.40, 0.13, 0.84] }
const PLAIN = [0.56, 0.42, 0.92]
const CUT = { stoneks: 0.45 } // cut like a stone
const clamp = (v) => Math.min(Math.max(v, 0), 1)
const ease = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x) }
const mix = (a, b, t) => a + (b - a) * t
const quadVertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

export function createGlass({ renderer, projects, quality, reducedMotion, studio, onChange }) {
  const n = projects.length
  const stops = projects.map(({ slug }, i) => ({ slug, progress: 0.18 + (i + 0.5) / n * 0.57 }))
  const keys = [{ at: 0.04, form: 'ribbon' }, ...stops.map(({ slug, progress }) => ({ at: progress, form: formOf(slug) })), { at: 0.84, form: 'sheets' }, { at: 0.98, form: 'ribbon' }]
  const pair = (Type) => ({ value: [new Type(), new Type()] })
  const uniforms = {
    ...studio, uTime: { value: 0 }, uHover: { value: 0 }, uForm: { value: [0, 0] }, uMorph: { value: 0 },
    uPlan: pair(THREE.Vector4), uCut: pair(THREE.Vector4), uOpen: pair(THREE.Vector2), uLook: pair(THREE.Vector4),
    uPull: { value: new THREE.Vector4() }, uSlide: { value: new Float32Array(ROWS) }, uPane: { value: 1 },
    uShot: { value: null }, uShotSize: { value: new THREE.Vector2(1, 1) }, uShotOn: { value: 0 }, uPlain: { value: 0 }, uWash: { value: new THREE.Color() },
    uFront: { value: null }, uBehind: { value: null }, uPeel: { value: 0 }, uCentre: { value: 5 }, uPixel: { value: new THREE.Vector2() },
    uViewProjection: { value: new THREE.Matrix4() },
  }
  const materials = createMaterials(uniforms, quality)
  const geometry = createCellGeometry(quality)
  const mesh = new THREE.Mesh(geometry, materials.glass)
  mesh.frustumCulled = false
  const inner = new THREE.Scene()
  const half = (options) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, ...options })
  const nearest = { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }
  const fronts = Array.from({ length: LAYERS[quality] - 1 }, () => half(nearest))
  const behind = Array.from({ length: LAYERS[quality] > 1 ? 2 : 0 }, () => half({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }))
  const prints = Array.from({ length: 2 }, () => half({ depthBuffer: false }))
  prints.forEach((t) => t.setSize(256, 160))
  const blur = new THREE.ShaderMaterial({ vertexShader: quadVertex, uniforms: { uMap: { value: null }, uStep: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep; void main() { vec4 c = vec4(0.0); float t = 0.0;
      for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 26.0); c += w * texture2D(uMap, vUv + float(i) * uStep); t += w; } gl_FragColor = c / t; }` })
  const copy = new THREE.ShaderMaterial({ vertexShader: quadVertex, uniforms: { uMap: { value: null } }, depthTest: false, depthWrite: false,
    fragmentShader: 'varying vec2 vUv; uniform sampler2D uMap; void main() { gl_FragColor = texture2D(uMap, vUv); }' })
  const nothing = new THREE.DataTexture(new Uint8Array(4), 1, 1)
  nothing.needsUpdate = true
  const quad = new FullScreenQuad()
  const centre = new THREE.Vector3(), sphere = new THREE.Sphere(centre, 1.25)
  const black = new THREE.Color(0), before = new THREE.Color()
  const string = createString(uniforms.uPull.value), shots = createShots(renderer, projects, onChange)
  const slide = uniforms.uSlide.value, box = new THREE.Box3(), hit = new THREE.Vector3()
  let hover = 0, hoverGoal = 0, slab = -1, place = 0
  const focus = { slug: null, t: 0, shown: 0 }

  // The slab of the rack under the pointer, or -1.
  const slabAt = (ray) => {
    const { plan: [x, z, y], cut: [, , gap] } = FORMS.rack
    let found = -1, nearest = Infinity
    for (let i = 0; i < ROWS; i++) {
      const middle = (i - (ROWS - 1) / 2) * gap
      box.min.set(-x, middle - y / 2, -z); box.max.set(x, middle + y / 2, z)
      const far = ray.intersectBox(box, hit) ? hit.distanceTo(ray.origin) : Infinity
      if (far < nearest) { nearest = far; found = i }
    }
    return found
  }
  const setPane = (slug) => {
    const image = shots.aspect(slug), w = SHOT.high * (image ?? SHOT.aspect), { plan } = FORMS.pane
    plan[0] = w + SHOT.border
    plan[1] = (SHOT.high + SHOT.border) / ROWS
    uniforms.uPane.value = plan[0]
    uniforms.uShotSize.value.set(w, SHOT.high)
    FORMS.pane.look[3] = image ? 0 : CUT[slug] ?? 0
    uniforms.uPlain.value = image ? 0 : 1
    uniforms.uWash.value.setRGB(...(WASH[slug] ?? PLAIN))
  }
  setPane(null)

  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); quad.render(renderer) }
  const drawGlass = (material, target, clear) => {
    mesh.material = material
    renderer.setRenderTarget(target)
    if (clear) renderer.clear(true, true, false)
    renderer.render(inner, uniforms.camera)
  }

  return {
    object: mesh,
    stops,
    uniforms,
    resize(width, height) {
      const k = quality === 'high' ? 0.6 : 0.5
      for (const t of [...fronts, ...behind]) t.setSize(Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k)))
    },
    pane: () => ({ width: FORMS.pane.plan[0], height: SHOT.high + SHOT.border }),
    update({ time, delta, progress, pointer, camera }) {
      place = progress
      let i = 0
      while (i < keys.length - 2 && progress > keys[i + 1].at) i++
      const a = keys[i], b = keys[i + 1]
      const near = stops.find((stop) => Math.abs(stop.progress - progress) < 0.285 / n)
      if (near) shots.get(near.slug) // start loading early
      const open = focus.t > 0
      const form = open ? formOf(focus.slug) : a.form, other = open ? 'pane' : b.form
      const A = FORMS[form], B = FORMS[other]
      uniforms.uForm.value = [A.id, B.id]
      const morph = open ? ease(0, 1, focus.t) : form === other ? 0 : clamp(((progress - a.at) / (b.at - a.at) - HOLD) / (1 - 2 * HOLD))
      uniforms.uMorph.value = morph
      sphere.radius = mix(A.radius, B.radius, morph)
      for (const [key, value] of [['uPlan', 'plan'], ['uCut', 'cut'], ['uOpen', 'open'], ['uLook', 'look']]) {
        uniforms[key].value[0].fromArray(A[value])
        uniforms[key].value[1].fromArray(B[value])
      }
      uniforms.uTime.value = time
      const shot = open ? shots.get(focus.slug) : null
      focus.shown = shot ? Math.min(1, focus.shown + (reducedMotion ? 1 : delta / 0.4)) : 0
      uniforms.uShot.value = shot
      uniforms.uShotOn.value = focus.shown * ease(0.74, 1, focus.t)
      if (!reducedMotion) {
        string.update(delta, pointer, camera, progress > 0.95)
        for (let r = 0; r < ROWS; r++) slide[r] += ((hoverGoal && r === slab ? 1 : 0) - slide[r]) * (1 - Math.exp(-delta * 7))
      }
      hover += (hoverGoal - hover) * (1 - Math.exp(-delta * 6))
      uniforms.uHover.value = hover
    },
    prepare(camera, backdrop) {
      const home = mesh.parent, auto = renderer.autoClear, alpha = renderer.getClearAlpha()
      renderer.getClearColor(before)
      renderer.autoClear = false
      uniforms.camera = camera
      uniforms.uCentre.value = camera.position.length()
      uniforms.uViewProjection.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      inner.add(mesh)
      renderer.setClearColor(black, 0)
      drawGlass(materials.footprint, prints[0], true)
      for (const [x, y] of [[2.6 / 256, 0], [0, 1.6 / 160], [1.1 / 256, 0], [0, 0.8 / 160]]) {
        blur.uniforms.uMap.value = prints[0].texture
        blur.uniforms.uStep.value.set(x, y)
        draw(blur, prints[1])
        prints.reverse()
      }
      uniforms.uFootprint.value = prints[0].texture
      if (fronts.length) {
        uniforms.uFront.value = null
        fronts.forEach((target, i) => {
          uniforms.uPeel.value = i ? 1 : 0
          uniforms.uFront.value = i ? fronts[i - 1].texture : null
          renderer.setClearColor(0xffffff, 1)
          drawGlass(materials.depth, target, true)
        })
        renderer.setClearColor(black, 0)
        backdrop.visible = true
        for (let i = fronts.length - 1; i >= 0; i--) {
          uniforms.uPeel.value = 1
          uniforms.uFront.value = fronts[i].texture
          uniforms.uBehind.value = i === fronts.length - 1 ? nothing : behind[0].texture
          copy.uniforms.uMap.value = behind[0].texture
          renderer.setRenderTarget(behind[1])
          renderer.clear()
          if (i === fronts.length - 1) { inner.remove(mesh); inner.add(backdrop); renderer.render(inner, camera); inner.remove(backdrop); inner.add(mesh) }
          else draw(copy, behind[1])
          drawGlass(materials.glass, behind[1], false)
          behind.reverse()
        }
        uniforms.uBehind.value = behind[0].texture
      }
      uniforms.uPeel.value = 0
      uniforms.uFront.value = null
      mesh.material = materials.glass
      home.add(mesh, backdrop)
      renderer.setClearColor(before, alpha)
      renderer.autoClear = auto
    },
    pick(raycaster) {
      const near = stops.find(({ progress }) => Math.abs(progress - place) < 0.285 / n)
      slab = near && formOf(near.slug) === 'rack' ? slabAt(raycaster.ray) : -1
      return near && raycaster.ray.intersectsSphere(sphere) ? near.slug : null
    },
    setHover(slug) { hoverGoal = slug ? 1 : 0 },
    // t: 0 the project's own form, 1 the flat pane with its screenshot.
    focus(slug, t) {
      if (slug && slug !== focus.slug) setPane(slug)
      Object.assign(focus, { slug, t: slug ? t : 0 })
    },
    bounds: () => ({ center: centre, radius: sphere.radius }),
    dispose() {
      geometry.dispose()
      shots.dispose()
      for (const item of [...Object.values(materials), ...fronts, ...behind, ...prints, blur, copy, quad, nothing]) item.dispose()
    },
  }
}
