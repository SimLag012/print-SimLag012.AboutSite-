// Links the controls of each project (React) with its glass (the world). Both work without the other.
const goals = new Map(), listeners = new Map()
const visits = { counts: {}, listeners: new Set() }
let world = null

export function attachWorld(next) {
  world = next
  if (world) for (const [slug, values] of goals) world.play(slug, values)
}

/** Tells the glass what to become. */
export function sendGoals(slug, values) {
  goals.set(slug, { ...goals.get(slug), ...values })
  world?.play(slug, values)
}

/** One-off effects: a report that flies, a knock on the crystal. */
export const effect = (name, slug, detail) => world?.[name](slug, detail)

/**
 * onTap(part), onDrag(across, down: shares of the screen since the last call) and onStory(0..1, how far the visitor has
 * scrolled through the stop). Returns the function that stops listening.
 */
export function listen(slug, handlers) {
  listeners.set(slug, handlers)
  return () => listeners.delete(slug)
}
export const notify = (slug, name, ...values) => listeners.get(slug)?.[name]?.(...values)
export const canDrag = (slug) => Boolean(listeners.get(slug)?.onDrag)

/** Counts what the visitor did, for the last line of the page. Nothing is stored or sent. */
export function remember(what, count) {
  if (visits.counts[what] === count) return
  visits.counts = { ...visits.counts, [what]: count }
  for (const listener of visits.listeners) listener()
}
export const visitCounts = () => visits.counts
export function onVisit(listener) {
  visits.listeners.add(listener)
  return () => visits.listeners.delete(listener)
}
