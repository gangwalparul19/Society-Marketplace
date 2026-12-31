import { useState } from 'react'
import { samplePhotos } from '../data/art'
import type { ArtKind, ListingImage } from '../data/types'

export function Photo({
  image,
  kind,
  className = '',
  sizes = '(min-width: 1024px) 25vw, 50vw',
  alt = '',
  eager = false,
}: {
  /** A listing's photo. Leave out to show one of the bundled pictures as decoration. */
  image?: ListingImage
  kind?: ArtKind
  className?: string
  /** How wide the picture is shown, so the browser picks the small or large file. */
  sizes?: string
  alt?: string
  eager?: boolean
}) {
  const [loaded, setLoaded] = useState(false)
  const picture = image ?? (kind && samplePhotos(kind)[0])

  return (
    <span data-photo className={`photo ${className}`}>
      {picture && (
        <img
          src={picture.src}
          srcSet={`${picture.thumb} 480w, ${picture.src} 1000w`}
          sizes={sizes}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          // A cached picture can finish before the load handler is attached.
          ref={(img) => {
            if (img?.complete && img.naturalWidth > 0) setLoaded(true)
          }}
          onLoad={() => setLoaded(true)}
          className={loaded ? 'is-loaded' : undefined}
        />
      )}
    </span>
  )
}
