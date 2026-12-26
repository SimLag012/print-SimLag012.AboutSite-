/*
  Maps the native scroll position to world progress. Each [data-range] section states where it starts
  on the camera path (0..1), and the mapping follows the measured layout, so long text cannot break
  the timing.
*/
const clamp = (value) => Math.min(Math.max(value, 0), 1)

export function measureTimeline() {
  const view = window.innerHeight
  const end = document.documentElement.scrollHeight - view
  const sections = [...document.querySelectorAll('[data-range]')].map((element) => ({
    element,
    top: element.getBoundingClientRect().top + window.scrollY,
    height: element.offsetHeight,
  }))
  // Half a screen of offset puts the middle of each range where the pinned text is centred.
  const stops = sections.map(({ element, top }, i) => [i ? top - view / 2 : 0, Number(element.dataset.range)])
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
    centre: ({ top, height }) => top + (height - view) / 2,
  }
}
