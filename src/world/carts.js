// The mine railway: a loop of points one stud apart, and carts that run on it. They slow down in the bends, take a load at the building
// site and tip it at the pawn shop. Everything follows from the time, so the carts can never meet.
import * as THREE from 'three'

export const CARTS = 4
const FAST = 23, GRIP = 26, PUSH = 7, PAUSE = 6, READY = 1.5, WHEEL = 0.87 // studs and seconds
const STOPS = [[218, 11], [315, 13]] // load, tip
const SEAT = new THREE.Vector3(-4.6, 9.4, 0)

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export function createCarts(points) {
  const n = points.length / 3, at = (i, k) => points[((i % n + n) % n) * 3 + k]
  const stops = STOPS.map(([x, z]) => {
    let best = 0
    for (let i = 1; i < n; i++) if (Math.hypot(at(i, 0) - x, at(i, 2) - z) < Math.hypot(at(best, 0) - x, at(best, 2) - z)) best = i
    return best
  })
  const heading = (i) => Math.atan2(at(i + 3, 2) - at(i - 3, 2), at(i + 3, 0) - at(i - 3, 0))
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
  const bend = Array.from({ length: n }, (_, i) => wrap(heading(i + 4) - heading(i - 4)) / 8)
  // How fast it may go in every place, then what it can reach by speeding up and braking.
  const speed = bend.map((b, i) => (stops.includes(i) ? 0.9 : Math.min(FAST, Math.sqrt(GRIP / Math.max(Math.abs(b), 0.001)))))
  for (let i = 0; i < 2 * n; i++) speed[(i + 1) % n] = Math.min(speed[(i + 1) % n], Math.sqrt(speed[i % n] ** 2 + 2 * PUSH))
  for (let i = 2 * n; i > 0; i--) speed[(i - 1) % n] = Math.min(speed[(i - 1) % n], Math.sqrt(speed[i % n] ** 2 + 2 * PUSH))
  const reach = [0] // when it gets to every point, and the pauses
  for (let i = 0; i < n; i++) reach.push(reach[i] + 2 / (speed[i] + speed[(i + 1) % n]) + (stops.includes(i) ? PAUSE : 0))
  const lap = reach[n], [load, tip] = stops

  const uniforms = {
    uCart: { value: Array.from({ length: CARTS }, () => new THREE.Vector4()) }, // place, and how far the tub is tipped
    uCartTurn: { value: Array.from({ length: CARTS }, () => new THREE.Vector4(0, 0, 0, 1)) },
    uCartGo: { value: Array.from({ length: CARTS }, () => new THREE.Vector2()) }, // angle of the wheels, how full it is
    uCartLamp: { value: Array.from({ length: CARTS }, () => new THREE.Vector3()) },
    uToss: { value: [0, 1].map((k) => new THREE.Vector4(at(stops[k], 0), at(stops[k], 1), at(stops[k], 2), 0)) }, // where stones fly, and whether
  }
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), basis = new THREE.Matrix4(), turn = new THREE.Quaternion()

  // Whole and broken part of the way, and how much of a pause is over.
  function where(time) {
    const t = (time % lap + lap) % lap
    let low = 0, high = n
    while (high - low > 1) { const middle = (low + high) >> 1; if (reach[middle] <= t) low = middle; else high = middle }
    const rest = t - reach[low], still = stops.includes(low) ? PAUSE : 0
    return { i: low, part: Math.max(0, rest - still) / (reach[low + 1] - reach[low] - still), pause: still ? Math.min(1, rest / still) : 0 }
  }

  const between = (list, i, part) => list[i] + (list[(i + 1) % n] - list[i]) * part
  const soft = bend.map((_, i) => { let sum = 0; for (let k = -6; k <= 6; k++) sum += bend[(i + k + n) % n] * speed[(i + k + n) % n] ** 2; return sum / 13 })

  let plan = { from: 0, travel: 0, start: 0, add: 0 }
  const shift = (time) => plan.start + plan.add * (plan.travel ? smooth(0, 1, (time - plan.from) / plan.travel) : 1)

  return {
    uniforms,
    update(now) {
      const time = now + shift(now)
      for (const toss of uniforms.uToss.value) toss.w = 0
      for (let c = 0; c < CARTS; c++) {
        const { i, part, pause } = where(time + lap / CARTS * c), far = i + part, going = between(speed, i, part)
        const cart = uniforms.uCart.value[c]
        const spot = (d, out) => { const s = far + d + n, whole = Math.floor(s); return out.set(...[0, 1, 2].map((k) => at(whole, k) + (at(whole + 1, k) - at(whole, k)) * (s - whole))) }
        // Both axles stand on the rails, so the cart turns and climbs with them. It leans out of the bend, and shakes a little when it is fast.
        spot(2.4, x).sub(spot(-2.4, y)).normalize()
        z.crossVectors(x, y.set(0, 1, 0)).normalize()
        y.crossVectors(z, x)
        const lean = between(soft, i, part) * 0.0042 + 0.006 * Math.sin(far * 0.9) * going / FAST
        basis.makeBasis(x, y, z)
        uniforms.uCartTurn.value[c].copy(turn.setFromRotationMatrix(basis).multiply(new THREE.Quaternion().setFromAxisAngle(x.set(1, 0, 0), -lean)))
        spot(0, x)
        const full = i === load ? smooth(0.12, 0.9, pause) : i === tip ? 1 - smooth(0.25, 0.6, pause) : (i > load) === (i < tip) === (load < tip) ? 1 : 0
        const tipped = i === tip ? smooth(0.05, 0.35, pause) * (1 - smooth(0.68, 0.95, pause)) : 0
        cart.set(x.x, x.y + 0.03 * Math.sin(far * 2.1) * going / FAST, x.z, -tipped)
        uniforms.uCartGo.value[c].set(-(far % n) / WHEEL, full)
        uniforms.uCartLamp.value[c].set(5.4, 4.05, 0).applyQuaternion(turn).add(x)
        if (i === load) uniforms.uToss.value[0].w = smooth(0.03, 0.1, pause) * (1 - smooth(0.86, 0.95, pause))
        if (i === tip) uniforms.uToss.value[1].w = smooth(0.2, 0.28, pause) * (1 - smooth(0.6, 0.72, pause))
      }
    },
    /**
     * Somebody gets in, and arrives in so many seconds. The clock of the carts goes a little faster or slower on the way there, so that
     * one of them is loaded by then and leaves READY seconds later. Returns that cart.
     */
    board(time, travel) {
      let best = 0, least = Infinity
      for (let c = 0; c < CARTS; c++) {
        const wait = ((reach[load] + PAUSE - time - shift(time) - lap / CARTS * c) % lap + lap) % lap, add = wait - READY - travel
        // Never backwards.
        for (const one of [add, add + lap]) if (one >= -0.6 * travel && Math.abs(one) < Math.abs(least)) { least = one; best = c }
      }
      plan = { from: time, travel, start: shift(time), add: least }
      return best
    },
    /** Where the seat is while a cart stands at the building site. */
    station(eye) {
      const now = plan
      plan = { from: 0, travel: 0, start: 0, add: 0 }
      this.update(reach[load] + PAUSE / 2)
      this.seat(0, eye)
      plan = now
    },
    /** Where somebody sits who rides in a cart, and where they look: along the rails. */
    seat(c, eye) {
      const { x: qx, y: qy, z: qz, w } = uniforms.uCartTurn.value[c]
      turn.set(qx, qy, qz, w)
      x.set(1, 0, 0).applyQuaternion(turn)
      eye.copy(SEAT).applyQuaternion(turn).add(z.copy(uniforms.uCart.value[c]))
      return { eye, turn: Math.atan2(-x.x, -x.z), tilt: Math.asin(x.y) * 0.8 - 0.20 }
    },
  }
}
