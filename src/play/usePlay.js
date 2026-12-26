import { useEffect, useLayoutEffect, useRef } from 'react'
import { listen, sendGoals } from './bus'

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Keeps the glass of a project in step with `goals`, and passes on what happens on it. See listen() in bus.js. */
export function usePlay(slug, goals, handlers) {
  const latest = useRef(handlers)
  useLayoutEffect(() => { latest.current = handlers })

  const names = Object.keys(handlers).filter((name) => handlers[name]).join()
  useEffect(() => listen(slug, Object.fromEntries(names.split(',').map((name) => [name, (...values) => latest.current[name]?.(...values)]))), [slug, names])

  const text = JSON.stringify(goals)
  useEffect(() => { sendGoals(slug, JSON.parse(text)) }, [slug, text])
}
