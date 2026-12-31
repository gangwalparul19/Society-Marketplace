import { ArrowRight, Flame } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { sellerById } from '../data/repository'
import type { Listing } from '../data/types'
import { formatPrice } from '../lib/listings'
import { usePauseOffscreen, useReducedMotion } from '../lib/motion'
import { markPhoto } from '../lib/transition'
import { DemoTag } from './About'
import { Countdown } from './Countdown'
import { DietMark } from './DietMark'
import { Photo } from './Photo'
import { SellerAvatar } from './SellerAvatar'

/** The big swipeable cards for items whose ordering window is about to shut. */
export function Spotlight({ listings }: { listings: Listing[] }) {
  const track = useRef<HTMLUListElement>(null)
  const frame = usePauseOffscreen<HTMLDivElement>()
  const reduced = useReducedMotion()
  const [active, setActive] = useState(0)
  const [held, setHeld] = useState(false)

  const show = (index: number) => {
    const element = track.current
    element?.scrollTo?.({ left: index * element.clientWidth, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <div
      ref={frame}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onPointerDown={() => setHeld(true)}
      onPointerUp={(event) => event.pointerType !== 'mouse' && setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <ul
        ref={track}
        data-scroll-x
        className="flex snap-x snap-mandatory overflow-x-auto rounded-3xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(event) => {
          const { scrollLeft, clientWidth } = event.currentTarget
          setActive(Math.round(scrollLeft / clientWidth))
        }}
      >
        {listings.map((listing, index) => {
          const seller = sellerById(listing.sellerId)
          return (
            <li key={listing.id} className="w-full shrink-0 snap-start">
              <Link
                to={`/listing/${listing.id}`}
                viewTransition
                onClick={(event) => markPhoto(event.currentTarget)}
                className="group relative block overflow-hidden rounded-3xl text-white"
              >
                <Photo
                  image={listing.images[0]}
                  eager={index === 0}
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className={`aspect-[4/3] w-full sm:aspect-[16/9] lg:aspect-[4/3] ${index === active && !reduced ? 'kenburns' : ''}`}
                />
                <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/90 via-black/30 to-black/10" />

                <span className="absolute top-3 left-3 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs leading-none font-extrabold text-stone-900 shadow-lg">
                  <span className="live-dot" />
                  <Countdown closesAt={listing.closesAt!} prefix="Closes in" />
                </span>
                {listing.quantityLeft !== undefined && (
                  <span className="absolute top-3 right-3 flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-2 text-xs leading-none font-extrabold shadow-lg">
                    <Flame className="size-3.5" aria-hidden="true" />
                    Only {listing.quantityLeft} left
                  </span>
                )}

                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
                  <p className="flex items-center gap-2 text-xs font-semibold text-white/85">
                    <SellerAvatar seller={seller} size="xs" />
                    <span className="truncate">
                      {seller.shopName} · {seller.tower}
                    </span>
                    {seller.sample && <DemoTag />}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    {listing.diet && <DietMark diet={listing.diet} />}
                    <h3 className="display text-2xl sm:text-3xl">{listing.title}</h3>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-3">
                    <p className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-extrabold">{formatPrice(listing)}</span>
                      <span className="text-xs text-white/75">{listing.unit}</span>
                    </p>
                    <span aria-hidden="true" className="btn btn-light shrink-0">
                      Order
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>

      {listings.length > 1 && (
        <div className="mt-1 flex justify-center">
          {listings.map((listing, index) => (
            <button
              key={listing.id}
              type="button"
              aria-label={`Show ${listing.title}`}
              aria-current={index === active}
              onClick={() => show(index)}
              className="grid h-8 cursor-pointer place-items-center px-1"
            >
              <span
                className={`bg-ink/15 block h-1.5 overflow-hidden rounded-full transition-all duration-300 ${index === active ? 'w-10' : 'w-1.5'}`}
              >
                {index === active && (
                  <span
                    key={active}
                    // With reduced motion the strip never moves by itself.
                    className={`bg-brand block h-full ${reduced ? '' : 'progress-fill'}`}
                    style={{ animationPlayState: held ? 'paused' : undefined }}
                    onAnimationEnd={() => show((active + 1) % listings.length)}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
