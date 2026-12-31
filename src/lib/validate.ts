/* Checks the forms make before sending. The database checks the same limits again. */
import type { ListingDraft, ShopApplication } from '../data/types'

export const MAX_PHOTOS = 5

/** An Indian mobile number as +91XXXXXXXXXX, or null if it is not one. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, '').replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, '')
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null
}

const between = (value: string, min: number, max: number) => value.trim().length >= min && value.trim().length <= max

/** The first thing wrong with an application, or null. */
export function applicationProblem(application: ShopApplication): string | null {
  if (!between(application.shopName, 2, 40)) return 'Give your shop a name of 2 to 40 letters'
  if (!between(application.tower, 1, 20)) return 'Enter your tower'
  if (!between(application.flat, 1, 20)) return 'Enter your flat number'
  if (!normalizePhone(application.whatsapp)) return 'Enter a 10-digit mobile number'
  if (!between(application.about, 2, 140)) return 'Say what you sell in a line'
  return null
}

/** The first thing wrong with a listing, or null. */
export function listingProblem(draft: ListingDraft, photoCount: number, now: Date): string | null {
  if (photoCount < 1) return 'Add at least one photo'
  if (photoCount > MAX_PHOTOS) return `Add no more than ${MAX_PHOTOS} photos`
  if (!between(draft.title, 3, 80)) return 'Give it a name of 3 to 80 letters'
  if (draft.description.length > 500) return 'Keep the description under 500 letters'
  if (draft.priceKind !== 'ask' && !(Number.isInteger(draft.price) && draft.price! >= 1 && draft.price! <= 1_000_000)) {
    return 'Enter the price in whole rupees'
  }
  if (draft.type === 'food' && !draft.diet) return 'Say whether it is veg, egg or non-veg'
  if (draft.type !== 'service' && !draft.handover) return 'Say how buyers get it'
  if (
    draft.quantityLeft !== undefined &&
    !(Number.isInteger(draft.quantityLeft) && draft.quantityLeft >= 0 && draft.quantityLeft <= 1000)
  ) {
    return 'Quantity can be 0 to 1000'
  }
  if (draft.closesAt && !(new Date(draft.closesAt) > now)) return 'The order cut-off must be in the future'
  return null
}
