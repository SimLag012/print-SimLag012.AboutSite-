// A way for the camera from one spot of the cave to another that keeps clear of rocks and roofs: a search on a coarse grid, then
// straight pieces where nothing is in between, with round corners.
import * as THREE from 'three'

const CELL = 4, MARGIN = 3.4 // studs
const LOW = [136, 0, -178], CELLS = [89, 27, 94], [NX, NY, NZ] = CELLS
const EAGER = 1.4 // the search prefers steps towards the goal, which is much quicker and hardly longer
const STEPS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z, Math.hypot(x, y, z)]))).filter(([, , , far]) => far)
const COST = [1, 4, 60] // of a step in the open, close to a block, and through one: only the ends of a way may have no better choice

/** boxes: arrays of the file, in 1/50 of a stud. */
export function createRoutes({ places, sizes, turns, kinds, count }) {
  const solid = new Uint8Array(NX * NY * NZ), place = new THREE.Vector3(), half = new THREE.Vector3(), spin = new THREE.Quaternion(), axis = new THREE.Vector3(), at = new THREE.Vector3()
  const index = (x, y, z) => x + NX * (y + NY * z)
  for (let i = 0; i < count; i++) {
    half.fromArray(sizes, i * 3).divideScalar(100)
    if (kinds[i * 2 + 1] > 3 || Math.max(half.x, half.y, half.z) < 0.7) continue
    place.fromArray(places, i * 3).divideScalar(50)
    spin.fromArray(turns, i * 4).normalize()
    const reach = [0, 0, 0]
    for (const [k, name] of ['x', 'y', 'z'].entries()) {
      axis.set(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0).applyQuaternion(spin)
      axis.toArray().forEach((v, j) => { reach[j] += Math.abs(v) * (half[name] + MARGIN) })
    }
    const [a, b] = [-1, 1].map((side) => place.toArray().map((v, j) => Math.min(CELLS[j] - 1, Math.max(0, Math[side < 0 ? 'ceil' : 'floor']((v + side * reach[j] - LOW[j]) / CELL - 0.5)))))
    spin.conjugate()
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) {
      at.set(LOW[0] + (x + 0.5) * CELL, LOW[1] + (y + 0.5) * CELL, LOW[2] + (z + 0.5) * CELL).sub(place).applyQuaternion(spin)
      const away = Math.max(Math.abs(at.x) - half.x, Math.abs(at.y) - half.y, Math.abs(at.z) - half.z), cell = index(x, y, z)
      if (away < MARGIN) solid[cell] = Math.max(solid[cell], away < 1.5 ? 2 : 1)
    }
  }

  const cellOf = (p) => index(...p.toArray().map((v, k) => Math.min(CELLS[k] - 1, Math.max(0, Math.floor((v - LOW[k]) / CELL)))))
  const parts = (i) => [i % NX, Math.floor(i / NX) % NY, Math.floor(i / NX / NY)]
  const middle = (i) => new THREE.Vector3(...parts(i).map((v, k) => LOW[k] + (v + 0.5) * CELL))
  const free = (p, q) => {
    const steps = Math.ceil(p.distanceTo(q))
    for (let i = 0; i <= steps; i++) if (solid[cellOf(at.lerpVectors(p, q, i / steps))]) return false
    return true
  }

  function search(start, goal) {
    const cost = new Float64Array(solid.length).fill(Infinity), before = new Int32Array(solid.length), done = new Uint8Array(solid.length), heap = [[0, start]]
    const push = (item) => { let i = heap.push(item) - 1; while (i && heap[(i - 1) >> 1][0] > item[0]) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1 } heap[i] = item }
    const pop = () => {
      const top = heap[0], last = heap.pop()
      if (!heap.length) return top
      let i = 0
      for (;;) {
        let k = 2 * i + 1
        if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++
        if (k >= heap.length || heap[k][0] >= last[0]) break
        heap[i] = heap[k]
        i = k
      }
      heap[i] = last
      return top
    }
    const [ex, ey, ez] = parts(goal)
    cost[start] = 0
    while (heap.length) {
      const [, i] = pop()
      if (i === goal) break
      if (done[i]) continue
      done[i] = 1
      const [x, y, z] = parts(i)
      for (const [dx, dy, dz, far] of STEPS) {
        const u = x + dx, v = y + dy, w = z + dz
        if (u < 0 || v < 0 || w < 0 || u >= NX || v >= NY || w >= NZ) continue
        const j = index(u, v, w), all = cost[i] + far * COST[solid[j]]
        if (all >= cost[j]) continue
        cost[j] = all
        before[j] = i
        push([all + EAGER * Math.hypot(u - ex, v - ey, w - ez), j])
      }
    }
    const way = []
    for (let i = goal; i !== start; i = before[i]) way.push(middle(i))
    return way.reverse()
  }

  /** A curve from one place to the other. */
  return function route(from, to) {
    let points = [from.clone(), to.clone()]
    if (!free(from, to)) {
      const all = [from.clone(), ...search(cellOf(from), cellOf(to)).slice(0, -1), to.clone()]
      points = [all[0]]
      for (let i = 0; i < all.length - 1;) {
        let next = all.length - 1
        while (next > i + 1 && !free(all[i], all[next])) next--
        points.push(all[next])
        i = next
      }
      for (let k = 0; k < 3; k++) {
        points = points.flatMap((p, i) => {
          if (!i || i === points.length - 1) return [p]
          const [q, r] = [points[i - 1], points[i + 1]].map((other) => p.clone().lerp(other, 0.25))
          return free(q, r) ? [q, r] : [p]
        })
      }
    }
    const far = [0]
    for (let i = 1; i < points.length; i++) far.push(far[i - 1] + points[i].distanceTo(points[i - 1]))
    const length = far.at(-1)
    return {
      length,
      at(share, out) {
        const d = Math.min(1, Math.max(0, share)) * length
        let i = 1
        while (i < far.length - 1 && far[i] < d) i++
        return out.lerpVectors(points[i - 1], points[i], length ? (d - far[i - 1]) / (far[i] - far[i - 1] || 1) : 1)
      },
    }
  }
}
