export type ListingType = 'food' | 'product' | 'service' | 'secondhand'

export type PriceKind = 'fixed' | 'from' | 'ask'

export type Diet = 'veg' | 'egg' | 'nonveg'

export type Handover = 'pickup' | 'delivery' | 'both'

export type ArtKind =
  | 'thali'
  | 'biryani'
  | 'cake'
  | 'modak'
  | 'flatbread'
  | 'jar'
  | 'kurta'
  | 'candles'
  | 'tuition'
  | 'mandala'
  | 'stitching'
  | 'repair'
  | 'bicycle'
  | 'desk'
  | 'books'

export interface Seller {
  id: string
  shopName: string
  /** Flat numbers are never public, so only the tower is kept here. */
  tower: string
  about: string
}

export interface Listing {
  id: string
  sellerId: string
  type: ListingType
  title: string
  description: string
  priceKind: PriceKind
  /** Rupees. Absent when priceKind is "ask". */
  price?: number
  unit?: string
  art: ArtKind
  soldOut?: boolean
  /** ISO time after which orders are no longer taken. */
  closesAt?: string
  quantityLeft?: number
  /** Second-hand items only. */
  condition?: string
  /** Food only. */
  diet?: Diet
  /** How food, products and second-hand items reach the buyer. */
  handover?: Handover
}
