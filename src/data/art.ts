import type { ArtKind, ListingImage } from './types'

/** A sample picture and, for some, close-ups of it (made by scripts/make-crops.mjs). */
export function samplePhotos(kind: ArtKind, count = 1): ListingImage[] {
  return Array.from({ length: count }, (_, index) => {
    const name = index === 0 ? kind : `${kind}-${index + 1}`
    return { src: `/photos/${name}.webp`, thumb: `/photos/${name}-480.webp`, og: `/og/${kind}.jpg` }
  })
}

/** A picture that ships with the app, as the demo shops in the database name them. */
const BUNDLED = /^\/photos\/([a-z]+(?:-[a-z]+)*)(-\d+)?\.webp$/

export const isBundledPath = (path: string) => BUNDLED.test(path)

/** The close-ups (thali-2) share the link-preview picture of the photo they come from (thali). */
export function bundledImage(path: string): ListingImage {
  const [, name] = path.match(BUNDLED)!
  return { src: path, thumb: path.replace(/\.webp$/, '-480.webp'), og: `/og/${name}.jpg`, path }
}
