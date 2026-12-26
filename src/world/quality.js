// First guess from the hardware, then a watch on real frame times.
const RATIO = { high: 1.5, medium: 1.25, low: 1 }
const MAX_PIXELS = { high: 5.0e6, medium: 2.4e6, low: 1.6e6 }
const SCALES = [1, 0.85, 0.72, 0.6, 0.5]

export function detectQuality(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).toLowerCase()
  if (/swiftshader|llvmpipe|software|basic render/.test(name)) return 'low'
  if (matchMedia('(pointer: coarse)').matches) return /apple|adreno \(tm\) [78]|mali-g7[1-9]|immortalis|xclipse/.test(name) ? 'medium' : 'low'
  if (/radeon(\(tm\))? 610m|(u?hd) graphics/.test(name)) return 'low'
  if (/intel|radeon(\(tm\))? (graphics|vega|\d{3}m)|mali|adreno/.test(name) && !/arc/.test(name)) return 'medium'
  return 'high'
}

export function pixelRatio(quality, width, height, scale) {
  const wanted = Math.min(devicePixelRatio, RATIO[quality]) * scale
  return Math.min(wanted, Math.sqrt(MAX_PIXELS[quality] / Math.max(width * height, 1)))
}

// Calls onSlow(scale, step) when the typical frame takes too long. It never steps back up, so it cannot oscillate.
export function createFrameWatch(onSlow, limit = 21) {
  const times = []
  let step = 0, skip = 50
  return {
    add(ms) {
      if (skip > 0) return void skip--
      if (ms > 250) return // The tab was in the background.
      times.push(ms)
      if (times.length < 45) return
      const median = times.sort((a, b) => a - b)[22]
      times.length = 0
      if (median > limit && step < SCALES.length - 1) {
        step += median > limit * 1.8 && step < SCALES.length - 2 ? 2 : 1
        skip = 25
        onSlow(SCALES[step], step)
      }
    },
    reset() { times.length = 0; skip = 50 },
  }
}
