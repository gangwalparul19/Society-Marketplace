import { ArrowUpRight, Flame, Images } from 'lucide-react'
import { Link } from 'react-router'
import { sellerById } from '../data/repository'
import type { Listing } from '../data/types'
import { formatPrice, isOpen } from '../lib/listings'
import { markPhoto } from '../lib/transition'
import { Countdown } from './Countdown'
import { DietMark } from './DietMark'
import { Photo } from './Photo'
import { Reveal } from './Reveal'
import { SellerAvatar } from './SellerAvatar'

export function ListingCard({ listing, now, showSeller = true }: { listing: Listing; now: Date; showSeller?: boolean }) {
  const seller = sellerById(listing.sellerId)
  const open = isOpen(listing, now)
  const tag = listing.soldOut ? 'Sold out' : listing.condition

  return (
    <Link
      to={`/listing/${listing.id}`}
      viewTransition
      onClick={(event) => markPhoto(event.currentTarget)}
      className="card card-link group flex h-full flex-col overflow-hidden"
    >
      <div className="relative">
        <Photo image={listing.images[0]} className={`aspect-square w-full ${open ? '' : 'opacity-55 grayscale'}`} />
        {listing.images.length > 1 && (
          <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-lg bg-black/70 px-1.5 py-1 text-[10.5px] leading-none font-bold text-white">
            <Images className="size-3" aria-hidden="true" />
            {listing.images.length}
            <span className="sr-only">photos</span>
          </span>
        )}
        {tag && (
          <span className="absolute top-2 left-2 rounded-lg bg-white/95 px-2 py-1 text-[10.5px] leading-none font-extrabold text-stone-900 shadow-sm">
            {tag}
          </span>
        )}
        {open && listing.quantityLeft !== undefined && (
          <span className="absolute top-2 right-2 flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-1 text-[10.5px] leading-none font-extrabold text-white shadow-sm">
            <Flame className="size-3" aria-hidden="true" />
            {listing.quantityLeft} left
          </span>
        )}
        {open && listing.closesAt && (
          <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-lg bg-black/80 px-2 py-1.5 text-[11px] leading-none font-bold text-white">
            <span className="live-dot" />
            <Countdown closesAt={listing.closesAt} />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <div className="flex items-start gap-1.5">
          {listing.diet && (
            <span className="mt-0.5">
              <DietMark diet={listing.diet} />
            </span>
          )}
          <h3 className="line-clamp-2 min-w-0 text-[13.5px] leading-snug font-bold">{listing.title}</h3>
        </div>
        {showSeller && (
          <p className="text-muted flex items-center gap-1.5 text-[11px] font-medium">
            <SellerAvatar seller={seller} size="xs" />
            <span className="truncate">{seller.shopName}</span>
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-1 pt-1.5">
          <p className="min-w-0 leading-tight">
            <span className="block text-[16px] font-extrabold tracking-tight">{formatPrice(listing)}</span>
            <span className="text-muted block text-[10.5px]">{listing.unit ?? '\u00a0'}</span>
          </p>
          <span
            aria-hidden="true"
            className="bg-brand-soft text-brand-ink group-hover:bg-ink group-hover:text-page grid size-9 shrink-0 place-items-center rounded-xl transition-all duration-300 group-hover:rotate-45"
          >
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </div>
    </Link>
  )
}

const gridClass = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5'

export function ListingGrid({ listings, now }: { listings: Listing[]; now: Date }) {
  return (
    <ul className={gridClass}>
      {listings.map((listing, index) => (
        <Reveal as="li" key={listing.id} delay={(index % 4) * 70}>
          <ListingCard listing={listing} now={now} />
        </Reveal>
      ))}
    </ul>
  )
}

export function ListingGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className={gridClass} role="status" aria-label="Loading listings">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="card overflow-hidden">
          <div className="skeleton aspect-square" />
          <div className="space-y-2 p-3">
            <div className="skeleton h-3 w-4/5 rounded" />
            <div className="skeleton h-3 w-2/5 rounded" />
          </div>
        </div>
      ))}
    </div>
  )
}
