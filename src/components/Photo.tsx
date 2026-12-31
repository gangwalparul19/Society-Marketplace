import { useState } from 'react'
import type { ArtKind } from '../data/types'

/*
 * Sample pictures (see PHOTO_SOURCES.md) stand in for sellers' photos in the preview.
 * Sellers' own photos replace them from Task 4.
 */
export function Photo({
  kind,
  className = '',
  sizes = '(min-width: 1024px) 25vw, 50vw',
  alt = '',
  eager = false,
}: {
  kind: ArtKind
  className?: string
  /** How wide the picture is shown, so the browser picks the small or large file. */
  sizes?: string
  alt?: string
  eager?: boolean
}) {
  const [loaded, setLoaded] = useState(false)

  return (
    <span data-photo className={`photo ${className}`}>
      <img
        src={`/photos/${kind}.webp`}
        srcSet={`/photos/${kind}-480.webp 480w, /photos/${kind}.webp 1000w`}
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
    </span>
  )
}
