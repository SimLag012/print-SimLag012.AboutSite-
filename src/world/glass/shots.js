// Screenshots for the pane, one texture at a time, loaded when a visitor comes close to the project.
import * as THREE from 'three'

export function createShots(renderer, projects, onChange) {
  const loaded = new Map() // slug -> texture, or null while it loads and when it fails
  return {
    aspect(slug) { const image = projects.find((p) => p.slug === slug)?.image; return image ? image.width / image.height : null },
    get(slug) {
      const src = projects.find((p) => p.slug === slug)?.image?.src
      if (!src) return null
      if (!loaded.has(slug)) {
        loaded.set(slug, null)
        new THREE.TextureLoader().load(src, (texture) => {
          if (!loaded.has(slug)) return texture.dispose()
          texture.colorSpace = THREE.SRGBColorSpace
          texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          loaded.set(slug, texture)
          onChange()
        })
      }
      return loaded.get(slug)
    },
    dispose() { for (const texture of loaded.values()) texture?.dispose(); loaded.clear() },
  }
}
