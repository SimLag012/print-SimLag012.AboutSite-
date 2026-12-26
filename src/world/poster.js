// The visitor's first view: the page draws the name on a canvas, the world paints it on the wall behind the glass.
import * as THREE from 'three'

export function createPoster(studio) {
  let texture = null, source = null, width = 0, height = 0
  const clear = () => { texture?.dispose(); texture = source = null; studio.uPoster.value = null; studio.uPosterShift.value = 2 }
  return {
    set(poster, screen) {
      if (!poster?.canvas) return clear()
      const { canvas, offset = 0 } = poster
      if (canvas !== source || canvas.width !== width || canvas.height !== height) {
        clear()
        source = canvas; width = canvas.width; height = canvas.height
        texture = new THREE.CanvasTexture(canvas)
        texture.minFilter = THREE.LinearMipmapLinearFilter
        texture.premultiplyAlpha = true
        studio.uPoster.value = texture
      }
      studio.uPosterShift.value = offset / Math.max(screen, 1)
    },
    dispose: clear,
  }
}
