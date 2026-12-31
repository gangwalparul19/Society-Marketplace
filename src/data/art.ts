import type { ArtKind, ListingImage } from './types'

/** A sample picture and, for some, close-ups of it (made by scripts/make-crops.mjs). */
export function samplePhotos(kind: ArtKind, count = 1): ListingImage[] {
  return Array.from({ length: count }, (_, index) => {
    const name = index === 0 ? kind : `${kind}-${index + 1}`
    return { src: `/photos/${name}.webp`, thumb: `/photos/${name}-480.webp`, og: `/og/${kind}.jpg` }
  })
}
