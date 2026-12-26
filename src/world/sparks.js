// Small lights that fly for a moment: embers, a report on its way, splinters of the crystal.
import * as THREE from 'three'

const COUNT = 420

export function createSparks() {
  const geometry = new THREE.BufferGeometry(), life = new Float32Array(COUNT), full = new Float32Array(COUNT).fill(1), velocity = new Float32Array(COUNT * 3)
  const attribute = (name, size) => {
    const item = new THREE.BufferAttribute(new Float32Array(COUNT * size), size)
    item.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute(name, item)
    return item
  }
  const position = attribute('position', 3), colour = attribute('aColour', 3), size = attribute('aSize', 1)
  const uniforms = { uHeight: { value: 1 } }
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec3 aColour; attribute float aSize; uniform float uHeight; varying vec3 vColour;
      void main() { vColour = aColour; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uHeight * projectionMatrix[1][1] / gl_Position.w; }`,
    fragmentShader: `varying vec3 vColour;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0, core = smoothstep(0.45, 0.05, r), halo = pow(max(1.0 - r, 0.0), 2.5); gl_FragColor = vec4(vColour * (halo * 0.7 + core) + core * 0.4 * max(vColour.r, vColour.g), 1.0); }`,
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  points.visible = false
  points.renderOrder = 2
  let next = 0
  const tints = new Float32Array(COUNT * 3), sizes = new Float32Array(COUNT)

  return {
    points,
    add(at, move, seconds, radius, tint) {
      const i = next
      next = (next + 1) % COUNT
      at.toArray(position.array, i * 3)
      velocity.set(move, i * 3)
      tints.set(tint, i * 3)
      life[i] = full[i] = seconds
      sizes[i] = radius
      points.visible = true
    },
    update(delta, height) {
      if (!points.visible) return
      uniforms.uHeight.value = height
      let alive = 0
      for (let i = 0; i < COUNT; i++) {
        life[i] = Math.max(0, life[i] - delta)
        const left = life[i] / full[i]
        if (left > 0) alive++
        for (let k = 0; k < 3; k++) {
          position.array[i * 3 + k] += velocity[i * 3 + k] * delta
          colour.array[i * 3 + k] = tints[i * 3 + k] * Math.min(left * 2, 1)
        }
        size.array[i] = left > 0 ? sizes[i] * (0.5 + 0.5 * left) : 0
      }
      for (const item of [position, colour, size]) item.needsUpdate = true
      points.visible = alive > 0
    },
    dispose() { geometry.dispose(); material.dispose() },
  }
}
