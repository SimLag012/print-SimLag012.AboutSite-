// The room of each stop: a clear morning at first, then forest, coral, night, a blue day, deep under a mountain, noon, and a sunset at the end.
// Colours are linear and multiply the grey studio. hue is the accent that the page may use for its own details.
const ROOMS = {
  arrival: { wall: [0.60, 0.98, 1.52], ground: [0.74, 1.00, 1.36], key: [1, 1, 1], fill: [1.02, 1.02, 1.04], glow: [0.62, 0.20, 0.10], hue: '#3a2fc4' },
  afterfire: { wall: [0.034, 0.160, 0.062], ground: [0.026, 0.120, 0.044], key: [1.0, 0.94, 0.70], fill: [0.70, 0.86, 0.54], glow: [0.090, 0.110, 0.010], hue: '#b4f06a' },
  metashape: { wall: [1.50, 0.86, 0.72], ground: [1.44, 0.82, 0.70], key: [1.0, 0.93, 0.86], fill: [1.06, 0.92, 0.86], glow: [0.26, 0.08, 0.04], hue: '#b01f45' },
  homelab: { wall: [0.018, 0.026, 0.120], ground: [0.018, 0.028, 0.130], key: [0.80, 0.98, 1.36], fill: [0.44, 0.54, 0.78], glow: [0.014, 0.022, 0.090], hue: '#8fc7ff' },
  'urban-analyzer': { wall: [0.36, 0.80, 1.44], ground: [0.36, 0.74, 1.30], key: [0.94, 0.96, 1.0], fill: [0.72, 0.90, 1.12], glow: [0.40, 0.20, 0.03], hue: '#0a4a8c' },
  stoneks: { wall: [0.006, 0.034, 0.064], ground: [0.008, 0.040, 0.070], key: [0.66, 0.90, 1.18], fill: [0.34, 0.54, 0.78], glow: [0.002, 0.036, 0.066], hue: '#ff9340' },
  about: { wall: [1.52, 1.20, 0.62], ground: [1.44, 1.14, 0.62], key: [1, 1, 1], fill: [1.06, 1.02, 0.94], glow: [0.20, 0.06, 0.0], hue: '#9a4a00' },
  contact: { wall: [1.36, 0.52, 0.28], ground: [1.36, 0.54, 0.28], key: [1.0, 0.70, 0.42], fill: [1.04, 0.78, 0.60], glow: [0.60, 0.22, 0.02], hue: '#7c1c06' },
}
// How a room answers the visitor: the weights come from play.js and are applied in this order.
const MOODS = {
  afterfire: {
    ash: { wall: [0.036, 0.033, 0.036], ground: [0.034, 0.031, 0.033], key: [0.62, 0.66, 0.76], fill: [0.56, 0.55, 0.58], glow: [0.022, 0.020, 0.024], hue: '#d8b9a0' },
    dawn: { wall: [0.150, 0.088, 0.030], ground: [0.120, 0.069, 0.024], key: [1.0, 0.86, 0.62], fill: [0.74, 0.71, 0.55], glow: [0.062, 0.036, 0.014], hue: '#ffc36b' },
    fire: { wall: [0.012, 0.006, 0.005], ground: [0.024, 0.009, 0.005], key: [1.0, 0.52, 0.26], fill: [0.62, 0.40, 0.30], glow: [0.135, 0.030, 0.005], hue: '#ff8a3d' },
  },
  homelab: {
    awake: { wall: [0.030, 0.034, 0.130], ground: [0.046, 0.036, 0.120], key: [0.95, 1.0, 1.15], fill: [0.64, 0.66, 0.74], glow: [0.040, 0.027, 0.020], hue: '#ffc36b' },
  },
  'urban-analyzer': {
    day: { wall: [0.62, 0.96, 1.36], ground: [0.66, 0.92, 1.20], key: [1.0, 0.95, 0.84], fill: [0.90, 0.95, 1.0], glow: [0.52, 0.32, 0.09], hue: '#0b4f86' },
  },
  stoneks: {
    light: { wall: [0.030, 0.088, 0.134], ground: [0.036, 0.108, 0.160], key: [0.70, 1.05, 1.35], fill: [0.44, 0.72, 0.95], glow: [0.012, 0.070, 0.110], hue: '#ff9340' },
    awake: { wall: [0.010, 0.036, 0.062], ground: [0.014, 0.042, 0.070], key: [0.95, 0.92, 0.90], fill: [0.50, 0.58, 0.68], glow: [0.030, 0.022, 0.012], hue: '#ff9340' },
  },
}
const HOLD = 0.25 // share of the gap between two stops during which a room does not change
const GREY = 0.5 // the studio wall before the room colours it
const LIGHTS = { wall: 'uWall', ground: 'uGround', key: 'uKey', fill: 'uFill', glow: 'uGlow' }
const mix = (a, b, t) => a + (b - a) * t

export function createRooms(stops, moods) {
  const keys = [{ at: 0.04, room: ROOMS.arrival }, ...stops.map(({ slug, progress }) => ({ at: progress, slug, room: ROOMS[slug] ?? ROOMS.arrival })),
    { at: 0.7875, room: ROOMS.about }, { at: 0.8625, room: ROOMS.about }, { at: 0.98, room: ROOMS.contact }]
  const now = Object.fromEntries(Object.keys(LIGHTS).map((name) => [name, null]))
  const lit = (light, { slug, room }) => Object.entries(moods[slug] ?? {}).reduce((colour, [mood, share]) =>
    colour.map((v, c) => mix(v, MOODS[slug][mood][light][c], share)), room[light])
  const hueOf = ({ slug, room }) => {
    const mood = Object.entries(moods[slug] ?? {}).findLast(([, share]) => share > 0.5)?.[0]
    return mood ? MOODS[slug][mood].hue : room.hue
  }
  return {
    // The colours follow p with a short delay, delta in seconds. Omit delta to jump.
    apply(studio, p, delta = Infinity) {
      let i = 0
      while (i < keys.length - 2 && p > keys[i + 1].at) i++
      const a = keys[i], b = keys[i + 1], k = 1 - Math.exp(-delta * 5)
      const x = Math.min(Math.max(((p - a.at) / (b.at - a.at) - HOLD) / (1 - 2 * HOLD), 0), 1), t = x * x * (3 - 2 * x)
      for (const [name, uniform] of Object.entries(LIGHTS)) {
        const to = lit(name, b), aim = lit(name, a).map((v, c) => mix(v, to[c], t))
        now[name] = now[name] ? now[name].map((v, c) => mix(v, aim[c], k)) : aim
        studio[uniform].value.setRGB(...now[name])
      }
      const [r, g, blue] = now.wall
      // 0.18 is the luminance at which black and white text are equally easy to read.
      return { dark: GREY * (0.2126 * r + 0.7152 * g + 0.0722 * blue) < 0.18, hue: hueOf(t < 0.5 ? a : b) }
    },
  }
}
