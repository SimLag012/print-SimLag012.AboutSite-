// The glass sculpture. prepare() draws what the final pass needs: the caustic on the floor and the layers behind the front one.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { FORMS, formOf, ROWS } from './forms.js'
import { createMaterials } from './material.js'
import { createCellGeometry } from './mesh.js'
import { createNames } from './names.js'
import { pickBlade, pickPart, topOf } from './pick.js'
import { createShots } from './shots.js'

const LAYERS = { high: 3, medium: 2, low: 1 }
const HOLD = 0.2 // share of the way to the next stop during which a form rests
const SHOT = { high: 0.78, border: 0.035, aspect: 1.6 } // half height of a screenshot on its pane, clear glass around it
// Glass of a pane that has no screenshot.
const WASH = { 'urban-analyzer': [0.10, 0.40, 0.80] }
const PLAIN = [0.56, 0.42, 0.92]
const clamp = (v) => Math.min(Math.max(v, 0), 1)
const ease = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x) }
const quadVertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

export function createGlass({ renderer, projects, quality, reducedMotion, studio, play, onChange }) {
  const n = projects.length
  const stops = projects.map(({ slug }, i) => ({ slug, progress: 0.18 + (i + 0.5) / n * 0.57 }))
  const keys = [{ at: 0.04, form: 'blade' }, ...stops.map(({ slug, progress }) => ({ at: progress, form: formOf(slug) })), { at: 0.7875, form: 'sheets' }, { at: 0.8625, form: 'sheets' }, { at: 0.98, form: 'blade' }]
  const pair = (Type) => ({ value: [new Type(), new Type()] })
  const uniforms = {
    ...studio, ...play.uniforms, uTime: { value: 0 }, uHover: { value: 0 }, uForm: { value: [0, 0] }, uMorph: { value: 0 },
    uPlan: pair(THREE.Vector4), uCut: pair(THREE.Vector4), uOpen: pair(THREE.Vector2), uLook: pair(THREE.Vector4),
    uIris: { value: reducedMotion ? 1 : 0 }, uLeave: { value: 0 }, uTouched: { value: -1 }, uTilt: { value: new THREE.Vector2() }, uNames: { value: null }, uPane: { value: 1 },
    uShot: { value: null }, uShotSize: { value: new THREE.Vector2(1, 1) }, uShotOn: { value: 0 }, uPlain: { value: 0 }, uWash: { value: new THREE.Color() },
    uFront: { value: null }, uBehind: { value: null }, uPeel: { value: 0 }, uCentre: { value: 5 }, uEffort: { value: 1 },
    uViewProjection: { value: new THREE.Matrix4() },
  }
  const { blades } = FORMS, twice = (key, Type) => ({ value: [new Type().fromArray(blades[key]), new Type().fromArray(blades[key])] })
  const own = { uForm: { value: [blades.id, blades.id] }, uMorph: { value: 0 }, uPlan: twice('plan', THREE.Vector4), uCut: twice('cut', THREE.Vector4), uOpen: twice('open', THREE.Vector2), uLook: twice('look', THREE.Vector4) }
  const materials = createMaterials(uniforms, quality), otherMaterials = createMaterials({ ...uniforms, ...own }, quality)
  const geometry = createCellGeometry(quality)
  const sheet = new THREE.Mesh(geometry, materials.glass), others = new THREE.Mesh(createCellGeometry('low', 1), otherMaterials.glass)
  sheet.frustumCulled = others.frustumCulled = false
  const mesh = new THREE.Group().add(sheet, others)
  const wear = (name) => { sheet.material = materials[name]; others.material = otherMaterials[name] }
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
  const black = new THREE.Color(0), before = new THREE.Color()
  const shots = createShots(renderer, projects, onChange)
  let hover = 0, hoverGoal = 0, place = 0
  const nearStop = () => stops.find((stop) => Math.abs(stop.progress - place) < 0.285 / n)
  const focus = { slug: null, t: 0, shown: 0 }, tilt = new THREE.Vector2()

  const setPane = (slug) => {
    const image = shots.aspect(slug), w = SHOT.high * (image ?? SHOT.aspect), { plan } = FORMS.pane
    plan[0] = w + SHOT.border
    plan[1] = (SHOT.high + SHOT.border) / ROWS
    uniforms.uPane.value = plan[0]
    uniforms.uShotSize.value.set(w, SHOT.high)
    uniforms.uPlain.value = image ? 0 : 1
    uniforms.uWash.value.setRGB(...(WASH[slug] ?? PLAIN))
  }
  setPane(null)

  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); quad.render(renderer) }
  const drawGlass = (name, target, clear) => {
    wear(name)
    renderer.setRenderTarget(target)
    if (clear) renderer.clear(true, true, false)
    renderer.render(inner, uniforms.camera)
  }

  return {
    object: mesh,
    stops,
    uniforms,
    // effort: 1 draws the layers behind the front one and the rims as finely as the level allows.
    resize(width, height, effort) {
      const k = quality === 'high' ? 0.4 + 0.35 * effort : 0.5
      uniforms.uEffort.value = effort
      for (const t of [...fronts, ...behind]) t.setSize(Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k)))
    },
    pane: () => ({ width: FORMS.pane.plan[0], height: SHOT.high + SHOT.border }),
    update({ time, delta, progress, pointer, shown }) {
      place = progress
      let i = 0
      while (i < keys.length - 2 && progress > keys[i + 1].at) i++
      const a = keys[i], b = keys[i + 1]
      const near = nearStop()
      if (near) shots.get(near.slug) // start loading early
      const open = focus.t > 0
      const form = open ? formOf(focus.slug) : a.form, other = open ? 'pane' : b.form
      const A = FORMS[form], B = FORMS[other]
      uniforms.uForm.value = [A.id, B.id]
      const morph = open ? ease(0, 1, focus.t) : form === other ? 0 : clamp(((progress - a.at) / (b.at - a.at) - HOLD) / (1 - 2 * HOLD))
      uniforms.uMorph.value = morph
      for (const [key, value] of [['uPlan', 'plan'], ['uCut', 'cut'], ['uOpen', 'open'], ['uLook', 'look']]) {
        uniforms[key].value[0].fromArray(A[value])
        uniforms[key].value[1].fromArray(B[value])
      }
      uniforms.uTime.value = time
      const shot = open ? shots.get(focus.slug) : null
      focus.shown = shot ? Math.min(1, focus.shown + (reducedMotion ? 1 : delta / 0.4)) : 0
      uniforms.uShot.value = shot
      uniforms.uShotOn.value = focus.shown * ease(0.74, 1, focus.t)
      const { uIris, uLeave, uTilt } = uniforms
      uLeave.value = open ? 1 : a.form === 'blade' ? morph : b.form === 'blade' ? 1 - morph : 1
      others.visible = uLeave.value < 1
      sheet.visible = !(uniforms.uAwoken.value > 0.99 && A.id === FORMS.crystal.id && morph === 0)
      if (!reducedMotion) {
        if (shown) uIris.value += (1 - uIris.value) * (1 - Math.exp(-delta * 1.7))
        uTilt.value.lerp(tilt.set(pointer.x, pointer.y).multiplyScalar(-0.16), 1 - Math.exp(-delta * 4))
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
      drawGlass('footprint', prints[0], true)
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
          drawGlass('depth', target, true)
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
          drawGlass('glass', behind[1], false)
          behind.reverse()
        }
        uniforms.uBehind.value = behind[0].texture
      }
      uniforms.uPeel.value = 0
      uniforms.uFront.value = null
      wear('glass')
      home.add(mesh, backdrop)
      renderer.setClearColor(before, alpha)
      renderer.autoClear = auto
    },
    // The project whose glass the ray meets, with the part of it, or the number of a blade, or null.
    pick(raycaster) {
      if (uniforms.uLeave.value < 0.05) {
        const blade = pickBlade(raycaster.ray)
        return blade === null ? null : { blade }
      }
      const near = nearStop()
      if (!sheet.visible) return near ? { slug: near.slug, part: null } : null // inside the cave, everything can be dragged
      const part = near && pickPart(formOf(near.slug), raycaster.ray, uniforms.uSlide.value)
      return part ? { slug: near.slug, part } : null
    },
    topOf: (slug, index, target) => topOf(formOf(slug), index, target),
    setNames(names) {
      uniforms.uNames.value?.dispose()
      uniforms.uNames.value = createNames(names)
    },
    setHover(found) { hoverGoal = found ? 1 : 0; uniforms.uTouched.value = found?.blade ?? -1 },
    // t: 0 the project's own form, 1 the flat pane with its screenshot.
    focus(slug, t) {
      if (slug && slug !== focus.slug) setPane(slug)
      Object.assign(focus, { slug, t: slug ? t : 0 })
    },
    dispose() {
      geometry.dispose()
      others.geometry.dispose()
      shots.dispose()
      uniforms.uNames.value?.dispose()
      for (const item of [...Object.values(materials), ...Object.values(otherMaterials), ...fronts, ...behind, ...prints, blur, copy, quad, nothing]) item.dispose()
    },
  }
}
