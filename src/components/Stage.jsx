import { useEffect, useRef, useState } from 'react'
import { measureFrames, measureTimeline } from '../hooks/timeline'
import { useI18n } from '../i18n'
import { attachWorld, canDrag, notify } from '../play/bus'

const jumpTo = (top, instant = true) => window.scrollTo({ top, behavior: instant ? 'instant' : 'smooth' })

/** The canvas, its loading line and the index of stops. */
export default function Stage({ slug, onFail }) {
  const { t, projects } = useI18n()
  const stops = [...projects.map(({ slug: id, title }) => ({ id, title })), { id: 'about', title: t.nav.about }, { id: 'contact', title: t.nav.contact }]
  const canvasRef = useRef(null)
  const worldRef = useRef(null)
  const timelineRef = useRef(null)
  const slugRef = useRef(slug)
  const [load, setLoad] = useState(0)
  const [ready, setReady] = useState(false)
  const [active, setActive] = useState(null)

  useEffect(() => {
    const root = document.documentElement
    const firstRoom = root.dataset.room
    const canvas = canvasRef.current
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let disposed = false
    let frame = 0
    let press = null
    let current = null
    let lastProgress = null
    let restoring = 0
    let rest = null
    let tone = null

    const measure = () => {
      timelineRef.current = measureTimeline()
      worldRef.current?.setFrames(measureFrames())
    }

    /*
      With the canvas visible, the text takes its colour from the world (data-tone). While it is hidden,
      or if the world never reports a tone, the text uses the colours of the current section's room (data-room).
    */
    const showCanvas = (visible) => {
      if (visible && tone) root.dataset.tone = tone
      else delete root.dataset.tone
      canvas.classList.toggle('visible', visible)
    }

    const updateRoom = (y) => {
      const world = worldRef.current
      // Whoever comes with the keyboard sees the text at once, without waiting for the glass.
      const focused = document.activeElement?.matches(':focus-visible') ? document.activeElement : null
      let nearest = null
      let best = 0
      for (const section of timelineRef.current.sections) {
        const presence = timelineRef.current.presence(section, y)
        section.shown = presence
        // Text comes from below and leaves upwards, with the scroll. It leaves by a shorter way, so it keeps clear of the header.
        const side = y < timelineRef.current.centre(section) ? 1 : -0.3
        if (side !== section.side) {
          section.side = side
          section.element.style.setProperty('--side', side)
        }
        const seen = world && !(focused && section.element.contains(focused)) ? Math.min(presence, timelineRef.current.settled(section, world.progress())) : presence
        if (seen !== section.seen) {
          section.seen = seen
          section.element.style.setProperty('--presence', seen)
        }
        if (presence > best) [nearest, best] = [section.element, presence]
      }
      if (best !== rest) {
        rest = best
        root.style.setProperty('--rest', rest)
      }
      if (nearest && !slugRef.current) notify(nearest.id, 'onStory', timelineRef.current.share(nearest, y))
      if (nearest && nearest !== current) {
        current = nearest
        root.dataset.room = nearest.dataset.room
        setActive(nearest.id)
      }
    }

    const tick = () => {
      frame = requestAnimationFrame(tick)
      const world = worldRef.current
      const y = window.scrollY
      const progress = timelineRef.current.progress(y)
      updateRoom(y)

      if (progress !== lastProgress) world?.setProgress(progress)
      lastProgress = progress

    }

    const onResize = () => {
      measure()
      worldRef.current?.resize()
    }
    const onPointer = ({ clientX, clientY, pointerType, target }) => {
      const world = worldRef.current
      if (!world) return
      world.setPointer((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2)
      if (pointerType === 'touch' || press) return
      const found = target === canvas ? world.pick(clientX, clientY) : null
      world.hover(found)
      canvas.style.cursor = !found ? '' : canDrag(found.slug) && found.part?.person === undefined ? 'grab' : 'pointer'
    }
    /*
      Playing on the glass. A tap or a click plays the part under it, a sideways drag moves through time.
      The canvas has touch-action: pan-y, so an upward swipe that starts on the glass still scrolls the page:
      the browser then sends pointercancel and nothing is played.
    */
    const onPress = ({ clientX, clientY, pointerId, button }) => {
      if (button !== 0 || slugRef.current) return
      // On a phone the glass is small, so a drag may also start next to it. A tap has to meet the glass.
      const found = worldRef.current?.pick(clientX, clientY) ?? (current && canDrag(current.id) ? { slug: current.id, part: null } : null)
      if (found) press = { ...found, pointerId, start: clientX, x: clientX, y: clientY, dragging: false }
    }
    const onDrag = ({ clientX, clientY, pointerId }) => {
      if (press?.pointerId !== pointerId || !canDrag(press.slug)) return
      if (!press.dragging && Math.abs(clientX - press.start) > 6) {
        press.dragging = true
        canvas.setPointerCapture(pointerId)
        canvas.style.cursor = 'grabbing'
      }
      if (press.dragging) notify(press.slug, 'onDrag', (clientX - press.x) / Math.min(window.innerWidth, 900), (clientY - press.y) / 900)
      press.x = clientX
      if (press.dragging) press.y = clientY
    }
    const onRelease = ({ clientX, clientY, pointerId }) => {
      if (press?.pointerId !== pointerId) return
      if (!press.dragging && Math.hypot(clientX - press.start, clientY - press.y) < 10) {
        if (press.part) notify(press.slug, 'onTap', press.part)
        // Every blade is a stop. The index at the edge has the same links for the keyboard.
        if (press.blade !== undefined) jumpTo(timelineRef.current.centre(timelineRef.current.sections.find(({ element }) => element.id === (projects[press.blade]?.slug ?? ['about', 'contact'][press.blade - projects.length]))), calm)
      }
      endPress()
    }
    const endPress = () => {
      press = null
      canvas.style.cursor = ''
    }
    const onVisibility = () => {
      worldRef.current?.setPaused(document.hidden)
      cancelAnimationFrame(frame)
      if (!document.hidden) frame = requestAnimationFrame(tick)
    }
    // Keyboard focus can land in a section that has already faded, so bring it back to the centre.
    const onFocus = ({ target }) => {
      const { sections, centre } = timelineRef.current
      const section = sections.find(({ element }) => element.contains(target))
      if (section && section.shown < 1) jumpTo(centre(section))
    }
    const onContextLost = () => {
      clearTimeout(restoring)
      showCanvas(false)
    }
    const onContextRestored = () => {
      // The world rebuilds itself without calling onReady again.
      restoring = setTimeout(() => showCanvas(true), 1200)
    }

    measure()
    const startId = slugRef.current ?? window.location.hash.slice(1)
    const start = timelineRef.current.sections.find(({ element }) => startId && element.id === startId)
    if (start) jumpTo(timelineRef.current.centre(start))

    const observer = new ResizeObserver(measure)
    observer.observe(document.getElementById('main'))
    for (const view of document.querySelectorAll('.view')) observer.observe(view)
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('focusin', onFocus)
    canvas.addEventListener('pointerdown', onPress)
    canvas.addEventListener('pointermove', onDrag)
    canvas.addEventListener('pointerup', onRelease)
    canvas.addEventListener('pointercancel', endPress)
    canvas.addEventListener('webglcontextlost', onContextLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)
    frame = requestAnimationFrame(tick)

    const fail = (error) => {
      if (disposed) return
      console.error('The 3D scene could not start, showing the still page.', error)
      onFail()
    }
    import('../world/index.js')
      .then(({ createWorld }) => {
        if (disposed) return
        const world = createWorld({
          canvas,
          projects,
          reducedMotion: calm,
          onLoadProgress: setLoad,
          onReady: () => {
            if (disposed) return
            setReady(true)
            showCanvas(true)
            if (slugRef.current) worldRef.current?.focusProject(slugRef.current)
          },
          onTone: ({ dark, hue }) => {
            tone = dark ? 'dark' : 'light'
            if (hue) root.style.setProperty('--hue', hue)
            if (canvas.classList.contains('visible')) root.dataset.tone = tone
          },
          onBody: () => notify('metashape', 'onBody'),
          onError: fail,
        })
        worldRef.current = world
        attachWorld(world)
        world.setFrames(measureFrames())
        world.setProgress(timelineRef.current.progress(window.scrollY))
      })
      .catch(fail)

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      clearTimeout(restoring)
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('focusin', onFocus)
      canvas.removeEventListener('pointerdown', onPress)
      canvas.removeEventListener('pointermove', onDrag)
      canvas.removeEventListener('pointerup', onRelease)
      canvas.removeEventListener('pointercancel', endPress)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      delete root.dataset.tone
      root.dataset.room = firstRoom
      attachWorld(null)
      worldRef.current?.dispose()
      worldRef.current = null
    }
  }, [onFail, projects])

  useEffect(() => {
    if (slugRef.current === slug) return
    slugRef.current = slug
    if (!slug) {
      worldRef.current?.blurProject()
      return
    }
    // "Next project" moves the page underneath too, so closing always returns to the right place.
    const { sections, centre, presence } = timelineRef.current
    const section = sections.find(({ element }) => element.id === slug)
    if (section && presence(section, window.scrollY) < 1) jumpTo(centre(section))
    worldRef.current?.focusProject(slug)
  }, [slug])

  return (
    <>
      <canvas ref={canvasRef} className="world" aria-hidden="true" />
      <p className="loading" hidden={ready} aria-hidden="true">
        {t.nav.loading}
        <i style={{ transform: `scaleX(${load})` }} />
      </p>
      <nav className="stops" aria-label={t.nav.sections} inert={Boolean(slug)}>
        {stops.map(({ id, title }) => (
          <a key={id} href={`#${id}`} aria-current={id === active || (id === 'about' && active === 'skills') ? 'true' : undefined}>
            <span>{title}</span>
          </a>
        ))}
      </nav>
    </>
  )
}
