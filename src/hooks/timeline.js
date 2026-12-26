/*
  Maps the native scroll position to world progress. Each [data-range] section states where it starts
  on the camera path (0..1), and the mapping follows the measured layout, so long text cannot break
  the timing.
*/
const REST = 0.18 // share of a range on each side of its middle in which the glass rests, below HOLD in world/glass/index.js
const clamp = (value) => Math.min(Math.max(value, 0), 1)

export function measureTimeline() {
  const view = window.innerHeight
  // Text taller than the screen, on small windows or with large type, scrolls to its end before it is pinned.
  for (const pane of document.querySelectorAll('[data-range] .pane')) pane.style.setProperty('--over', `${Math.max(pane.offsetHeight - view, 0)}px`)
  const end = document.documentElement.scrollHeight - view
  const sections = [...document.querySelectorAll('[data-range]')].map((element) => ({
    element,
    top: element.getBoundingClientRect().top + window.scrollY,
    height: element.offsetHeight,
  }))
  const stops = []
  sections.forEach((section, i) => {
    const from = Number(section.element.dataset.range), length = Number(sections[i + 1]?.element.dataset.range ?? 1) - from
    section.middle = from + length / 2
    section.length = length
    stops.push([i ? section.top - view / 2 : 0, from])
    if (i === 0 || i === sections.length - 1) return
    // The glass keeps almost still while the text is pinned, so that it can be played with, and changes in between.
    stops.push([section.top, section.middle - REST * length], [section.top + Math.max(section.height - view, 1), section.middle + REST * length])
  })
  stops.push([end, 1])

  return {
    sections,
    progress(y) {
      const next = stops.findIndex(([stop]) => stop >= y)
      const i = next < 0 ? stops.length - 1 : Math.max(1, next)
      const [y0, p0] = stops[i - 1]
      const [y1, p1] = stops[i]
      return clamp(p0 + ((y - y0) / Math.max(y1 - y0, 1)) * (p1 - p0))
    },
    /** 1 while the section is pinned, 0 once it has moved a quarter of a screen, so only glass is left between two rooms. */
    presence({ top, height }, y) {
      const distance = Math.max(top - y, y - (top + height - view), 0)
      return clamp(1 - (distance / view) * 4)
    },
    /** 1 once the glass has taken the shape of this section. It follows the scroll with a delay, so text waits for it. */
    settled(section, at) {
      const off = (at - section.middle) / section.length
      if (section === sections[0]) return 1
      return section === sections.at(-1) ? clamp((off - 0.1) / 0.15) : clamp((0.38 - Math.abs(off)) / 0.12)
    },
    /** 0 when the section starts to be pinned, 1 when it lets go. */
    share: (element, y) => {
      const { top, height } = sections.find((section) => section.element === element)
      return clamp((y - top) / Math.max(height - view, 1))
    },
    centre: ({ top, height }) => top + (height - view) / 2,
  }
}

/**
 * The space that each stop leaves free for the glass, on the screen while its text is pinned. A stop whose
 * .view is hidden has no space at all; one without a .view lets the world place the glass.
 */
export function measureFrames() {
  const frames = {}
  for (const section of document.querySelectorAll('[data-range]')) {
    const view = section.querySelector('.view'), pane = section.querySelector('.pane')
    if (view?.offsetHeight) {
      const box = view.getBoundingClientRect(), cue = view.querySelector('.cue')?.getBoundingClientRect() ?? { width: 0, height: 0 }
      // The invitation stands under the glass, or to its left where the screen is low on height.
      const beside = cue.width > 0 && Math.abs(cue.left - box.left) < 1, side = beside ? cue.width : 0
      frames[section.id] = { x: box.left + side, y: box.top - pane.getBoundingClientRect().top, width: box.width - side, height: box.height - (beside ? 0 : cue.height) }
    } else if (view) frames[section.id] = null
  }
  return frames
}
