import { useEffect, useRef, useState } from 'react'
import { projects } from '../data/projects'
import { drawPoster } from '../hooks/poster'
import { measureTimeline } from '../hooks/timeline'

const STOPS = [
  ...projects.map(({ slug, title }) => ({ id: slug, title })),
  { id: 'about', title: 'About' },
  { id: 'contact', title: 'Contact' },
]

const jumpTo = (top) => window.scrollTo({ top, behavior: 'instant' })

/** The canvas, its loading line and the index of stops. */
export default function Stage({ slug, onOpen, onFail }) {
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
    const heading = document.querySelector('.intro h1')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const forcedColors = window.matchMedia('(forced-colors: active)').matches
    let disposed = false
    let frame = 0
    let hovered = null
    let current = null
    let lastProgress = null
    let restoring = 0
    let poster = null
    let rest = null
    let tone = null
    let offset = null
    let pluck = null

    const measure = () => { timelineRef.current = measureTimeline() }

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
      let nearest = null
      let best = 0
      for (const section of timelineRef.current.sections) {
        const presence = timelineRef.current.presence(section, y)
        if (presence !== section.shown) {
          section.shown = presence
          section.element.style.setProperty('--presence', presence)
        }
        if (presence > best) [nearest, best] = [section.element, presence]
      }
      if (best !== rest) {
        rest = best
        root.style.setProperty('--rest', rest)
      }
      if (nearest && nearest !== current) {
        current = nearest
        root.dataset.room = nearest.dataset.room
        setActive(nearest.id)
      }
    }

    const tick = (now) => {
      frame = requestAnimationFrame(tick)
      const world = worldRef.current
      const y = window.scrollY
      const progress = timelineRef.current.progress(y)
      updateRoom(y)

      if (progress !== lastProgress) world?.setProgress(progress)
      lastProgress = progress

      if (offset !== null) {
        const moved = Math.min(-heading.closest('.pane').getBoundingClientRect().top, window.innerHeight)
        if (moved !== offset) {
          offset = moved
          world.setPoster({ canvas: poster, offset })
        }
      }
      if (pluck !== null) {
        const t = (now - pluck.start) / 1000
        const swing = t < 3 ? Math.exp(-t * 1.6) : 0
        world?.setPointer(pluck.side * Math.cos(t * 9) * swing, Math.sin(t * 7) * swing)
        if (!swing) pluck = null
      }
    }

    const hangPoster = async () => {
      if (!worldRef.current?.setPoster || forcedColors) return
      await document.fonts.ready
      if (disposed) return
      poster = drawPoster(heading)
      offset = Math.min(-heading.closest('.pane').getBoundingClientRect().top, window.innerHeight)
      worldRef.current.setPoster({ canvas: poster, offset })
      root.classList.add('poster')
    }

    const onResize = () => {
      measure()
      worldRef.current?.resize()
      if (offset !== null) hangPoster()
    }
    const onPointer = ({ clientX, clientY }) => {
      pluck = null
      worldRef.current?.setPointer((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2)
    }
    // The hidden detail: a click on the name plucks the ribbon.
    const onPluck = ({ clientX }) => {
      if (!calm) pluck = { start: performance.now(), side: clientX < window.innerWidth / 2 ? -1 : 1 }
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
    const onHover = (value) => {
      hovered = value
      canvas.style.cursor = value ? 'pointer' : ''
    }
    const onClick = () => { if (hovered && !slugRef.current) onOpen(hovered) }
    const onContextLost = () => {
      clearTimeout(restoring)
      showCanvas(false)
      root.classList.remove('poster')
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
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('focusin', onFocus)
    heading.addEventListener('click', onPluck)
    canvas.addEventListener('click', onClick)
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
            hangPoster()
            if (slugRef.current) worldRef.current?.focusProject(slugRef.current)
          },
          onTone: ({ dark, hue }) => {
            tone = dark ? 'dark' : 'light'
            if (hue) root.style.setProperty('--hue', hue)
            if (canvas.classList.contains('visible')) root.dataset.tone = tone
          },
          onError: fail,
          onHover,
          onSelect: onOpen,
        })
        worldRef.current = world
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
      heading.removeEventListener('click', onPluck)
      canvas.removeEventListener('click', onClick)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      root.classList.remove('poster')
      delete root.dataset.tone
      root.dataset.room = firstRoom
      worldRef.current?.dispose()
      worldRef.current = null
    }
  }, [onOpen, onFail])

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
        Pouring the glass
        <i style={{ transform: `scaleX(${load})` }} />
      </p>
      <nav className="stops" aria-label="Sections" inert={Boolean(slug)}>
        {STOPS.map(({ id, title }) => (
          <a key={id} href={`#${id}`} aria-current={id === active || (id === 'about' && active === 'skills') ? 'true' : undefined}>
            <span>{title}</span>
          </a>
        ))}
      </nav>
    </>
  )
}
