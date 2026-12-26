// Camera path. azimuth and elevation in degrees around the glass. size: half width and half height of the form, seen from there.
// A stop fits its form into the frame that the page leaves free for it (setFrames in index.js). Without a frame, distance, x and y
// place it: x and y shift the glass in half widths and heights of the screen; tall is y on an upright screen.
import * as THREE from 'three'

const SHOTS = {
  arrival: { azimuth: -14, elevation: 4, distance: 6.4, x: 0.40, y: 0.14, size: [1.05, 1.05] },
  afterfire: { azimuth: 8, elevation: 5, size: [1.0, 0.86] },
  metashape: { azimuth: -20, elevation: 4, size: [0.60, 1.01] },
  homelab: { azimuth: -27, elevation: 15, size: [1.16, 1.08] },
  'urban-analyzer': { azimuth: 32, elevation: 28, size: [1.16, 0.98] },
  stoneks: { azimuth: -16, elevation: 7, size: [0.98, 0.92] },
  about: { azimuth: 34, elevation: 8, size: [1.0, 0.86] },
  skills: { azimuth: 30, elevation: 9, size: [1.0, 0.86] },
  contact: { azimuth: -14, elevation: 4, distance: 6.4, x: 0.40, y: 0.14, tall: 0.36, size: [1.05, 1.05] },
}
const PANEL = { width: 608, from: 1024 } // the page's project panel, in CSS pixels; below `from` it covers the whole width
const FOV = 28, NEAREST = 3.6
const RAD = Math.PI / 180
const TAN = Math.tan(FOV * RAD / 2)
const GONE = 2.1 // a stop whose text needs the whole screen: the glass waits above it

export function createCameraPath(stops) {
  const keys = [{ at: 0.03, name: 'arrival' }, ...stops.map(({ slug, progress }) => ({ at: progress, name: slug })),
    { at: 0.7875, name: 'about' }, { at: 0.8625, name: 'skills' }, { at: 0.98, name: 'contact' }]
  const shot = {}, rig = new THREE.Vector2()

  return {
    fov: FOV,
    // frames: name -> { x, y, width, height } in CSS pixels, or null when the stop leaves no room for the glass.
    fit(frames, width, height) {
      const aspect = width / height, wide = Math.min(Math.max((aspect - 0.9) / 0.5, 0), 1)
      for (const key of keys) {
        const { azimuth, elevation, size: [w, h], ...plain } = SHOTS[key.name] ?? SHOTS.arrival, frame = frames[key.name]
        const place = { azimuth, elevation, distance: plain.distance ?? 6, x: (plain.x ?? 0) * wide, y: (aspect < 1 && plain.tall) || (plain.y ?? 0.04) }
        if (frame) {
          place.distance = Math.max(NEAREST, w / (TAN * aspect * frame.width / width), h / (TAN * frame.height / height))
          place.x = (frame.x * 2 + frame.width) / width - 1
          place.y = 1 - (frame.y * 2 + frame.height) / height
        } else {
          place.distance = Math.max(place.distance, w / (TAN * aspect * 0.84), aspect < 1 ? 1 / (TAN * 0.52) : 0)
          if (frame === null) place.y = GONE
        }
        key.goal = place
        key.shot ??= { ...place }
      }
    },
    // The frames change when the text next to the glass does, so the shots follow them: ease is 1 to jump.
    sample(p, ease) {
      for (const { shot: now, goal } of keys) for (const name in goal) now[name] += (goal[name] - now[name]) * ease
      let i = 0
      while (i < keys.length - 2 && p > keys[i + 1].at) i++
      const a = keys[i], b = keys[i + 1], t = Math.min(Math.max((p - a.at) / (b.at - a.at), 0), 1), k = t * t * t * (t * (t * 6 - 15) + 10)
      for (const key in a.shot) shot[key] = a.shot[key] + (b.shot[key] - a.shot[key]) * k
      return shot
    },
    // open: 0..1 towards the flat view of a pane.
    place(camera, shot, { dx = 0, dy = 0, open = 0, pane, width }) {
      let azimuth = shot.azimuth * RAD, elevation = Math.max(shot.elevation * RAD + dy, -0.02), { distance: back, x, y } = shot
      if (open > 0) {
        // Head on, so that the screenshot stays rectangular, and centred in the part of the screen that the page leaves free.
        const beside = width >= PANEL.from, free = beside ? 1 - PANEL.width / width : 1
        const fit = Math.max(pane.width / (TAN * camera.aspect * free * 0.88), pane.height / (TAN * (beside ? 0.76 : 0.42)))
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
