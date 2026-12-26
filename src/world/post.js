// Multisampled target, with enough bits for the slow gradients of the dark rooms (see encode() in studio.js), then one final pass: vignette and grain.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

export function createPost(renderer, { quality, studio }) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality === 'low' ? 2 : 4 })
  const uniforms = { uScene: { value: target.texture }, uSeed: { value: 0 }, uReveal: { value: 1 }, uWall: studio.uWall, uHeld: { value: null }, uHold: { value: 0 } }
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uScene; uniform sampler2D uHeld; uniform float uSeed, uReveal, uHold; uniform vec3 uWall; varying vec2 vUv;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 color = texture2D(uScene, vUv).rgb;
        if (uHold > 0.0) color = mix(color, texture2D(uHeld, vUv).rgb, uHold);
        color *= color;
        color = mix(vec3(0.70, 0.705, 0.715) * min(uWall, 1.0), color, uReveal);
        vec2 off = vUv - 0.5;
        color *= 1.0 - 0.18 * smoothstep(0.10, 0.55, dot(off, off));
        gl_FragColor = linearToOutputTexel(vec4(color, 1.0));
        float grain = hash(gl_FragCoord.xy + uSeed * 61.0) + hash(gl_FragCoord.yx + 17.0 + uSeed * 37.0) - 1.0;
        gl_FragColor.rgb += grain * 0.004;
      }`,
  })
  const copy = new THREE.ShaderMaterial({ uniforms: { uScene: uniforms.uScene }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: material.vertexShader,
    fragmentShader: 'uniform sampler2D uScene; varying vec2 vUv; void main() { gl_FragColor = texture2D(uScene, vUv); }' })
  let held = null
  const quad = new FullScreenQuad(material), size = new THREE.Vector2()
  return {
    uniforms,
    target,
    // over: how many times larger than the screen the scene is drawn. The final pass averages it.
    resize(over) { renderer.getDrawingBufferSize(size).multiplyScalar(over).round(); target.setSize(size.x, size.y); return size },
    // Keeps the last frame, for a cross-fade in place of a movement: lower uHold from 1 to 0.
    hold() {
      held ??= new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
      held.setSize(target.width, target.height)
      uniforms.uHeld.value = held.texture
      uniforms.uHold.value = 1
      quad.material = copy
      renderer.setRenderTarget(held)
      quad.render(renderer)
      quad.material = material
    },
    render(scene, camera) {
      renderer.setRenderTarget(target)
      studio.uEncode.value = 1
      renderer.render(scene, camera)
      studio.uEncode.value = 0
      uniforms.uSeed.value = (uniforms.uSeed.value + 7.13) % 97
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
    dispose() { target.dispose(); held?.dispose(); copy.dispose(); material.dispose(); quad.dispose() },
  }
}
