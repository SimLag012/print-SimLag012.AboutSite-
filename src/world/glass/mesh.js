// One cell: two faces and a rim around them. aGrid: s and t in -1..1, part (0 face, 1 end rim, 2 side rim), rim angle.
// aCell: column and row.
import * as THREE from 'three'
import { COLS, ROWS } from './forms.js'

const RIM = [-90, -62, -36, -14, 14, 36, 62, 90].map((a) => a * Math.PI / 180)
const DETAIL = { high: [14, 8], medium: [12, 7], low: [8, 7] }

/** first: the column to start with. */
export function createCellGeometry(quality, first = 0) {
  const [nx, ny] = DETAIL[quality]
  const grid = [], index = []
  const s = (i) => i / nx * 2 - 1, t = (j) => -Math.cos(j / ny * Math.PI)
  const patch = (columns, lines, vertex, flip) => {
    const base = grid.length / 4
    for (let j = 0; j <= lines; j++) for (let i = 0; i <= columns; i++) grid.push(...vertex(i, j))
    for (let j = 0; j < lines; j++) for (let i = 0; i < columns; i++) {
      const a = base + j * (columns + 1) + i, b = a + 1, c = a + columns + 1, d = c + 1
      index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
    }
  }
  patch(nx, ny, (i, j) => [s(i), t(j), 0, Math.PI / 2], false)
  patch(nx, ny, (i, j) => [s(i), t(j), 0, -Math.PI / 2], true)
  const last = RIM.length - 1
  patch(ny, last, (j, k) => [1, t(j), 1, RIM[k]], false)
  patch(ny, last, (j, k) => [-1, t(j), 1, RIM[k]], true)
  patch(nx, last, (i, k) => [s(i), 1, 2, RIM[k]], true)
  patch(nx, last, (i, k) => [s(i), -1, 2, RIM[k]], false)
  const geometry = new THREE.InstancedBufferGeometry()
  const cells = Array.from({ length: ROWS * COLS }, (_, i) => [i % COLS, Math.floor(i / COLS)]).filter(([column]) => column >= first)
  geometry.instanceCount = cells.length
  geometry.setIndex(index)
  geometry.setAttribute('aGrid', new THREE.Float32BufferAttribute(grid, 4))
  geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cells.flat()), 2))
  return geometry
}
