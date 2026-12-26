// Where a line of sight meets the glass. These follow the shapes that forms.js draws on the GPU.
import * as THREE from 'three'
import { COLS, CRYSTALS, FORMS, ROWS } from './forms.js'

const LEAF = { roll: 0.62, length: 1.12, whole: FORMS.leaf.plan[1] * ROWS }
const box = new THREE.Box3(), hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
const fract = (x) => x - Math.floor(x)
const hash = (x, y) => {
  const a = fract(x * 0.1031), b = fract(y * 0.1031), d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33)
  return fract((a + d + b + d) * (a + d))
}

const leafWidth = (s) => {
  const blade = Math.min(Math.max((s + 0.6) / 1.6, 0), 1)
  return LEAF.whole * (0.03 + 1.02 * Math.max(Math.sin(Math.PI * blade ** 0.7), 0) ** 0.92) * Math.cos(0.42 - 0.42 * s)
}
const leafLine = (s) => 0.1 * Math.sin(s * 2.4 + 0.3)
const [cos, sin] = [Math.cos(LEAF.roll), Math.sin(LEAF.roll)]

/** The point of the leaf at s along it (-1..1) and across it (-1..1). */
export function leafPoint(s, across, target) {
  const x = s * LEAF.length, y = leafLine(s) + across * leafWidth(s)
  return target.set(cos * x - sin * y, sin * x + cos * y, 0.03)
}
function pickLeaf(ray) {
  if (!ray.intersectPlane(plane, hit)) return null
  const s = (cos * hit.x + sin * hit.y) / LEAF.length, across = (cos * hit.y - sin * hit.x - leafLine(s)) / leafWidth(s)
  return s > -0.75 && s < 1.02 && Math.abs(across) < 1.12 ? { x: s, y: Math.min(Math.max(across, -1), 1) } : null
}

const blockHeight = (col, row) => {
  const h = hash(col * 7.3 + 2, row * 7.3 + 2)
  return 0.1 + 0.72 * h * h * (1 - 0.13 * Math.hypot(col - 3.4, row - 2.6)) + 0.12 * h
}
const crystals = CRYSTALS.map(({ foot, lean, long, wide }) => {
  const from = new THREE.Vector3(...foot)
  return { from, to: new THREE.Vector3(...lean).setLength(long).add(from), wide }
})
const column = (col, length) => (col - (COLS - 1) / 2) * 2 * length / COLS

/** Middle of the top of a part: a block of the city or a crystal. */
export function topOf(form, index, target) {
  const col = index % COLS, row = Math.floor(index / COLS)
  if (form === 'blocks') return target.set(column(col, FORMS.blocks.plan[0]), -0.45 + blockHeight(col, row), ((ROWS - 1) / 2 - row) * FORMS.blocks.cut[2])
  return target.copy(crystals[index].to)
}

const BOXES = {
  rack: { count: ROWS, set(i, { plan: [x, z, y], cut: [, , gap] }, slide) {
    const middle = (i - (ROWS - 1) / 2) * gap
    box.min.set(-x, middle - y / 2, -z)
    box.max.set(x, middle + y / 2, z + 0.30 * slide[i])
  } },
  blocks: { count: ROWS * COLS, set(i, { plan: [length, depth] }) {
    topOf('blocks', i, hit)
    box.min.set(hit.x - length / COLS, -0.45, hit.z - depth)
    box.max.set(hit.x + length / COLS, hit.y, hit.z + depth)
  } },
}

/** The part of a form that a ray meets first, or null: a place on the leaf, or the number of a slab, block or crystal. */
export function pickPart(form, ray, slide) {
  if (form === 'leaf') return pickLeaf(ray)
  if (form === 'soft') return ray.distanceToPoint(hit.set(0, 0, 0)) < 0.7 ? { index: 0 } : null
  let found = null, nearest = Infinity
  if (form === 'crystal') {
    crystals.forEach(({ from, to, wide }, index) => {
      const near = Math.sqrt(ray.distanceSqToSegment(from, to, null, hit)), far = hit.distanceTo(ray.origin)
      if (near < wide * 1.15 && far < nearest) { nearest = far; found = { index } }
    })
    return found
  }
  const boxes = BOXES[form]
  if (!boxes) return null
  for (let i = 0; i < boxes.count; i++) {
    boxes.set(i, FORMS[form], slide)
    if (!ray.intersectBox(box, hit)) continue
    const far = hit.distanceTo(ray.origin)
    if (far < nearest) { nearest = far; found = { index: i } }
  }
  return found
}

/** The number of the blade that a ray meets, or null. Where two overlap, the one whose middle is nearer. */
export function pickBlade(ray) {
  if (!ray.intersectPlane(plane, hit)) return null
  let found = null, nearest = 1
  for (let i = 0; i < COLS; i++) {
    const angle = (i + 0.5) / COLS * 2 * Math.PI, c = Math.cos(angle), s = Math.sin(angle)
    const out = c * hit.x + s * hit.y, along = (c * hit.y - s * hit.x) / 0.52, y = (out - 0.66 + 0.16 * along + 0.12 * along * along) / 0.3
    if (Math.abs(y) < 1 && Math.abs(along) < nearest) { nearest = Math.abs(along); found = i }
  }
  return found
}
