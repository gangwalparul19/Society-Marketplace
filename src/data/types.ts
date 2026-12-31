export type ListingType = 'food' | 'product' | 'service' | 'secondhand'

export type PriceKind = 'fixed' | 'from' | 'ask'

export type Diet = 'veg' | 'egg' | 'nonveg'

export type Handover = 'pickup' | 'delivery' | 'both'

/** The bundled sample pictures, also used as decoration. */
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

export interface ListingImage {
  /** The large picture. */
  src: string
  /** About 480px wide, for cards. */
  thumb: string
  /** A JPEG for link previews, when src is not one. */
  og?: string
  /** Where the file is stored, for pictures uploaded by sellers. */
  path?: string
}

export interface Seller {
  id: string
  shopName: string
  /** Flat numbers are never public, so only the tower is kept here. */
  tower: string
  about: string
  /**
   * Made up: a sample shop in the preview, or a demo shop in the database. Nobody receives
   * its orders or messages, and the app says so wherever it appears.
   */
  sample?: boolean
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
  /** The first is the cover. */
  images: ListingImage[]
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

/** What a seller fills in to post or edit a listing. */
export type ListingDraft = Omit<Listing, 'id' | 'sellerId' | 'images' | 'soldOut'>

/** A photo in the listing form: one already saved, or one just chosen. */
export type DraftImage =
  | { kind: 'saved'; image: ListingImage }
  | { kind: 'new'; full: Blob; thumb: Blob; url: string }

export type ShopStatus = 'pending' | 'approved' | 'rejected' | 'suspended'

/** A shop with the private details only its owner and the admin see. */
export interface Shop extends Seller {
  status: ShopStatus
  flat: string
  whatsapp: string
  /** Sent from the seller's WhatsApp to show the number is theirs. */
  code: string
  /** The owner's name, shown to the admin. */
  ownerName?: string
}

export interface ShopApplication {
  shopName: string
  tower: string
  flat: string
  whatsapp: string
  about: string
}

export type OrderStatus = 'requested' | 'accepted' | 'declined' | 'cancelled' | 'completed'

export type OrderAction = 'accept' | 'decline' | 'complete' | 'cancel' | 'paid' | 'unpaid'

export interface Order {
  id: string
  listingId?: string
  sellerId: string
  title: string
  quantity: number
  unitPrice: number
  status: OrderStatus
  paid: boolean
  handover: 'pickup' | 'delivery'
  deliverTo?: string
  buyerName: string
  buyerPhone: string
  note?: string
  /** ISO time. */
  createdAt: string
}

export interface NewOrder {
  listingId: string
  quantity: number
  handover: 'pickup' | 'delivery'
  deliverTo: string
  phone: string
  note: string
}

export type NotificationKind = 'new_post' | 'my_order' | 'shop_order' | 'shop_status' | 'application'

/** One thing a person has been told. Not the browser's `Notification`. */
export interface AppNotification {
  id: number
  kind: NotificationKind
  title: string
  body: string
  /** The page it is about. */
  link: string
  /** ISO time. */
  createdAt: string
  read: boolean
}

/** What a person wants to be told. News about their own shop application always arrives. */
export interface NotificationPreferences {
  newPosts: boolean
  myOrders: boolean
  shopOrders: boolean
}

/** What the server says has changed: the latest notification's id and how many are unread. */
export interface NotificationSignal {
  latest: number
  unread: number
}
