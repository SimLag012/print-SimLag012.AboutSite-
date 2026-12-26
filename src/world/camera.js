// Camera path. azimuth and elevation in degrees around the glass; x and y shift the glass in the frame, in half widths and heights.
// half: half the width of the form, which must fit on a narrow screen.
import * as THREE from 'three'

const SHOTS = {
  arrival: { azimuth: -4, elevation: 1.2, distance: 5.2, x: 0.22, y: 0.17, half: 1.42 },
  afterfire: { azimuth: 8, elevation: 5, distance: 5.4, x: 0, y: 0.04, half: 1.0 },
  metashape: { azimuth: -28, elevation: 3, distance: 5.6, x: 0, y: 0.03, half: 0.5 },
  'urban-analyzer': { azimuth: 32, elevation: 26, distance: 5.9, x: 0, y: 0.03, half: 1.2 },
  stoneks: { azimuth: -26, elevation: 12, distance: 6.0, x: 0, y: 0.04, half: 1.2 },
  homelab: { azimuth: -27, elevation: 13, distance: 6.3, x: 0, y: 0.04, half: 1.2 },
  about: { azimuth: 34, elevation: 8, distance: 6.6, x: 0.30, y: 0.04, half: 1.0 },
  contact: { azimuth: -8, elevation: 1.5, distance: 6.4, x: 0.14, y: 0.12, half: 1.42 },
}
const PANEL = { width: 608, from: 1024 } // the page's project panel, in CSS pixels; below `from` it covers the whole width
const FOV = 28
const RAD = Math.PI / 180

export function createCameraPath(stops) {
  const keys = [{ at: 0.03, ...SHOTS.arrival }, ...stops.map(({ slug, progress }) => ({ at: progress, ...(SHOTS[slug] ?? { ...SHOTS.arrival, x: 0 }) })),
    { at: 0.84, ...SHOTS.about }, { at: 0.98, ...SHOTS.contact }]
  const shot = {}, rig = new THREE.Vector2()
  return {
    fov: FOV,
    sample(p) {
      let i = 0
      while (i < keys.length - 2 && p > keys[i + 1].at) i++
      const a = keys[i], b = keys[i + 1], t = Math.min(Math.max((p - a.at) / (b.at - a.at), 0), 1), k = t * t * t * (t * (t * 6 - 15) + 10)
      for (const key in a) shot[key] = a[key] + (b[key] - a[key]) * k
      return shot
    },
    // Portrait screens step back until the glass fits, and lose the sideways shift. open: 0..1 towards the flat view of a pane.
    place(camera, shot, { dx = 0, dy = 0, open = 0, pane, width }) {
      const wide = Math.min(Math.max((camera.aspect - 0.9) / 0.5, 0), 1)
      let azimuth = shot.azimuth * RAD, elevation = Math.max(shot.elevation * RAD + dy, -0.02)
      const tan = Math.tan(FOV * RAD / 2)
      let back = Math.max(shot.distance, shot.half / (tan * camera.aspect * 0.84), camera.aspect < 1 ? 1 / (tan * 0.52) : 0), x = shot.x * wide, y = shot.y
      if (open > 0) {
        // Head on, so that the screenshot stays rectangular, and centred in the part of the screen that the page leaves free.
        const beside = width >= PANEL.from, free = beside ? 1 - PANEL.width / width : 1
        const fit = Math.max(pane.width / (tan * camera.aspect * free * 0.88), pane.height / (tan * (beside ? 0.76 : 0.42)))
        const k = open * open * (3 - 2 * open)
        azimuth *= 1 - k
        elevation *= 1 - k
        back += (fit - back) * k
        x += (free - 1 - x) * k
        y += ((beside ? 0 : 0.42) - y) * k
      }
      const turn = azimuth + dx
      camera.position.set(Math.sin(turn) * Math.cos(elevation), Math.sin(elevation), Math.cos(turn) * Math.cos(elevation)).multiplyScalar(back)
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
      camera.projectionMatrix.elements[8] = -x
      camera.projectionMatrix.elements[9] = -y
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      camera.updateMatrixWorld()
      return rig.set(Math.cos(azimuth), Math.sin(azimuth))
    },
  }
}
