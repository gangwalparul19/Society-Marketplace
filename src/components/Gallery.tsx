import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ListingImage } from '../data/types'
import { useReducedMotion } from '../lib/motion'
import { Photo } from './Photo'

const arrow =
  'btn absolute top-1/2 hidden size-11 -translate-y-1/2 cursor-pointer rounded-full bg-white p-0 text-stone-900 shadow-lg md:flex'

/** A listing's photos: swipe on phones, arrows and small pictures on wider screens. */
export function Gallery({ images, alt, dim }: { images: ListingImage[]; alt: string; dim: boolean }) {
  const track = useRef<HTMLUListElement>(null)
  const reduced = useReducedMotion()
  const [active, setActive] = useState(0)
  const many = images.length > 1

  const show = (index: number) => {
    const element = track.current
    const next = Math.min(Math.max(index, 0), images.length - 1)
    setActive(next)
    element?.scrollTo?.({ left: next * element.clientWidth, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <div>
      <div className="relative overflow-hidden md:rounded-[1.75rem]">
        <ul
          ref={track}
          data-scroll-x
          aria-label={`Photos of ${alt}`}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={(event) => {
            const { scrollLeft, clientWidth } = event.currentTarget
            if (clientWidth) setActive(Math.round(scrollLeft / clientWidth))
          }}
        >
          {images.map((image, index) => (
            <li key={image.src} className="w-full shrink-0 snap-center">
              <Photo
                image={image}
                eager={index === 0}
                alt={index === 0 ? alt : `${alt}, photo ${index + 1}`}
                sizes="(min-width: 1024px) 50vw, 100vw"
                className={`aspect-square w-full sm:aspect-[4/3] lg:aspect-square ${
                  index === 0 ? '[view-transition-name:listing-photo]' : ''
                } ${many ? '' : 'parallax'} ${dim ? 'opacity-55 grayscale' : ''}`}
              />
            </li>
          ))}
        </ul>
        {many && (
          <>
            <span aria-live="polite" className="absolute right-3 bottom-10 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white md:bottom-3">
              {active + 1} / {images.length}
            </span>
            {active > 0 && (
              <button type="button" aria-label="Previous photo" className={`${arrow} left-3`} onClick={() => show(active - 1)}>
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
            )}
            {active < images.length - 1 && (
              <button type="button" aria-label="Next photo" className={`${arrow} right-3`} onClick={() => show(active + 1)}>
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>
      {many && (
        <div className="mt-3 hidden gap-2 lg:flex">
          {images.map((image, index) => (
            <button
              key={image.src}
              type="button"
              aria-label={`Show photo ${index + 1}`}
              aria-current={index === active}
              onClick={() => show(index)}
              className={`size-16 cursor-pointer overflow-hidden rounded-xl border-2 transition-opacity ${
                index === active ? 'border-brand' : 'border-transparent opacity-60'
              }`}
            >
              <Photo image={image} sizes="64px" className="size-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
