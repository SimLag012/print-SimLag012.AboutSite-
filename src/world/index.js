// The world behind the page: one liquid glass sculpture in a room that changes with every project. Plain three.js.
import * as THREE from 'three'
import { createCameraPath } from './camera.js'
import { createGlass } from './glass/index.js'
import { createPoster } from './poster.js'
import { createPost } from './post.js'
import { createFrameWatch, detectQuality, pixelRatio } from './quality.js'
import { createRooms } from './rooms.js'
import { createBackdrop, createStudioUniforms } from './studio.js'

const STILL_TIME = 2 // a moment at which every form looks its best
const clamp = (v, a, b) => Math.min(Math.max(v, a), b)
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10)

/**
 * setPointer takes x to the right and y up, both -1..1. onError is optional and is called when the world cannot load.
 * Throws when WebGL 2 is missing. Omit `quality` to detect it.
 */
export function createWorld({ canvas, projects = [], quality, reducedMotion = false,
  onReady, onLoadProgress, onHover, onSelect, onTone, onError }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' })
  const level = quality ?? detectQuality(renderer.getContext())
  renderer.info.autoReset = false
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 40)
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2(), pointerGoal = new THREE.Vector2(), spot = new THREE.Vector3()

  let parts = null // Everything that lives on the GPU. Rebuilt after a lost context.
  const studio = createStudioUniforms(), poster = createPoster(studio)
  let path = null, rooms = null, tone = {}, named = null
  let goal = 0, progress = null, clock = 0, last = 0, frame = 0
  let lost = false, disposed = false, paused = false, announced = false
  let width = 1, height = 1, scale = 1, step = 0
  let hovered = null, checkHover = false
  let reveal = 0, still = false // still: with reduced motion, nothing has changed since the last frame
  const focus = { slug: null, wanted: null, t: 0, done: null }
  const watch = createFrameWatch((next, count) => { scale = next; step = count; resize() })

  async function build() {
    const own = { gone: false }
    parts = own
    try {
      onLoadProgress?.(0)
      const backdrop = createBackdrop(studio)
      const glass = createGlass({ renderer, projects, quality: level, reducedMotion, studio, onChange: () => { still = false } })
      const post = createPost(renderer, { quality: level, studio })
      path = createCameraPath(glass.stops)
      rooms = createRooms(glass.stops)
      camera.fov = path.fov
      scene.add(backdrop.mesh, glass.object)
      Object.assign(own, { backdrop, glass, post, dispose() {
        own.gone = true
        scene.remove(backdrop.mesh, glass.object)
        for (const item of [backdrop, glass, post]) item.dispose()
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
    renderer.setPixelRatio(pixelRatio(level, width, height, scale))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    if (!parts?.post) return
    const size = parts.post.resize()
    parts.glass.resize(size.x, size.y)
    if (named) poster.set(named, height)
    still = false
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
    const places = [0, ...parts.glass.stops.map((stop) => stop.progress), 0.84, 1]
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
    const changed = place !== progress || focus.slug !== focus.wanted || (focus.slug && open < 1)
    if (changed && progress !== null) parts.post.hold()
    else uHold.value = Math.max(0, uHold.value - delta / 0.45)
    if (still && !changed && !checkHover && uHold.value === 0) return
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
    const { backdrop, glass, post } = parts
    const move = reducedMotion ? 0 : 1 - focus.t
    const shot = path.sample(progress)
    studio.uRig.value.copy(path.place(camera, shot, {
      dx: (pointer.x * 0.05 + Math.sin(clock * 0.19) * 0.012) * move, dy: (pointer.y * 0.025 + Math.sin(clock * 0.23 + 2) * 0.006) * move,
      open: focus.t, pane: glass.pane(), width }))
    // A jump over several stops goes straight to the last room, instead of flashing through the ones in between.
    const aim = goalNow(), far = Math.abs(aim - progress) > 0.75 / projects.length
    setTone(rooms.apply(studio, far ? aim : progress, exact ? Infinity : delta))
    backdrop.update(camera)
    glass.update({ time: clock, delta, progress, pointer: pointerGoal, camera })
    if (checkHover) {
      checkHover = false
      const slug = focus.slug ? null : pickAt(pointerGoal)
      if (slug !== hovered) { hovered = slug; glass.setHover(slug); onHover?.(slug) }
    }
    renderer.info.reset()
    glass.prepare(camera, backdrop.mesh)
    post.uniforms.uReveal.value = ease(reveal)
    post.render(scene, camera)
  }

  function pickAt(point) {
    if (!parts?.ready) return null
    raycaster.setFromCamera(point, camera)
    return parts.glass.pick(raycaster)
  }

  const click = (event) => {
    if (focus.slug || focus.wanted) return
    const box = canvas.getBoundingClientRect()
    const slug = pickAt(spot.set((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2, 0))
    if (slug) onSelect?.(slug)
  }
  const contextLost = (event) => { event.preventDefault(); lost = true; parts?.dispose?.(); parts = null; poster.dispose() }
  const contextRestored = () => { lost = false; build(); if (named) poster.set(named, height) }
  canvas.addEventListener('click', click)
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

  resize()
  build()
  frame = requestAnimationFrame(tick)

  return {
    quality: level,
    setProgress(p) { goal = clamp(p, 0, 1) },
    // Both resolve when the glass has come to rest. A second call settles the first one at once.
    focusProject: (slug) => moveFocus(slug),
    blurProject: () => moveFocus(null),
    // The name on the wall: a viewport-sized canvas and how far it has moved up, in CSS pixels. null removes it. The canvas is read
    // when it is a new object or has a new size; hand over a new one after drawing something else.
    setPoster(next) { named = next; poster.set(next, height); still = false },
    setPointer(x, y) { pointerGoal.set(clamp(x, -1, 1), clamp(y, -1, 1)); checkHover = true },
    // Centre and half width of the glass in CSS pixels while it holds this project's form, or null.
    project(slug) {
      const stop = parts?.ready && parts.glass.stops.find((s) => s.slug === slug)
      if (!stop || Math.abs(stop.progress - progress) > 0.285 / projects.length) return null
      const { center, radius } = parts.glass.bounds()
      spot.copy(center).applyMatrix4(camera.matrixWorldInverse)
      const depth = -spot.z
      spot.applyMatrix4(camera.projectionMatrix)
      return { x: (spot.x + 1) / 2 * width, y: (1 - spot.y) / 2 * height, radius: radius * height / (2 * Math.tan(camera.fov * Math.PI / 360) * depth) }
    },
    resize,
    setPaused(value) { paused = value; watch.reset() },
    dispose() {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(frame)
      canvas.removeEventListener('click', click)
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', contextRestored)
      focus.done?.()
      parts?.dispose?.()
      poster.dispose()
      renderer.dispose()
    },
    // For tests and frame captures: jump without damping, draw one exact frame, read the state.
    debug: {
      jump(p) { goal = progress = clamp(p, 0, 1); reveal = 1 },
      draw(p, time) { paused = true; goal = progress = p; clock = time; reveal = 1; render(1 / 60, true) },
      state: () => ({ level, scale, step, ratio: renderer.getPixelRatio(), info: renderer.info, camera, parts, renderer }),
    },
  }
}
