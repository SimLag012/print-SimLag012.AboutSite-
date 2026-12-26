// The names on the front edges of the rack, one line per slab, the first name on top.
import * as THREE from 'three'
import { ROWS } from './forms.js'

export function createNames(names) {
  const canvas = document.createElement('canvas'), line = 80
  canvas.width = 1024
  canvas.height = line * ROWS
  const context = canvas.getContext('2d')
  context.font = `480 ${line * 0.62}px Geologica, Arial, sans-serif`
  context.textBaseline = 'middle'
  context.fillStyle = '#fff'
  names.forEach((name, i) => context.fillText(name, 0, line * (i + 0.53)))
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  return texture
}
