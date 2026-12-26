import { useCallback, useEffect, useRef, useState } from 'react'
import { findRoute, notFound } from '../routes'

const root = () => document.documentElement

/** Client-side navigation for the 3D scene. The still page uses ordinary links instead. */
export function useSceneRouter(initialPath) {
  const [path, setPath] = useState(initialPath)
  // Starts false to match the prerendered HTML, then follows the class set in index.html.
  const [scene, setScene] = useState(false)
  const previous = useRef(null)

  const navigate = useCallback((url) => {
    window.history.pushState({ from: window.location.pathname }, '', url)
    setPath(window.location.pathname)
  }, [])

  const open = useCallback((slug) => {
    const target = `/work/${slug}`
    if (window.location.pathname !== target) navigate(target)
  }, [navigate])

  const leaveScene = useCallback(() => {
    root().classList.remove('scene', 'project-open')
    setScene(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the prerendered HTML cannot know this value
    setScene(root().classList.contains('scene'))
  }, [])

  useEffect(() => {
    if (!scene) return
    const close = () => {
      if (window.history.state?.from === '/') window.history.back()
      else navigate('/')
    }
    const onClick = (event) => {
      const link = event.target.closest?.('a')
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return
      const url = new URL(link.href)
      if (url.origin !== window.location.origin || url.search || url.pathname === window.location.pathname) return
      if (findRoute(url.pathname) === notFound) return
      event.preventDefault()
      if (link.dataset.close !== undefined) close()
      else navigate(url)
    }
    const onKey = (event) => {
      if (event.key === 'Escape' && findRoute(window.location.pathname).project) close()
    }
    const onPop = () => setPath(window.location.pathname)
    document.addEventListener('click', onClick)
    window.addEventListener('keydown', onKey)
    window.addEventListener('popstate', onPop)
    return () => {
      document.removeEventListener('click', onClick)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('popstate', onPop)
    }
  }, [scene, navigate])

  useEffect(() => {
    if (!scene) return
    const { title, project } = findRoute(path)
    document.title = title
    root().classList.toggle('project-open', Boolean(project))

    if (project) {
      document.querySelector('.project h1')?.focus({ preventScroll: true })
    } else if (previous.current) {
      const { hash } = window.location
      if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
      else document.querySelector(`.home h3 a[href="/work/${previous.current}"]`)?.focus({ preventScroll: true })
    }
    previous.current = project?.slug
  }, [scene, path])

  return { path, scene, open, leaveScene }
}
