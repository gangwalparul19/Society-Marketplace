/* What the app needs from the marketplace, whether a server is behind it or not. */
import type {
  AppNotification,
  DraftImage,
  Listing,
  ListingDraft,
  NewOrder,
  NotificationPreferences,
  NotificationSignal,
  Order,
  OrderAction,
  Seller,
  Shop,
  ShopApplication,
} from './types'

export interface Catalogue {
  sellers: Seller[]
  listings: Listing[]
}

export interface MarketBackend {
  /** True when everything is kept on this device. */
  preview: boolean
  catalogue(): Promise<Catalogue>
  myShop(): Promise<Shop | null>
  applyForShop(application: ShopApplication): Promise<void>
  /** Creates the listing, or replaces the one with this id. Returns its id. */
  saveListing(shopId: string, draft: ListingDraft, images: DraftImage[], listingId?: string): Promise<string>
  setSoldOut(listingId: string, soldOut: boolean): Promise<void>
  removeListing(listingId: string): Promise<void>
  placeOrder(order: NewOrder): Promise<void>
  /** Orders this person has placed, newest first. */
  myOrders(userId: string): Promise<Order[]>
  /** Orders received by a shop, newest first. */
  shopOrders(shopId: string): Promise<Order[]>
  updateOrder(orderId: string, action: OrderAction): Promise<void>
  /** Null when there is no real number, as for sample sellers. */
  revealNumber(sellerId: string): Promise<string | null>
  /** How many times people asked for this seller's number lately. */
  enquiries(days: number): Promise<number>
  /** Shops waiting for the admin. */
  applications(): Promise<Shop[]>
  decide(shopId: string, approve: boolean): Promise<void>
  /** The shops the signed-in person follows. */
  follows(): Promise<string[]>
  follow(sellerIds: string[]): Promise<void>
  unfollow(sellerId: string): Promise<void>
  /** The newest 30, newest first. */
  notifications(): Promise<AppNotification[]>
  /** Marks everything up to this id as read. */
  markNotificationsRead(upTo: number): Promise<void>
  notificationPreferences(): Promise<NotificationPreferences>
  saveNotificationPreferences(preferences: NotificationPreferences): Promise<void>
  /** Calls back when connected and whenever something changes. Returns a function that stops. */
  watchNotifications(onSignal: (signal: NotificationSignal) => void): () => void
  /** Where to reach this browser with the app closed. */
  savePushSubscription(subscription: PushSubscriptionJSON): Promise<void>
  removePushSubscription(endpoint: string): Promise<void>
  /** Preview only: an approved shop with listings and orders, to look around in. */
  demo?(): Promise<void>
}

export async function loadMarket(): Promise<MarketBackend> {
  // Read here, not through a helper, so a build without them leaves the Supabase library out.
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    const { createPreviewMarket } = await import('./previewMarket')
    return createPreviewMarket()
  }
  // Loaded separately, so browsing does not wait for the library.
  const [{ createSupabaseMarket }, { supabaseClient }] = await Promise.all([
    import('./supabaseMarket'),
    import('../lib/supabaseClient'),
  ])
  return createSupabaseMarket(supabaseClient(url, key))
}
