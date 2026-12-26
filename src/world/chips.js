// Chips that break off the crystal, fall and stay on the floor for a while.
import * as THREE from 'three'
import { FLOOR, studioGlsl } from './studio.js'

const COUNT = 24, REST = 9 // seconds on the floor

export function createChips(studio) {
  const shape = new THREE.OctahedronGeometry(0.05, 0)
  shape.scale(1, 0.62, 0.8)
  const material = new THREE.ShaderMaterial({
    uniforms: studio, toneMapped: false,
    vertexShader: 'varying vec3 vPos; void main() { vec4 p = instanceMatrix * vec4(position, 1.0); vPos = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 vPos; ${studioGlsl}
      void main() {
        vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos))), rd = normalize(vPos - cameraPosition);
        float f = 0.06 + 0.94 * pow(1.0 - abs(dot(n, rd)), 5.0);
        vec3 inside = studio(vPos, refract(rd, n, 0.72), 0.25) * vec3(0.20, 0.62, 1.0) + irradiance(n) * vec3(0.04, 0.34, 0.80) * 0.6 + vec3(0.01, 0.10, 0.22);
        gl_FragColor = vec4(encode(inside + studio(vPos, reflect(rd, n), 0.05) * f), 1.0);
      }`,
  })
  const mesh = new THREE.InstancedMesh(shape, material, COUNT)
  mesh.frustumCulled = false
  mesh.visible = false
  const chips = Array.from({ length: COUNT }, () => ({ age: Infinity, at: new THREE.Vector3(), speed: new THREE.Vector3(), turn: new THREE.Euler(), size: 1 }))
  const place = new THREE.Object3D()
  let next = 0

  return {
    mesh,
    add(at) {
      const chip = chips[next]
      next = (next + 1) % COUNT
      chip.age = 0
      chip.at.copy(at)
      chip.speed.set((Math.random() - 0.5) * 0.7 - at.x * 0.5, 0.7 + Math.random() * 0.7, 0.25 + Math.random() * 0.4)
      chip.turn.set(Math.random() * 6, Math.random() * 6, 0)
      chip.size = 0.7 + Math.random() * 0.8
      mesh.visible = true
    },
    clear() { for (const chip of chips) chip.age = Infinity },
    update(delta) {
      if (!mesh.visible) return
      let alive = 0
      chips.forEach((chip, i) => {
        chip.age += delta
        const { at, speed, turn } = chip, low = FLOOR + 0.03 * chip.size
        speed.y -= 4.6 * delta
        at.addScaledVector(speed, delta)
        if (at.y < low) {
          at.y = low
          speed.y *= -0.32
          if (speed.y < 0.15) speed.y = 0
          speed.x *= 0.6
          speed.z *= 0.6
        }
        const spin = speed.length() * delta * 3
        turn.x += spin
        turn.z += spin * 0.7
        if (chip.age < REST) alive++
        place.position.copy(at)
        place.rotation.copy(turn)
        place.scale.setScalar(chip.age < REST ? chip.size * Math.min(1, (REST - chip.age) * 2) : 0)
        place.updateMatrix()
        mesh.setMatrixAt(i, place.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.visible = alive > 0
    },
    dispose() { shape.dispose(); material.dispose(); mesh.dispose() },
  }
}
