import { categoryById } from '../data/categories'
import type { Listing, ListingType, Seller } from '../data/types'

const HOUR = 3_600_000
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const weekdayTime = new Intl.DateTimeFormat('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit' })

export function formatPrice({ priceKind, price }: Listing): string {
  if (priceKind === 'ask' || price === undefined) return 'Ask price'
  return priceKind === 'from' ? `From ${rupees.format(price)}` : rupees.format(price)
}

export function isOpen(listing: Listing, now: Date): boolean {
  if (listing.soldOut) return false
  return !listing.closesAt || new Date(listing.closesAt) > now
}

export function closingLabel(closesAt: string, now: Date): string {
  const left = new Date(closesAt).getTime() - now.getTime()
  if (left <= 0) return 'Orders closed'
  if (left < HOUR) return `Closes in ${Math.max(1, Math.round(left / 60_000))} min`
  if (left < 24 * HOUR) return `Closes in ${Math.round(left / HOUR)} h`
  return `Closes ${weekdayTime.format(new Date(closesAt))}`
}

/** A ticking "2h 04m 09s" while less than a day is left, otherwise null. */
export function countdown(closesAt: string, now: Date): string | null {
  const left = Math.floor((new Date(closesAt).getTime() - now.getTime()) / 1000)
  if (left <= 0 || left >= 86_400) return null
  const pad = (value: number) => String(value).padStart(2, '0')
  const hours = Math.floor(left / 3600)
  const minutes = Math.floor((left % 3600) / 60)
  const seconds = `${pad(left % 60)}s`
  return hours ? `${hours}h ${pad(minutes)}m ${seconds}` : `${minutes}m ${seconds}`
}

export function isClosingSoon(listing: Listing, now: Date): boolean {
  if (!listing.closesAt || !isOpen(listing, now)) return false
  return new Date(listing.closesAt).getTime() - now.getTime() <= 24 * HOUR
}

export interface SearchFilters {
  query: string
  type: ListingType | null
  /** Vegetarian food only, which also leaves out everything that is not food. */
  vegOnly?: boolean
}

/** Every word of the query must appear. Open listings come first. */
export function searchListings(
  listings: Listing[],
  sellers: Seller[],
  { query, type, vegOnly }: SearchFilters,
  now: Date,
): Listing[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const shopNames = new Map(sellers.map((seller) => [seller.id, seller.shopName]))

  return listings
    .filter((listing) => !type || listing.type === type)
    .filter((listing) => !vegOnly || listing.diet === 'veg')
    .filter((listing) => {
      const text = [
        listing.title,
        listing.description,
        shopNames.get(listing.sellerId),
        categoryById(listing.type).label,
      ]
        .join(' ')
        .toLowerCase()
      return words.every((word) => text.includes(word))
    })
    .sort((a, b) => Number(isOpen(b, now)) - Number(isOpen(a, now)))
}
