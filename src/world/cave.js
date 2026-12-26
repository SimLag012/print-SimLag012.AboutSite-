// The cave of the game behind the glass: the real place in 3D, or screenshots of it on phones and small graphics cards.
// It opens like two eyelids, brightest around the glass and dark behind the text.
import * as THREE from 'three'

export const caveGlsl = /* glsl */ `
  uniform sampler2D uCave[2]; uniform float uCaveTurn, uCaveOpen, uCaveDeep, uScreen; uniform vec4 uCaveWindow; uniform vec2 uCaveDrift;
  const float PICTURE = 1.5525; // width by height of the screenshots
  vec3 cave(vec3 room, vec2 at) {
    if (uCaveOpen <= 0.0) return room;
    vec2 p = at - 0.5;
    float edge = 1.0;
    if (uCaveDeep < 0.5) {
      if (uScreen > 1.0) p *= uScreen > PICTURE ? vec2(1.0, PICTURE / uScreen) : vec2(uScreen / PICTURE, 1.0);
      else {
        // On a phone the picture stands around the glass and leaves the text on the plain room.
        p = vec2(p.x * uScreen / PICTURE, at.y - uCaveWindow.y) / 0.62;
        edge = smoothstep(0.5, 0.32, abs(p.y));
      }
      // The ground is near and moves more than the far wall.
      p = p * 0.92 + uCaveDrift * mix(0.25, 1.0, smoothstep(0.15, -0.5, p.y));
    }
    vec3 c = mix(texture2D(uCave[0], p + 0.5).rgb, texture2D(uCave[1], p + 0.5).rgb, uCaveTurn);
    float away = at.x - uCaveWindow.x, beside = away * (uCaveWindow.x < 0.5 ? 1.0 : -1.0) / uCaveWindow.z; // from 1 the text begins
    float far = length((at - uCaveWindow.xy) / uCaveWindow.zw), near = uCaveDeep > 0.5 ? smoothstep(1.2, 0.35, beside) : smoothstep(1.55, 0.7, far);
    float lids = smoothstep(0.0, 0.3, uCaveOpen * 2.2 - abs(at.y - uCaveWindow.y) * 1.4 - 0.5 * away * away);
    float foot = smoothstep(uCaveWindow.y - uCaveWindow.w * 1.15, uCaveWindow.y - uCaveWindow.w * 0.55, at.y); // the invitation stands there
    float head = smoothstep(0.90, 0.96, at.y), free = smoothstep(1.02, 0.55, uCaveDeep > 0.5 ? beside : far) * foot * (1.0 - head);
    c *= mix(0.12, 0.92, near) * mix(0.35, 1.0, foot);
    // The visitor can turn anything behind the text, so its brightness has a ceiling there that keeps the text readable.
    c /= 1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)) / (0.06 * pow(50.0, free));
    return mix(room, c, lids * edge);
  }
`

/** deep: in 3D. */
export function createCave({ renderer, deep, onChange }) {
  const nothing = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  nothing.needsUpdate = true
  const uniforms = {
    uCave: { value: [nothing, nothing] }, uCaveTurn: { value: 0 }, uCaveOpen: { value: 0 }, uCaveDeep: { value: 0 }, uScreen: { value: 1 },
    uCaveWindow: { value: new THREE.Vector4(0.5, 0.5, 0.5, 0.5) }, uCaveDrift: { value: new THREE.Vector2() },
  }
  const loaded = new Map(), centre = new THREE.Vector2(), drift = new THREE.Vector2()
  let shown = null, cavern = null, loading = false, disposed = false

  function get(src) {
    if (!loaded.has(src)) {
      loaded.set(src, null)
      new THREE.TextureLoader().load(src, (texture) => {
        if (!loaded.has(src)) return texture.dispose()
        texture.colorSpace = THREE.SRGBColorSpace
        loaded.set(src, texture)
        onChange()
      })
    }
    return loaded.get(src)
  }

  function enter() {
    loading = true
    const fail = (error) => { console.error('The cave in 3D could not load, showing pictures of it.', error); deep = false; leave(); onChange() }
    import('./cavern.js').then(({ createCavern }) => { if (loading && !disposed) cavern = createCavern({ renderer, onReady: onChange, onError: fail }) }).catch(fail)
  }
  function leave() {
    loading = false
    if (!cavern) return
    cavern.dispose()
    cavern = null
    uniforms.uCave.value = [nothing, nothing]
  }

  function showPicture({ places, place, open, near, delta, look, pointer }) {
    const { uCave, uCaveTurn, uCaveDrift } = uniforms, texture = near && places.length ? get(places[place]) : null
    if (near && open > 0.5) places.forEach(get)
    if (texture && texture !== shown) {
      // The picture that was on the wall becomes the first one, and the new one fades in over it.
      uCave.value = [shown ?? texture, texture]
      uCaveTurn.value = 0
      shown = texture
    }
    uCaveTurn.value = Math.min(1, uCaveTurn.value + delta / 1.1)
    drift.set(Math.sin(look.turn) * -0.030 + pointer.x * 0.010, Math.sin(look.tilt) * 0.03 + pointer.y * 0.006)
    uCaveDrift.value.lerp(drift, 1 - Math.exp(-delta * 4))
  }

  return {
    uniforms,
    fit({ x, y, width, height } = {}, screenWidth, screenHeight) {
      uniforms.uScreen.value = screenWidth / screenHeight
      if (width) uniforms.uCaveWindow.value.set((x + width / 2) / screenWidth, 1 - (y + height / 2) / screenHeight, width / screenWidth / 2, height / screenHeight / 2)
    },
    // open: 0..1. near and far: the cave loads when a visitor is close, and leaves the memory when they are gone.
    update(view) {
      const { open, near, far, place, person, look, time, delta } = view, { uCave, uCaveTurn, uCaveOpen, uCaveDeep, uCaveWindow } = uniforms
      if (deep && near && !loading) enter()
      if (far) leave()
      uCaveDeep.value = deep ? 1 : 0
      if (!deep) showPicture(view)
      else if (cavern?.ready() && open > 0) {
        centre.set(uCaveWindow.value.x * 2 - 1, uCaveWindow.value.y * 2 - 1)
        cavern.render({ place, person, look, centre, time, delta })
        uCave.value = [cavern.texture, cavern.texture]
        uCaveTurn.value = 1
      }
      uCaveOpen.value = (deep ? cavern?.ready() : shown) ? open : 0
    },
    meet: (x, y) => (deep && uniforms.uCaveOpen.value > 0.9 ? cavern?.meet(x, y) ?? null : null),
    dispose() { disposed = true; leave(); for (const texture of loaded.values()) texture?.dispose(); loaded.clear(); nothing.dispose() },
  }
}
