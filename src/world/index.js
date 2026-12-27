// The world behind the page: one liquid glass sculpture in a room that changes with every project. Plain three.js.
import * as THREE from 'three'
import { createBody } from './body.js'
import { createCameraPath } from './camera.js'
import { createCave } from './cave.js'
import { createChips } from './chips.js'
import { createGlass } from './glass/index.js'
import { createLight } from './light.js'
import { createPlay } from './play.js'
import { createPortrait } from './portrait.js'
import { createPost } from './post.js'
import { bufferSize, createFrameWatch, detectCave, detectQuality, firstStep, oversampling } from './quality.js'
import { createRooms } from './rooms.js'
import { createSparks } from './sparks.js'
import { createBackdrop, createStudioUniforms } from './studio.js'

const STILL_TIME = 2 // a moment at which every form looks its best
const clamp = (v, a, b) => Math.min(Math.max(v, a), b)
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10)

/**
 * setPointer takes x to the right and y up, both -1..1. onError is optional and is called when the world cannot load. onBody: MetaShape's person has arrived.
 * Throws when WebGL 2 is missing. Omit `quality` to detect it.
 */
export function createWorld({ canvas, projects = [], quality, reducedMotion = false,
  onReady, onLoadProgress, onTone, onBody, onError }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' })
  const level = quality ?? detectQuality(renderer.getContext())
  renderer.info.autoReset = false
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 40)
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2(), pointerGoal = new THREE.Vector2(), spot = new THREE.Vector3()

  let parts = null // Everything that lives on the GPU. Rebuilt after a lost context.
  const studio = createStudioUniforms(), play = createPlay({ reducedMotion })
  let path = null, rooms = null, tone = {}, frames = {}, names = []
  let goal = 0, progress = null, clock = 0, last = 0, frame = 0
  let lost = false, disposed = false, paused = false, announced = false
  let width = 1, height = 1, step = firstStep(level)
  let exact = null // the canvas in device pixels, as the browser rounds it
  let reveal = 0, still = false, changed = false // still: with reduced motion, nothing has changed since the last frame
  const focus = { slug: null, wanted: null, t: 0, done: null }
  const watch = createFrameWatch(level, (next) => { step = next; resize() })

  async function build() {
    const own = { gone: false }
    parts = own
    try {
      onLoadProgress?.(0)
      const cave = createCave({ renderer, detail: detectCave(renderer.getContext(), level), onChange: () => { still = false } }), portrait = createPortrait({ onChange: () => { still = false } }), backdrop = createBackdrop(studio, cave, portrait), light = createLight(play.uniforms, cave.uniforms)
      const glass = createGlass({ renderer, projects, quality: level, reducedMotion, studio, play, onChange: () => { still = false } })
      const post = createPost(renderer, { quality: level, studio }), sparks = createSparks(), chips = createChips(studio)
      const body = createBody({ studio, reducedMotion, onReady: () => onBody?.(), onChange: () => { still = false } })
      glass.setNames(names)
      path = createCameraPath(glass.stops)
      rooms = createRooms(glass.stops, play.moods)
      camera.fov = path.fov
      scene.add(backdrop.mesh, body.object, glass.object, chips.mesh, sparks.points, light.object)
      Object.assign(own, { cave, portrait, backdrop, light, body, glass, post, sparks, chips, dispose() {
        own.gone = true
        scene.remove(backdrop.mesh, body.object, glass.object, chips.mesh, sparks.points, light.object)
        for (const item of [cave, portrait, backdrop, light, body, glass, post, sparks, chips]) item.dispose()
      } })
      resize()
      onLoadProgress?.(0.4)
      renderer.setRenderTarget(post.target)
      await renderer.compileAsync(scene, camera)
      renderer.setRenderTarget(null)
      if (own.gone) return
      own.ready = true
      reveal = reducedMotion ? 1 : 0
      watch.reset()
      onLoadProgress?.(1)
      setTone(rooms.apply(studio, progress ?? goal))
      if (!announced) { announced = true; onReady?.() }
    } catch (error) {
      if (own.gone) return
      console.error(error)
      onError?.(error)
    }
  }

  function resize() {
    width = canvas.clientWidth || 1
    height = canvas.clientHeight || 1
    // The rounded size can be older than the zoom of the page. Then the plain product is right.
    const near = exact && Math.abs(exact.width - width * devicePixelRatio) < 2
    const device = near ? exact : { width: width * devicePixelRatio, height: height * devicePixelRatio }
    const buffer = bufferSize(level, device, step.scale)
    if (buffer.width !== canvas.width || buffer.height !== canvas.height) renderer.setDrawingBufferSize(buffer.width, buffer.height, 1)
    camera.aspect = width / height
    if (!parts?.post) return
    const size = parts.post.resize(step.fine ? oversampling(buffer) : 1)
    parts.glass.resize(size.x, size.y, step.effort)
    fitFrames()
    still = false
  }

  function fitFrames() {
    path.fit(frames, width, height)
    parts.cave.fit(frames.stoneks, width, height)
  }

  // Null when the slug has no stop.
  const stopOf = (slug) => parts.glass.stops.find((stop) => stop.slug === slug)?.progress ?? null

  const goalNow = () => stopOf(focus.wanted ?? focus.slug) ?? goal

  // Another project, or none: first back to the glass, then on to the next pane. The camera reaches the stop before the glass opens.
  function updateFocus(delta) {
    const { slug, wanted } = focus
    if (slug !== wanted) {
      focus.t = reducedMotion ? 0 : Math.max(0, focus.t - delta / 1.3)
      if (focus.t === 0) focus.slug = wanted
    } else if (slug && focus.t < 1) {
      if (Math.abs(progress - stopOf(slug)) < 0.1 / projects.length) focus.t = reducedMotion ? 1 : Math.min(1, focus.t + delta / 1.7)
    }
    parts.glass.focus(focus.slug, focus.t)
    if (focus.done && focus.slug === focus.wanted && focus.t === (focus.slug ? 1 : 0)) {
      focus.done()
      focus.done = null
    }
  }

  // Without movement every stop is a still picture, and the way from one to the next is a cross-fade.
  function nearestPicture(p) {
    const places = [0, ...parts.glass.stops.map((stop) => stop.progress), 0.7875, 0.8625, 1]
    return places.reduce((best, at) => (Math.abs(at - p) < Math.abs(best - p) ? at : best))
  }

  function tick(now) {
    frame = requestAnimationFrame(tick)
    const gap = now - last
    last = now
    if (paused || lost || !parts?.ready) return
    const delta = Math.min(gap / 1000, 0.1), aim = goalNow()
    if (reducedMotion) return drawStill(aim, delta)
    watch.add(gap)
    clock += delta
    reveal = Math.min(1, reveal + delta / 1.6)
    progress = progress === null ? aim : progress + (aim - progress) * (1 - Math.exp(-delta * 3.6))
    pointer.lerp(pointerGoal, 1 - Math.exp(-delta * 3))
    updateFocus(delta)
    render(delta)
  }

  function drawStill(aim, delta) {
    const { uHold } = parts.post.uniforms, place = nearestPicture(aim), open = focus.t
    const next = changed || place !== progress || focus.slug !== focus.wanted || (focus.slug && open < 1)
    changed = false
    if (next && progress !== null) parts.post.hold()
    else uHold.value = Math.max(0, uHold.value - delta / 0.45)
    if (still && !next && uHold.value === 0) return
    still = uHold.value === 0
    progress = place
    clock = STILL_TIME
    updateFocus(delta)
    render(delta)
  }

  function setTone(next) {
    if (next.dark === tone.dark && next.hue === tone.hue) return
    tone = next
    onTone?.(next)
  }

  function render(delta, exact = reducedMotion) {
    const { cave, portrait, backdrop, light, body, glass, post, sparks, chips } = parts
    const move = reducedMotion ? 0 : 1 - focus.t
    const shot = path.sample(progress, exact ? 1 : 1 - Math.exp(-delta * 6))
    studio.uRig.value.copy(path.place(camera, shot, {
      dx: (pointer.x * 0.05 + Math.sin(clock * 0.19) * 0.012) * move, dy: (pointer.y * 0.025 + Math.sin(clock * 0.23 + 2) * 0.006) * move,
      open: focus.t, pane: glass.pane(), width }))
    // A jump over several stops goes straight to the last room, instead of flashing through the ones in between.
    const aim = goalNow(), far = Math.abs(aim - progress) > 0.75 / projects.length
    setTone(rooms.apply(studio, far ? aim : progress, exact ? Infinity : delta))
    backdrop.update(camera)
    play.update(delta, reducedMotion ? null : sparks)
    sparks.update(delta, parts.post.target.height)
    // How much of the picture belongs to the crystal: its cave and its light go when the glass turns into something else.
    const awayFrom = (slug) => Math.abs(progress - (stopOf(slug) ?? Infinity)) * projects.length
    const away = awayFrom('stoneks'), share = clamp((0.30 - away) / 0.10, 0, 1) * (1 - focus.t)
    cave.update({ ...play.cave(), open: play.moods.stoneks.awake * share, near: away < 0.6, far: away > 1.6, time: clock, pointer, delta: reducedMotion ? 9 : delta })
    light.update(share)
    if (away > 0.3) chips.clear()
    const person = play.person()
    if (person) {
      body.update({ person, near: awayFrom('metashape') < 0.7, share: awayFrom('metashape') < 0.21 && focus.t === 0 ? 1 : 0, delta, time: clock })
      play.uniforms.uPlinth.value = ease(clamp(body.shown() * 1.6, 0, 1))
    }
    chips.update(delta)
    glass.update({ time: clock, delta, progress, pointer: pointerGoal, shown: reveal > 0.2 })
    // The blades open onto the portrait at the start of the page, and close over it on the way to the first project.
    const { uIris, uLeave } = glass.uniforms
    portrait.update(camera, progress > 0.3 ? 0 : ease(clamp((uIris.value - 0.45) / 0.5, 0, 1)) * (1 - ease(clamp(uLeave.value / 0.3, 0, 1))))
    renderer.info.reset()
    glass.prepare(camera, backdrop.mesh)
    post.uniforms.uReveal.value = ease(reveal)
    post.render(scene, camera)
  }

  const onScreen = (x, y) => spot.set(x / width * 2 - 1, 1 - y / height * 2, 0)

  function pick(x, y) {
    if (!parts?.ready || focus.slug || focus.wanted) return null
    const { x: across, y: up } = onScreen(x, y), person = parts.cave.meet(across, up)
    if (person !== null) return { slug: 'stoneks', part: { person } }
    raycaster.setFromCamera(spot, camera)
    return parts.glass.pick(raycaster)
  }

  const contextLost = (event) => { event.preventDefault(); lost = true; parts?.dispose?.(); parts = null }
  const contextRestored = () => { lost = false; build() }
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', contextRestored)

  const moveFocus = (slug) => new Promise((resolve) => {
    focus.done?.()
    focus.done = null
    if (lost || (parts?.ready && slug && stopOf(slug) === null)) return resolve()
    focus.wanted = slug
    focus.done = resolve
    still = false
  })

  // With a desktop scale such as 125% only the browser knows the exact number of device pixels.
  const sizes = new ResizeObserver(([entry]) => {
    const box = entry.devicePixelContentBoxSize?.[0]
    exact = box ? { width: box.inlineSize, height: box.blockSize } : null
    resize()
  })
  try { sizes.observe(canvas, { box: 'device-pixel-content-box' }) } catch { sizes.observe(canvas) } // Safari does not know this box

  resize()
  build()
  frame = requestAnimationFrame(tick)

  return {
    quality: level,
    setProgress(p) { goal = clamp(p, 0, 1) },
    // Where the glass is now. It follows setProgress with a delay.
    progress: () => progress ?? goal,
    // Both resolve when the glass has come to rest. A second call settles the first one at once.
    focusProject: (slug) => moveFocus(slug),
    blurProject: () => moveFocus(null),
    setPointer(x, y) { pointerGoal.set(clamp(x, -1, 1), clamp(y, -1, 1)) },
    // Where each stop leaves room for the glass: name -> { x, y, width, height } in CSS pixels, null for none.
    setFrames(next) { frames = next; if (parts?.cave) fitFrames(); still = false },
    // The project under a point in CSS pixels and the part of its glass: a place on the leaf, or the number of a slab, block, crystal or person.
    pick,
    hover(found) {
      play.hover(found?.slug === 'homelab' ? found.part.index : -1)
      parts?.glass?.setHover(found)
    },
    // Tells the glass what the visitor did. The goals of each project are listed in play.js.
    play(slug, goals) {
      if (goals.names) { names = goals.names; parts?.glass?.setNames(names) }
      play.set(slug, goals)
      changed = true
    },
    // A light leaves the page at x and y and lands on a block after FLIGHT seconds.
    fly(slug, { x, y, index }) {
      if (!parts?.ready) return
      onScreen(x, y).setZ(0.5).unproject(camera).sub(camera.position).normalize()
      const from = spot.multiplyScalar(camera.position.length() * 0.8).add(camera.position)
      play.fly(from, parts.glass.topOf(slug, index, new THREE.Vector3()))
    },
    knock(slug, { index, chip }) {
      if (!parts?.ready) return
      const at = parts.glass.topOf(slug, index, spot)
      play.knock(index, at, parts.sparks)
      if (chip && !reducedMotion) parts.chips.add(at)
    },
    resize,
    setPaused(value) { paused = value; watch.reset() },
    dispose() {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(frame)
      sizes.disconnect()
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', contextRestored)
      focus.done?.()
      parts?.dispose?.()
      renderer.dispose()
    },
    // For tests and frame captures: jump without damping, draw one exact frame, read the state.
    debug: {
      jump(p) { goal = progress = clamp(p, 0, 1); reveal = 1 },
      draw(p, time) { paused = true; goal = progress = p; clock = time; reveal = 1; render(1 / 60, true) },
      state: () => ({ level, ...step, info: renderer.info, camera, parts, renderer }),
    },
  }
}
