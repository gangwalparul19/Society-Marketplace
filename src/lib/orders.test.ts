import { describe, expect, it } from 'vitest'
import type { Listing, Order } from '../data/types'
import { nextStatus, orderProblem, salesSummary } from './orders'
import { normalizePhone } from './validate'

const now = new Date(2027, 0, 20, 15, 0)

const order = (daysAgo: number, overrides: Partial<Order> = {}): Order => ({
  id: String(Math.random()),
  sellerId: 's',
  title: 'Veg thali',
  quantity: 1,
  unitPrice: 100,
  status: 'completed',
  paid: true,
  handover: 'pickup',
  buyerName: 'B',
  buyerPhone: '+919876543210',
  createdAt: new Date(2027, 0, 20 - daysAgo, 12).toISOString(),
  ...overrides,
})

describe('salesSummary', () => {
  const summary = salesSummary(
    [
      order(0, { quantity: 2, status: 'accepted', paid: false }),
      order(0, { status: 'requested' }),
      order(3, { title: 'Cake', unitPrice: 500 }),
      order(6),
      order(7, { status: 'declined' }),
      order(20),
      order(45),
    ],
    now,
  )

  it('counts accepted and completed orders by the day they were placed', () => {
    expect(summary.today).toBe(200)
    expect(summary.week).toBe(800)
    expect(summary.month).toBe(900)
    expect(summary.unpaid).toBe(200)
  })

  it('gives seven days ending today, and the best sellers of the month', () => {
    expect(summary.days.map((day) => day.total)).toEqual([100, 0, 0, 500, 0, 0, 200])
    expect(summary.top).toEqual([
      { title: 'Veg thali', quantity: 4, total: 400 },
      { title: 'Cake', quantity: 1, total: 500 },
    ])
  })
})

describe('order rules', () => {
  it('lets each side do only its own steps', () => {
    expect(nextStatus('requested', 'accept', 'seller')).toBe('accepted')
    expect(nextStatus('requested', 'accept', 'buyer')).toBeNull()
    expect(nextStatus('requested', 'cancel', 'buyer')).toBe('cancelled')
    expect(nextStatus('accepted', 'cancel', 'buyer')).toBeNull()
    expect(nextStatus('accepted', 'complete', 'seller')).toBe('completed')
    expect(nextStatus('completed', 'paid', 'seller')).toBe('completed')
    expect(nextStatus('declined', 'paid', 'seller')).toBeNull()
  })

  it('refuses more than is left', () => {
    const listing: Listing = {
      id: 'a',
      sellerId: 's',
      type: 'food',
      title: 'Thali',
      description: '',
      priceKind: 'fixed',
      price: 100,
      images: [],
      quantityLeft: 2,
    }
    expect(orderProblem(listing, 2, now)).toBeNull()
    expect(orderProblem(listing, 3, now)).toBe('Only 2 left')
    expect(orderProblem({ ...listing, priceKind: 'from' }, 1, now)).toBe('Message the seller about this one')
    expect(orderProblem({ ...listing, closesAt: new Date(2027, 0, 1).toISOString() }, 1, now)).toBe('Not taking orders')
  })

  it('reads Indian mobile numbers however they are typed', () => {
    for (const typed of ['98765 43210', '+91 98765-43210', '919876543210', '09876543210']) {
      expect(normalizePhone(typed), typed).toBe('+919876543210')
    }
    for (const wrong of ['12345', '5876543210', '98765432101', 'call me']) {
      expect(normalizePhone(wrong), wrong).toBeNull()
    }
  })
})
