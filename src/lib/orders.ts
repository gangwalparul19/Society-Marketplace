/*
 * Order rules shared by the screens and the on-device preview. The database enforces the
 * same rules itself (supabase/migrations/0002_market.sql); keep the two in step.
 */
import type { Listing, Order, OrderAction, OrderStatus } from '../data/types'
import { isOpen } from './listings'

export const MAX_QUANTITY = 20

/** Fixed-price goods can be ordered in the app. Everything else is arranged by message. */
export function isOrderable(listing: Listing): boolean {
  return listing.type !== 'service' && listing.priceKind === 'fixed' && listing.price !== undefined
}

export const maxQuantity = (listing: Listing) => Math.min(listing.quantityLeft ?? MAX_QUANTITY, MAX_QUANTITY)

/** Why this order cannot be taken, or null when it can. */
export function orderProblem(listing: Listing, quantity: number, now: Date): string | null {
  if (!isOrderable(listing)) return 'Message the seller about this one'
  if (!isOpen(listing, now)) return 'Not taking orders'
  if (quantity < 1 || quantity > MAX_QUANTITY) return `Order between 1 and ${MAX_QUANTITY}`
  if (listing.quantityLeft !== undefined && quantity > listing.quantityLeft) return `Only ${listing.quantityLeft} left`
  return null
}

type Role = 'seller' | 'buyer'

/** The status an action leads to, or null when that side may not do it now. */
export function nextStatus(status: OrderStatus, action: OrderAction, role: Role): OrderStatus | null {
  if (role === 'buyer') return action === 'cancel' && status === 'requested' ? 'cancelled' : null
  if (action === 'accept') return status === 'requested' ? 'accepted' : null
  if (action === 'decline') return status === 'requested' || status === 'accepted' ? 'declined' : null
  if (action === 'complete') return status === 'accepted' ? 'completed' : null
  if (action === 'paid' || action === 'unpaid') return status === 'accepted' || status === 'completed' ? status : null
  return null
}

/** Stock goes back on the shelf when an order ends without a sale. */
export const releasesStock = (status: OrderStatus) => status === 'declined' || status === 'cancelled'

export const orderTotal = (order: Order) => order.quantity * order.unitPrice

/** Accepted and completed orders count as sales. */
export const isSale = (order: Order) => order.status === 'accepted' || order.status === 'completed'

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

export interface SalesSummary {
  today: number
  week: number
  month: number
  /** Money for sales not yet marked paid. */
  unpaid: number
  /** Oldest first, ending today. */
  days: { date: Date; total: number }[]
  /** Best selling items of the last 30 days. */
  top: { title: string; quantity: number; total: number }[]
}

/** Sales are dated by when the order was placed, in the phone's own time. */
export function salesSummary(orders: Order[], now: Date): SalesSummary {
  const today = startOfDay(now)
  const daysAgo = (count: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - count)
  const sales = orders.filter(isSale)
  const since = (from: Date) => sales.filter((order) => new Date(order.createdAt) >= from)
  const sum = (list: Order[]) => list.reduce((total, order) => total + orderTotal(order), 0)

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = daysAgo(6 - index)
    const next = daysAgo(5 - index)
    return { date, total: sum(since(date).filter((order) => new Date(order.createdAt) < next)) }
  })

  const byTitle = new Map<string, { title: string; quantity: number; total: number }>()
  for (const order of since(daysAgo(29))) {
    const item = byTitle.get(order.title) ?? { title: order.title, quantity: 0, total: 0 }
    item.quantity += order.quantity
    item.total += orderTotal(order)
    byTitle.set(order.title, item)
  }

  return {
    today: sum(since(today)),
    week: sum(since(daysAgo(6))),
    month: sum(since(daysAgo(29))),
    unpaid: sum(sales.filter((order) => !order.paid)),
    days,
    top: [...byTitle.values()].sort((a, b) => b.quantity - a.quantity || b.total - a.total).slice(0, 3),
  }
}
