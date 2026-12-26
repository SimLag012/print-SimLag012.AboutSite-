// The pointer pulls the ribbon like a string. When it leaves, the ribbon rings and settles.
import * as THREE from 'three'

const STIFF = 170, DRAG = 2.4 // about two swings a second, quiet after two seconds
const REACH = 0.55, MOST = 0.24
const MEMORY = 2.4 // seconds of movement that the last ribbon repeats
const smooth = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * x * (x * (x * 6 - 15) + 10) }
// Height of the resting ribbon, as in form() in forms.js.
const ribbonY = (s) => -0.06 - 0.21 * Math.exp(-(((s + 0.36) / 0.36) ** 2)) + 0.27 * smooth(-0.55, 0.75, s)

export function createString(pull) {
  const offset = new THREE.Vector3(), speed = new THREE.Vector3(), goal = new THREE.Vector3(), hit = new THREE.Vector3(), at = new THREE.Vector2()
  const samples = []
  let place = 0, clock = 0, moved = -10

  return {
    update(delta, pointer, camera, echo) {
      clock += delta
      const last = samples.at(-1)
      if (!last || Math.hypot(pointer.x - last.x, pointer.y - last.y) > 0.004) {
        moved = clock
        samples.push({ x: pointer.x, y: pointer.y, t: clock })
        while (samples[0].t < clock - MEMORY) samples.shift()
      }
      at.copy(pointer)
      let strength = 1
      const still = clock - moved - 1.2
      if (echo && still > 0 && samples.length > 4) {
        const span = moved - samples[0].t, round = Math.floor(still / (span + 1)), t = samples[0].t + Math.min(still % (span + 1), span)
        const sample = samples.findLast((s) => s.t <= t)
        at.set(sample.x, sample.y)
        strength = round > 5 ? 0 : 0.8 ** round
      }
      // Where the line of sight crosses the plane through the glass.
      hit.set(at.x, at.y, 0.5).unproject(camera).sub(camera.position)
      hit.multiplyScalar(-camera.position.z / hit.z).add(camera.position)
      const s = Math.min(Math.max(hit.x / 1.36, -0.95), 0.95)
      goal.set(hit.x - s * 1.36, hit.y - ribbonY(s), 0)
      const far = goal.length(), hold = Math.exp(-((far / REACH) ** 2)) * strength
      goal.multiplyScalar(Math.min(0.6, MOST / Math.max(far, 1e-3)) * hold)
      goal.z = 0.10 * hold
      place += (s - place) * (1 - Math.exp(-delta * 9 * hold))
      for (let left = delta; left > 0; left -= 1 / 120) {
        const step = Math.min(left, 1 / 120)
        speed.addScaledVector(goal, STIFF * step).addScaledVector(offset, -STIFF * step).multiplyScalar(Math.exp(-DRAG * step))
        offset.addScaledVector(speed, step)
      }
      pull.set(place, offset.x, offset.y, offset.z)
    },
  }
}
