// First guess from the hardware, then a watch on real frame times.
const MAX_RATIO = 2
const MAX_PIXELS = { high: 8.3e6, medium: 3.2e6, low: 1.6e6 }

// Ways to save time, mildest first. effort: how finely rims and layers are drawn, 1 is full. scale: share of the device resolution.
// fine: more pixels than the screen has, up to FINE of them, for calm edges.
// A desktop graphics card never goes below the last step of FULL, so its picture stays sharp.
const FULL = [{ effort: 1, scale: 1 }, { effort: 0.6, scale: 1 }, { effort: 0.3, scale: 1 }, { effort: 0.3, scale: 0.92 }, { effort: 0.3, scale: 0.85 }]
const FINE = 3.7e6
const STEPS = { high: [{ effort: 1, scale: 1, fine: true }, ...FULL], medium: [...FULL, { effort: 0.3, scale: 0.72 }], low: [...FULL, { effort: 0.3, scale: 0.72 }, { effort: 0.3, scale: 0.6 }] }

function nameOf(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).toLowerCase()
}
const software = (name) => /swiftshader|llvmpipe|software|basic render/.test(name)

/** How the cave of the game is shown: 'full', 'light' for phones, or null for pictures of it. */
export function detectCave(gl, quality) {
  if (software(nameOf(gl))) return null
  if (matchMedia('(pointer: coarse)').matches) return 'light'
  return quality === 'low' ? null : 'full'
}

export function detectQuality(gl) {
  const name = nameOf(gl)
  if (software(name)) return 'low'
  if (matchMedia('(pointer: coarse)').matches) return /apple|adreno \(tm\) [78]|mali-g7[1-9]|immortalis|xclipse/.test(name) ? 'medium' : 'low'
  if (/radeon(\(tm\))? 610m|(u?hd) graphics/.test(name)) return 'low'
  if (/intel|radeon(\(tm\))? (graphics|vega|\d{3}m)|mali|adreno/.test(name) && !/arc/.test(name)) return 'medium'
  return 'high'
}

/** Size of the drawing buffer. device: the exact size of the canvas in device pixels, so that nothing is resampled on the way to the screen. */
export function bufferSize(quality, device, scale) {
  const most = Math.min(1, MAX_RATIO / devicePixelRatio, Math.sqrt(MAX_PIXELS[quality] / Math.max(device.width * device.height, 1)))
  const share = most * scale
  return { width: Math.max(1, Math.round(device.width * share)), height: Math.max(1, Math.round(device.height * share)) }
}

/** How many times larger the picture is drawn than it is shown, in each direction. */
export const oversampling = ({ width, height }) => Math.min(1.5, Math.max(1, Math.sqrt(FINE / (width * height))))
export const firstStep = (quality) => STEPS[quality][0]

const WINDOW = 45 // frames that are judged together
const SLOW = 21, CALM = 18 // milliseconds of the typical frame
const UNEVEN = 18.8 // mean without the three longest frames: some are missed. Reason enough for simpler effects, not for a softer picture
const FIRST_WAIT = 6e3, LONGEST_WAIT = 12e4 // calm time before the next better step is tried
const TRIAL = 5e3 // a better step that gets slow this soon has failed, and the next try comes later

// Calls onStep({ effort, scale, fine }) to save time when frames stay slow, and to go back up after a calm while.
export function createFrameWatch(quality, onStep) {
  const steps = STEPS[quality], times = []
  let step = 0, skip = 50, slow = 0, calm = 0, wait = FIRST_WAIT, since = Infinity
  const change = (next) => {
    step = next
    skip = 25
    slow = calm = 0
    onStep(steps[step])
  }
  return {
    add(ms) {
      if (ms > 250) return // The tab was in the background.
      since += ms
      if (skip > 0) return void skip--
      times.push(ms)
      if (times.length < WINDOW) return
      const median = times.sort((a, b) => a - b)[WINDOW >> 1], long = median * WINDOW
      const mean = times.slice(0, -3).reduce((sum, time) => sum + time, 0) / (WINDOW - 3)
      times.length = 0
      slow = median > SLOW || (mean > UNEVEN && steps[step + 1]?.scale === steps[step].scale) ? slow + 1 : 0
      calm = median < CALM && mean < UNEVEN ? calm + long : 0
      // One slow moment, such as another program that starts, is not a reason to change the picture.
      if (slow > 1 && step < steps.length - 1) {
        if (since < TRIAL) wait = Math.min(wait * 3, LONGEST_WAIT)
        since = Infinity
        change(Math.min(step + (median > SLOW * 1.8 ? 2 : 1), steps.length - 1))
      } else if (calm > wait && step > 0) {
        since = 0
        change(step - 1)
      } else if (since > TRIAL * 4 && step === 0) wait = FIRST_WAIT
    },
    reset() { times.length = 0; skip = 50; slow = calm = 0 },
  }
}
