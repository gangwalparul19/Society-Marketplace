/*
 * The marketplace without a server: sample listings, plus whatever is posted and ordered on
 * this device. It follows the database's rules so the screens behave the same, but nothing
 * here is secure or shared, and there is nothing to protect.
 */
import { previewPerson } from '../lib/auth/previewBackend'
import { nextStatus, orderProblem, releasesStock } from '../lib/orders'
import { dataUrl } from '../lib/photos'
import { applicationProblem, listingProblem, normalizePhone } from '../lib/validate'
import { soldOutAfterEdit } from '../lib/listings'
import { samplePhotos } from './art'
import type { Catalogue, MarketBackend } from './market'
import { sampleListings, sampleSellers } from './sample'
import type { AppNotification, Listing, NotificationPreferences, Order, Seller, Shop } from './types'

/** Short pause so loading states can be seen. */
const DELAY_MS = 300
export const PREVIEW_SHOP = 'my-shop'

const KEY = {
  shop: 'preview-shop',
  listings: 'preview-listings',
  orders: 'preview-orders',
  enquiries: 'preview-enquiries',
  follows: 'preview-follows',
  notifications: 'preview-notifications',
  preferences: 'preview-notification-preferences',
}

const everything: NotificationPreferences = { newPosts: true, myOrders: true, shopOrders: true }

/** `mine` marks orders this device's person placed, as opposed to ones their shop received. */
type StoredOrder = Order & { mine: boolean }

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error("Couldn't save on this device. Its storage may be full or blocked.")
  }
}

const newId = () => `mine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

const publicPart = ({ id, shopName, tower, about, sample }: Shop): Seller => ({ id, shopName, tower, about, sample })

export function createPreviewMarket(): MarketBackend {
  // Made once, so cut-off times do not move while the app is open.
  const samples = sampleListings(new Date())

  const shop = () => read<Shop | null>(KEY.shop, null)
  const listings = () => read<Listing[]>(KEY.listings, [])
  const orders = () => read<StoredOrder[]>(KEY.orders, [])
  const followed = () => read<string[]>(KEY.follows, [])
  const notifications = () => read<AppNotification[]>(KEY.notifications, [])

  function notify(news: Pick<AppNotification, 'kind' | 'title' | 'body' | 'link'>) {
    const list = notifications()
    const added = { ...news, id: (list[0]?.id ?? 0) + 1, createdAt: new Date().toISOString(), read: false }
    write(KEY.notifications, [added, ...list].slice(0, 30))
  }

  function approvedShop(shopId: string): Shop {
    const mine = shop()
    if (mine?.status !== 'approved' || mine.id !== shopId) throw new Error('Your shop is not approved yet')
    return mine
  }

  function catalogueNow(): Catalogue {
    const mine = shop()
    const open = mine?.status === 'approved'
    const taken = orders().filter((order) => !releasesStock(order.status))
    const stocked = samples.map((listing) => {
      const reserved = taken
        .filter((order) => order.listingId === listing.id)
        .reduce((total, order) => total + order.quantity, 0)
      if (listing.quantityLeft === undefined || !reserved) return listing
      const quantityLeft = Math.max(0, listing.quantityLeft - reserved)
      return { ...listing, quantityLeft, soldOut: listing.soldOut || quantityLeft === 0 }
    })
    return {
      sellers: open ? [publicPart(mine), ...sampleSellers] : sampleSellers,
      listings: open ? [...listings(), ...stocked] : stocked,
    }
  }

  const changeListing = (id: string, change: (listing: Listing) => Listing) =>
    write(
      KEY.listings,
      listings().map((listing) => (listing.id === id ? change(listing) : listing)),
    )

  return {
    preview: true,

    async catalogue() {
      await new Promise((resolve) => setTimeout(resolve, DELAY_MS))
      return catalogueNow()
    },

    async myShop() {
      return previewPerson() ? shop() : null
    },

    async applyForShop(application) {
      if (!previewPerson()) throw new Error('Sign up first')
      const problem = applicationProblem(application)
      if (problem) throw new Error(problem)
      const current = shop()
      if (current && current.status !== 'pending' && current.status !== 'rejected') {
        throw new Error('You already have a shop')
      }
      write(KEY.shop, {
        id: PREVIEW_SHOP,
        shopName: application.shopName.trim(),
        tower: application.tower.trim(),
        about: application.about.trim(),
        flat: application.flat.trim(),
        whatsapp: normalizePhone(application.whatsapp)!,
        status: 'pending',
        code: Math.random().toString(16).slice(2, 8).toUpperCase(),
      } satisfies Shop)
    },

    async saveListing(shopId, draft, images, listingId) {
      approvedShop(shopId)
      const problem = listingProblem(draft, images.length, new Date())
      if (problem) throw new Error(problem)
      const previous = listings().find((listing) => listing.id === listingId)
      const saved = await Promise.all(
        images.map(async (image) =>
          image.kind === 'saved' ? image.image : { src: await dataUrl(image.full), thumb: await dataUrl(image.thumb) },
        ),
      )
      const listing: Listing = {
        ...draft,
        id: previous?.id ?? newId(),
        sellerId: shopId,
        images: saved,
        soldOut: soldOutAfterEdit(previous, draft.quantityLeft),
      }
      write(
        KEY.listings,
        previous ? listings().map((other) => (other.id === listing.id ? listing : other)) : [listing, ...listings()],
      )
      return listing.id
    },

    async setSoldOut(listingId, soldOut) {
      changeListing(listingId, (listing) => ({ ...listing, soldOut }))
    },

    async removeListing(listingId) {
      write(
        KEY.listings,
        listings().filter((listing) => listing.id !== listingId),
      )
    },

    async placeOrder(order) {
      const person = previewPerson()
      if (!person) throw new Error('Sign up first')
      const listing = catalogueNow().listings.find((item) => item.id === order.listingId)
      if (!listing) throw new Error('This listing is gone')
      if (listing.sellerId === PREVIEW_SHOP) throw new Error('You cannot order from your own shop')
      const problem = orderProblem(listing, order.quantity, new Date())
      if (problem) throw new Error(problem)
      if (listing.handover !== 'both' && listing.handover !== order.handover) {
        throw new Error('The seller does not offer that')
      }
      if (order.handover === 'delivery' && !order.deliverTo.trim()) throw new Error('Say where to deliver it')
      const phone = normalizePhone(order.phone)
      if (!phone) throw new Error('Enter a 10-digit mobile number')
      if (orders().some((other) => other.mine && other.listingId === listing.id && other.status === 'requested')) {
        throw new Error('You already have a request waiting for this')
      }
      const placed: StoredOrder = {
        id: newId(),
        listingId: listing.id,
        sellerId: listing.sellerId,
        title: listing.title,
        quantity: order.quantity,
        unitPrice: listing.price!,
        status: 'requested',
        paid: false,
        handover: order.handover,
        deliverTo: order.handover === 'delivery' ? order.deliverTo.trim() : undefined,
        buyerName: person.displayName,
        buyerPhone: phone,
        note: order.note.trim() || undefined,
        createdAt: new Date().toISOString(),
        mine: true,
      }
      write(KEY.orders, [placed, ...orders()])
    },

    async myOrders() {
      return orders().filter((order) => order.mine)
    },

    async shopOrders(shopId) {
      return orders()
        .filter((order) => order.sellerId === shopId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },

    async updateOrder(orderId, action) {
      const order = orders().find((item) => item.id === orderId)
      const role = order?.sellerId === PREVIEW_SHOP ? 'seller' : 'buyer'
      const status = order && nextStatus(order.status, action, role)
      if (!order || !status) throw new Error('That cannot be done to this order')
      const paid = action === 'paid' ? true : action === 'unpaid' ? false : order.paid
      write(
        KEY.orders,
        orders().map((item) => (item.id === orderId ? { ...item, status, paid } : item)),
      )
      // Sample stock is worked out from the orders; this shop's own listings keep a count.
      if (releasesStock(status) && order.listingId) {
        changeListing(order.listingId, (listing) =>
          listing.quantityLeft === undefined
            ? listing
            : {
                ...listing,
                quantityLeft: listing.quantityLeft + order.quantity,
                soldOut: listing.quantityLeft === 0 ? false : listing.soldOut,
              },
        )
      }
    },

    async revealNumber(sellerId) {
      return sellerId === PREVIEW_SHOP ? (shop()?.whatsapp ?? null) : null
    },

    async enquiries() {
      return read(KEY.enquiries, 0)
    },

    async applications() {
      const mine = shop()
      return mine?.status === 'pending' ? [{ ...mine, ownerName: previewPerson()?.displayName }] : []
    },

    async decide(shopId, approve) {
      const mine = shop()
      if (mine?.id !== shopId || mine.status !== 'pending') throw new Error('This application is no longer waiting')
      write(KEY.shop, { ...mine, status: approve ? 'approved' : 'rejected' } satisfies Shop)
      notify({
        kind: 'shop_status',
        title: approve ? 'Your shop is approved' : 'Your shop was not approved',
        body: approve ? 'You can post your first listing.' : 'Correct the details and apply again.',
        link: approve ? '/dashboard' : '/post',
      })
    },

    async follows() {
      return followed()
    },

    async follow(sellerIds) {
      write(KEY.follows, [...new Set([...followed(), ...sellerIds])])
    },

    async unfollow(sellerId) {
      write(
        KEY.follows,
        followed().filter((id) => id !== sellerId),
      )
    },

    async notifications() {
      return notifications()
    },

    async markNotificationsRead(upTo) {
      write(
        KEY.notifications,
        notifications().map((item) => (item.id <= upTo ? { ...item, read: true } : item)),
      )
    },

    async notificationPreferences() {
      return read(KEY.preferences, everything)
    },

    async saveNotificationPreferences(preferences) {
      write(KEY.preferences, preferences)
    },

    // Nothing changes here unless this device does it, and those actions already reload.
    watchNotifications: () => () => {},
    // There is no server to send from.
    async savePushSubscription() {},
    async removePushSubscription() {},

    async demo() {
      if (!previewPerson()) throw new Error('Sign up first')
      if (shop()) throw new Error('You already have a shop')
      const demo = demoShop(new Date())
      write(KEY.listings, demo.listings)
      write(KEY.orders, [...orders(), ...demo.orders])
      write(KEY.enquiries, 14)
      write(KEY.shop, demo.shop)
    },
  }
}

/** Invented listings and two weeks of orders, so the dashboard has something to show. */
function demoShop(now: Date) {
  const shop: Shop = {
    id: PREVIEW_SHOP,
    shopName: 'Demo Kitchen',
    tower: 'Tower A',
    about: 'A made-up shop to look around in.',
    flat: '101',
    whatsapp: '+919999999999',
    status: 'approved',
    code: 'DEMO00',
    sample: true,
  }
  const food = { sellerId: PREVIEW_SHOP, type: 'food', priceKind: 'fixed', diet: 'veg' } as const
  const listings: Listing[] = [
    {
      ...food,
      id: 'mine-thali',
      title: 'Special thali',
      description: 'Lunch with three rotis, rice, two sabzis and a sweet.',
      price: 150,
      unit: 'per plate',
      handover: 'both',
      images: samplePhotos('thali', 3),
      quantityLeft: 8,
    },
    {
      ...food,
      id: 'mine-cake',
      title: 'Chocolate cake, half kilo',
      description: 'Eggless, baked to order.',
      price: 480,
      handover: 'pickup',
      images: samplePhotos('cake', 3),
      quantityLeft: 3,
    },
    {
      ...food,
      id: 'mine-modak',
      title: 'Modak, box of 11',
      description: 'Steamed the same morning.',
      price: 330,
      unit: 'per box',
      handover: 'pickup',
      images: samplePhotos('modak', 2),
      soldOut: true,
      quantityLeft: 0,
    },
  ]

  // [days ago, listing, quantity, status, paid, buyer]
  const history: [number, number, number, Order['status'], boolean, string][] = [
    [0, 0, 2, 'requested', false, 'Priya'],
    [0, 1, 1, 'requested', false, 'Rahul'],
    [0, 0, 3, 'accepted', false, 'Sneha'],
    [1, 2, 1, 'completed', true, 'Amit'],
    [1, 0, 4, 'completed', true, 'Neha'],
    [2, 1, 1, 'accepted', false, 'Vikram'],
    [3, 0, 2, 'completed', true, 'Kavita'],
    [4, 2, 2, 'completed', false, 'Suresh'],
    [5, 0, 5, 'completed', true, 'Anjali'],
    [6, 1, 1, 'declined', false, 'Rohan'],
    [9, 2, 3, 'completed', true, 'Meera'],
    [13, 0, 2, 'completed', true, 'Kiran'],
  ]
  const orders: StoredOrder[] = history.map(([daysAgo, index, quantity, status, paid, buyerName], row) => {
    const listing = listings[index]
    const delivery = listing.handover === 'both' && row % 2 === 0
    // Today's orders are minutes old, so they never fall on yesterday or in the future.
    const createdAt = new Date(now)
    if (daysAgo === 0) createdAt.setTime(Math.max(new Date(now).setHours(0, 0, 0, 0), now.getTime() - (row + 1) * 600_000))
    else createdAt.setDate(createdAt.getDate() - daysAgo)
    return {
      id: `mine-order-${row}`,
      listingId: listing.id,
      sellerId: PREVIEW_SHOP,
      title: listing.title,
      quantity,
      unitPrice: listing.price!,
      status,
      paid,
      handover: delivery ? 'delivery' : 'pickup',
      deliverTo: delivery ? 'Tower C, 40' + row : undefined,
      buyerName,
      buyerPhone: '+919999999999',
      note: row === 0 ? 'Less spicy, please.' : undefined,
      createdAt: createdAt.toISOString(),
      mine: false,
    }
  })

  return { shop, listings, orders }
}
