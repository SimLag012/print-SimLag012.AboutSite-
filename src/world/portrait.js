// The portrait in the opening of the blades. It is part of the wall behind the glass, so the blades bend and colour what they cover.
import * as THREE from 'three'
import file from '../assets/portrait.webp'

const TALL = 1.42, HEAD = 0.315 // height of the photo in the scene, middle of the head from its top
const AT = new THREE.Vector3(0.045, -0.01, -0.12)

export const portraitGlsl = /* glsl */ `
  uniform sampler2D uFace; uniform vec4 uFaceAt; uniform float uFaceOn; // uFaceAt: middle of the head, width and height on the screen
  // rgb over the room, and how much of it is the person.
  vec4 portrait(vec3 room, vec2 at) {
    if (uFaceOn <= 0.0) return vec4(room, 0.0);
    vec2 p = (at - uFaceAt.xy) / uFaceAt.zw + vec2(0.5, ${(1 - HEAD).toFixed(4)});
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return vec4(room, 0.0);
    vec4 face = texture2D(uFace, p);
    // The shoulders end behind the blades, before the gaps between their tips.
    float a = face.a * uFaceOn * smoothstep(0.80, 0.56, length(p - vec2(0.5, ${(1 - HEAD).toFixed(4)})) * ${TALL.toFixed(3)});
    return vec4(mix(room, face.rgb * 1.12, a), a);
  }
`

export function createPortrait({ onChange }) {
  const nothing = new THREE.DataTexture(new Uint8Array(4), 1, 1), spot = new THREE.Vector3()
  nothing.needsUpdate = true
  const uniforms = { uFace: { value: nothing }, uFaceAt: { value: new THREE.Vector4(0.5, 0.5, 1, 1) }, uFaceOn: { value: 0 } }
  let texture = null, disposed = false
  new THREE.TextureLoader().load(file, (loaded) => {
    if (disposed) return loaded.dispose()
    texture = loaded
    texture.colorSpace = THREE.SRGBColorSpace
    uniforms.uFace.value = texture
    onChange()
  })
  return {
    uniforms,
    // share: 0 while the blades are closed or away.
    update(camera, share) {
      uniforms.uFaceOn.value = texture ? share : 0
      if (!uniforms.uFaceOn.value) return
      const tall = TALL * camera.projectionMatrix.elements[5] / camera.position.distanceTo(AT) / 2
      spot.copy(AT).project(camera)
      uniforms.uFaceAt.value.set(spot.x / 2 + 0.5, spot.y / 2 + 0.5, tall / camera.aspect, tall)
    },
    dispose() { disposed = true; texture?.dispose(); nothing.dispose() },
  }
}
