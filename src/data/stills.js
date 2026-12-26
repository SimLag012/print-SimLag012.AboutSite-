// Frames of the glass for the still page, one per room. A room without a frame shows its plain colour.
const files = import.meta.glob('../assets/stills/*.webp', { eager: true, import: 'default' })

export const stills = Object.fromEntries(
  Object.entries(files).map(([path, src]) => [path.match(/([\w-]+)\.webp$/)[1], src]),
)
