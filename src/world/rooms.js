// The room of each stop: a light grey studio at first, then dusk, night, early morning, underground, and a sunset at the end.
// Colours are linear and multiply the grey studio. hue is the accent that the page may use for its own details.
const ROOMS = {
  arrival: { wall: [1, 1, 1], ground: [1, 1, 1], key: [1, 1, 1], fill: [1, 1, 1], glow: [0, 0, 0], hue: '#5b45a8' },
  afterfire: { wall: [0.034, 0.017, 0.014], ground: [0.036, 0.016, 0.011], key: [1.0, 0.62, 0.36], fill: [0.86, 0.62, 0.46], glow: [0.165, 0.042, 0.009], hue: '#ff8a3d' },
  metashape: { wall: [1.14, 1.00, 0.92], ground: [1.12, 0.98, 0.90], key: [1.0, 0.93, 0.86], fill: [1.04, 0.92, 0.86], glow: [0, 0, 0], hue: '#a3344a' },
  homelab: { wall: [0.014, 0.018, 0.027], ground: [0.014, 0.019, 0.028], key: [0.72, 0.88, 1.15], fill: [0.34, 0.40, 0.50], glow: [0.008, 0.011, 0.019], hue: '#6fdc8c' },
  'urban-analyzer': { wall: [0.60, 0.72, 0.88], ground: [0.56, 0.68, 0.84], key: [1.0, 0.94, 0.84], fill: [0.78, 0.89, 1.0], glow: [0.46, 0.26, 0.06], hue: '#0b4f86' },
  stoneks: { wall: [0.034, 0.022, 0.044], ground: [0.044, 0.024, 0.034], key: [0.95, 0.76, 0.90], fill: [0.62, 0.50, 0.72], glow: [0.055, 0.019, 0.010], hue: '#c79bff' },
  about: { wall: [1.05, 1.05, 1.05], ground: [1.04, 1.04, 1.04], key: [1, 1, 1], fill: [1.02, 1.02, 1.02], glow: [0, 0, 0], hue: '#4a4f58' },
  contact: { wall: [0.94, 0.60, 0.46], ground: [1.0, 0.60, 0.42], key: [1.0, 0.68, 0.42], fill: [1.0, 0.77, 0.62], glow: [0.42, 0.14, 0.02], hue: '#8a2f12' },
}
const HOLD = 0.25 // share of the gap between two stops during which a room does not change
const GREY = 0.5 // the studio wall before the room colours it
const LIGHTS = { wall: 'uWall', ground: 'uGround', key: 'uKey', fill: 'uFill', glow: 'uGlow' }
const mix = (a, b, t) => a + (b - a) * t

export function createRooms(stops) {
  const keys = [{ at: 0.04, room: ROOMS.arrival }, ...stops.map(({ slug, progress }) => ({ at: progress, room: ROOMS[slug] ?? ROOMS.arrival })),
    { at: 0.84, room: ROOMS.about }, { at: 0.98, room: ROOMS.contact }]
  const now = Object.fromEntries(Object.keys(LIGHTS).map((name) => [name, null]))
  return {
    // The colours follow p with a short delay, delta in seconds. Omit delta to jump.
    apply(studio, p, delta = Infinity) {
      let i = 0
      while (i < keys.length - 2 && p > keys[i + 1].at) i++
      const a = keys[i], b = keys[i + 1], k = 1 - Math.exp(-delta * 5)
      const x = Math.min(Math.max(((p - a.at) / (b.at - a.at) - HOLD) / (1 - 2 * HOLD), 0), 1), t = x * x * (3 - 2 * x)
      for (const [name, uniform] of Object.entries(LIGHTS)) {
        const aim = a.room[name].map((v, c) => mix(v, b.room[name][c], t))
        now[name] = now[name] ? now[name].map((v, c) => mix(v, aim[c], k)) : aim
        studio[uniform].value.setRGB(...now[name])
      }
      const [r, g, blue] = now.wall
      // 0.18 is the luminance at which black and white text are equally easy to read.
      return { dark: GREY * (0.2126 * r + 0.7152 * g + 0.0722 * blue) < 0.18, hue: (t < 0.5 ? a : b).room.hue }
    },
  }
}
