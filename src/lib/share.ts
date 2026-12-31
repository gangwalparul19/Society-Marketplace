/*
 * What gets shared for a listing or a shop. The share sheet and the link previews
 * (functions/) both use these, so a chat message and its preview card say the same thing.
 */
import { appConfig } from '../config'
import type { Listing, Seller } from '../data/types'
import { formatPrice } from './listings'

export interface ShareContent {
  title: string
  text: string
  /** Path inside the app, for example /listing/veg-thali. */
  path: string
}

export function listingShare(listing: Listing, seller: Seller): ShareContent {
  const price = [formatPrice(listing), listing.priceKind === 'ask' ? '' : listing.unit].filter(Boolean).join(' ')
  return {
    title: `${listing.title} · ${price}`,
    text: `${listing.title}, ${price}, from ${seller.shopName} (${seller.tower})`,
    path: `/listing/${listing.id}`,
  }
}

export function shopShare(seller: Seller): ShareContent {
  return {
    title: `${seller.shopName} · ${appConfig.appName}`,
    text: `${seller.shopName} (${seller.tower}): ${seller.about}`,
    path: `/shop/${seller.id}`,
  }
}

export function appShare(): ShareContent {
  return {
    title: appConfig.appName,
    text: `${appConfig.appName}: ${appConfig.tagline.toLowerCase()}, for ${appConfig.societyName}`,
    path: '/',
  }
}

/** Opens WhatsApp with the message filled in; the person picks the chat or group. */
export const whatsappShareUrl = (message: string) => `https://wa.me/?text=${encodeURIComponent(message)}`
