/*
  Hands the name to the world as a picture, so the glass can cover and bend it. The h1 stays in the
  page as real text and only turns transparent while the world is drawing the picture.
*/
export function drawPoster(heading) {
  // A new canvas each time: the world only uploads a canvas it has not seen before.
  const canvas = document.createElement('canvas')
  const { innerWidth: width, innerHeight: height } = window
  const ratio = Math.min(window.devicePixelRatio, 2)
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)

  const style = getComputedStyle(heading)
  const origin = heading.closest('.pane').getBoundingClientRect().top
  const context = canvas.getContext('2d')
  context.scale(ratio, ratio)
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  context.letterSpacing = style.letterSpacing
  context.fillStyle = style.getPropertyValue('--ink')
  for (const word of heading.children) {
    const text = word.textContent.trim()
    const box = word.getClientRects()[0]
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = context.measureText(text)
    context.fillText(text, box.left, box.top - origin + (box.height + ascent - descent) / 2)
  }
  return canvas
}
