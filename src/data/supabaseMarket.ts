/*
 * The marketplace on Supabase. The rules that protect the data are in supabase/migrations;
 * nothing here is relied on for security. tests/db/contract.test.ts checks that every table,
 * column and function named here exists in those migrations.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { nextDailyCutoff, soldOutAfterEdit } from '../lib/listings'
import { bundledImage, isBundledPath } from './art'
import { listen } from '../lib/stream'
import { normalizePhone } from '../lib/validate'
import type { MarketBackend } from './market'
import type { AppNotification, Listing, ListingImage, Order, Seller, Shop } from './types'

const BUCKET = 'listing-photos'
/** Follows chosen in the preview point at sample sellers, which the database does not have. */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const LISTING =
  'id,seller_id,type,title,description,price_kind,price,unit,diet,handover,condition,closes_at,quantity_left,sold_out,listing_images(position,path)'
const ORDER =
  'id,listing_id,seller_id,title,quantity,unit_price,handover,deliver_to,buyer_name,buyer_phone,note,status,paid,created_at'

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come from the network untyped */
type Row = any

/** The data, or the server's message as an error. */
function check({ data, error }: { data: unknown; error: { message: string } | null }): Row {
  if (error) throw new Error(error.message)
  return data
}

const thumbPath = (path: string) => path.replace(/\.jpg$/, '-480.jpg')

const toShop = (row: Row): Shop => ({
  id: row.id,
  shopName: row.shop_name,
  tower: row.tower,
  about: row.about,
  status: row.status,
  flat: row.flat,
  whatsapp: row.whatsapp,
  code: row.verify_code,
  ownerName: row.owner_name ?? undefined,
})

const toOrder = (row: Row): Order => ({
  id: row.id,
  listingId: row.listing_id ?? undefined,
  sellerId: row.seller_id,
  title: row.title,
  quantity: row.quantity,
  unitPrice: row.unit_price,
  handover: row.handover,
  deliverTo: row.deliver_to ?? undefined,
  buyerName: row.buyer_name,
  buyerPhone: row.buyer_phone,
  note: row.note ?? undefined,
  status: row.status,
  paid: row.paid,
  createdAt: row.created_at,
})

export function createSupabaseMarket(client: SupabaseClient): MarketBackend {
  const files = () => client.storage.from(BUCKET)
  const address = (path: string) => files().getPublicUrl(path).data.publicUrl
  // Demo shops use the pictures that ship with the app instead of uploaded ones.
  const toImage = (path: string): ListingImage =>
    isBundledPath(path) ? bundledImage(path) : { src: address(path), thumb: address(thumbPath(path)), path }

  const toListing = (row: Row): Listing => ({
    id: row.id,
    sellerId: row.seller_id,
    type: row.type,
    title: row.title,
    description: row.description,
    priceKind: row.price_kind,
    price: row.price ?? undefined,
    unit: row.unit ?? undefined,
    diet: row.diet ?? undefined,
    handover: row.handover ?? undefined,
    condition: row.condition ?? undefined,
    closesAt: row.closes_at ?? undefined,
    quantityLeft: row.quantity_left ?? undefined,
    soldOut: row.sold_out,
    images: [...row.listing_images].sort((a: Row, b: Row) => a.position - b.position).map((image: Row) => toImage(image.path)),
  })

  const removeFiles = async (paths: string[]) => {
    // A file left behind costs a little storage; it is not worth failing the change for.
    if (paths.length) await files().remove(paths.flatMap((path) => [path, thumbPath(path)]))
  }

  const imagePaths = async (listingId: string): Promise<string[]> =>
    check(await client.from('listing_images').select('path').eq('listing_id', listingId)).map((row: Row) => row.path)

  return {
    preview: false,

    async catalogue() {
      const [sellers, listings] = await Promise.all([
        client.from('sellers').select('id,shop_name,tower,about,demo'),
        client.from('listings').select(LISTING).order('created_at', { ascending: false }).limit(500),
      ])
      const shops: Seller[] = check(sellers).map((row: Row) => ({
        id: row.id,
        shopName: row.shop_name,
        tower: row.tower,
        about: row.about,
        ...(row.demo ? { sample: true } : {}),
      }))
      // Sellers can read their own listings even when the shop is not public.
      const open = new Set(shops.map((shop) => shop.id))
      const demos = new Set(shops.filter((shop) => shop.sample).map((shop) => shop.id))
      const now = new Date()
      const posted: Listing[] = check(listings)
        .map(toListing)
        .filter((listing: Listing) => open.has(listing.sellerId))
        // A demo's cut-off comes round again each day, so the demo never looks closed.
        .map((listing: Listing) =>
          demos.has(listing.sellerId) && listing.closesAt
            ? { ...listing, closesAt: nextDailyCutoff(listing.closesAt, now) }
            : listing,
        )
      return { sellers: shops, listings: posted }
    },

    async myShop() {
      const rows: Row[] = check(await client.rpc('my_shop'))
      return rows[0] ? toShop(rows[0]) : null
    },

    async applyForShop(application) {
      check(
        await client.rpc('apply_for_shop', {
          p_shop_name: application.shopName,
          p_tower: application.tower,
          p_flat: application.flat,
          p_whatsapp: normalizePhone(application.whatsapp),
          p_about: application.about,
        }),
      )
    },

    async saveListing(shopId, draft, images, listingId) {
      const row = {
        type: draft.type,
        title: draft.title.trim(),
        description: draft.description.trim(),
        price_kind: draft.priceKind,
        price: draft.priceKind === 'ask' ? null : draft.price,
        unit: draft.unit?.trim() || null,
        diet: draft.type === 'food' ? draft.diet : null,
        handover: draft.type === 'service' ? null : draft.handover,
        condition: draft.type === 'secondhand' ? draft.condition?.trim() || null : null,
        closes_at: draft.closesAt ?? null,
        quantity_left: draft.quantityLeft ?? null,
      }

      let id = listingId
      let before: string[] = []
      if (id) {
        const previous: Row = check(await client.from('listings').select('quantity_left,sold_out').eq('id', id).single())
        before = await imagePaths(id)
        const soldOut = soldOutAfterEdit(
          { quantityLeft: previous.quantity_left ?? undefined, soldOut: previous.sold_out },
          draft.quantityLeft,
        )
        check(await client.from('listings').update({ ...row, sold_out: soldOut }).eq('id', id))
      } else {
        const created: Row = check(
          await client.from('listings').insert({ ...row, seller_id: shopId }).select('id').single(),
        )
        id = created.id as string
      }

      try {
        const paths = await Promise.all(
          images.map(async (image) => {
            if (image.kind === 'saved') return image.image.path!
            const path = `${shopId}/${id}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`
            const options = { contentType: 'image/jpeg', cacheControl: '31536000' }
            check(await files().upload(path, image.full, options))
            check(await files().upload(thumbPath(path), image.thumb, options))
            return path
          }),
        )
        check(await client.from('listing_images').delete().eq('listing_id', id))
        check(await client.from('listing_images').insert(paths.map((path, position) => ({ listing_id: id, position, path }))))
        await removeFiles(before.filter((path) => !paths.includes(path)))
      } catch (error) {
        // A new listing without its photos would only confuse.
        if (!listingId) await client.from('listings').delete().eq('id', id)
        throw error
      }
      return id!
    },

    async setSoldOut(listingId, soldOut) {
      check(await client.from('listings').update({ sold_out: soldOut }).eq('id', listingId))
    },

    async removeListing(listingId) {
      const paths = await imagePaths(listingId)
      check(await client.from('listings').delete().eq('id', listingId))
      await removeFiles(paths)
    },

    async placeOrder(order) {
      check(
        await client.rpc('place_order', {
          p_listing: order.listingId,
          p_quantity: order.quantity,
          p_handover: order.handover,
          p_deliver_to: order.deliverTo,
          p_phone: normalizePhone(order.phone),
          p_note: order.note,
        }),
      )
    },

    async myOrders(userId) {
      const query = client.from('orders').select(ORDER).eq('buyer_id', userId)
      return check(await query.order('created_at', { ascending: false }).limit(100)).map(toOrder)
    },

    async shopOrders(shopId) {
      const query = client.from('orders').select(ORDER).eq('seller_id', shopId)
      return check(await query.order('created_at', { ascending: false }).limit(500)).map(toOrder)
    },

    async updateOrder(orderId, action) {
      check(await client.rpc('update_order', { p_order: orderId, p_action: action }))
    },

    async revealNumber(sellerId) {
      return check(await client.rpc('reveal_number', { p_seller: sellerId }))
    },

    async enquiries(days) {
      return check(await client.rpc('enquiry_count', { p_days: days })) ?? 0
    },

    async applications() {
      return (check(await client.rpc('shop_applications')) as Row[]).map(toShop)
    },

    async decide(shopId, approve) {
      check(await client.rpc('decide_shop', { p_seller: shopId, p_approve: approve }))
    },

    async follows() {
      return (check(await client.from('follows').select('seller_id')) as Row[]).map((row) => row.seller_id)
    },

    async follow(sellerIds) {
      const real = sellerIds.filter((id) => UUID.test(id))
      if (real.length) check(await client.rpc('follow_shops', { p_sellers: real }))
    },

    async unfollow(sellerId) {
      if (UUID.test(sellerId)) check(await client.from('follows').delete().eq('seller_id', sellerId))
    },

    async notifications() {
      const query = client.from('notifications').select('id,kind,title,body,link,created_at,read_at')
      return (check(await query.order('id', { ascending: false }).limit(30)) as Row[]).map(
        (row): AppNotification => ({
          id: row.id,
          kind: row.kind,
          title: row.title,
          body: row.body,
          link: row.link,
          createdAt: row.created_at,
          read: row.read_at !== null,
        }),
      )
    },

    async markNotificationsRead(upTo) {
      const read = { read_at: new Date().toISOString() }
      check(await client.from('notifications').update(read).is('read_at', null).lte('id', upTo))
    },

    async notificationPreferences() {
      const query = client.from('notification_preferences').select('new_posts,my_orders,shop_orders')
      const row: Row = check(await query.maybeSingle())
      // No row yet means everything is on.
      return {
        newPosts: row?.new_posts ?? true,
        myOrders: row?.my_orders ?? true,
        shopOrders: row?.shop_orders ?? true,
      }
    },

    async saveNotificationPreferences({ newPosts, myOrders, shopOrders }) {
      check(
        await client.rpc('set_notification_preferences', {
          p_new_posts: newPosts,
          p_my_orders: myOrders,
          p_shop_orders: shopOrders,
        }),
      )
    },

    async savePushSubscription({ endpoint, keys }) {
      check(
        await client.rpc('save_push_subscription', { p_endpoint: endpoint, p_p256dh: keys!.p256dh, p_auth: keys!.auth }),
      )
    },

    async removePushSubscription(endpoint) {
      check(await client.from('push_subscriptions').delete().eq('endpoint', endpoint))
    },

    watchNotifications(onSignal) {
      return listen(
        async (signal) => {
          const { data, error } = await client.functions.invoke('notifications', { method: 'GET', signal })
          if (error) throw error
          return (data as Response).body!
        },
        (data) => onSignal(JSON.parse(data)),
      )
    },
  }
}
