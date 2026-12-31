import { describe, expect, it } from 'vitest'
import { bundledImage, isBundledPath } from '../data/art'
import type { Listing, Seller } from '../data/types'
import { closingLabel, countdown, formatPrice, isClosingSoon, isOpen, nextDailyCutoff, searchListings } from './listings'

const now = new Date('2027-01-04T10:00:00+05:30')
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString()

describe('demo listings', () => {
  it('keep their cut-off time of day, moved on to the next one still ahead', () => {
    expect(nextDailyCutoff(at(30), now)).toBe(at(30))
    expect(nextDailyCutoff(at(-30), now)).toBe(at(24 * 60 - 30))
    // Seeded a week ago at 1 pm.
    expect(nextDailyCutoff(at(3 * 60 - 7 * 24 * 60), now)).toBe(at(3 * 60))
    expect(nextDailyCutoff(at(0), now)).toBe(at(24 * 60))
  })

  it('use the pictures that ship with the app, and nothing else', () => {
    expect(bundledImage('/photos/thali-2.webp')).toEqual({
      src: '/photos/thali-2.webp',
      thumb: '/photos/thali-2-480.webp',
      og: '/og/thali.jpg',
      path: '/photos/thali-2.webp',
    })
    expect(bundledImage('/photos/money-plant.webp').og).toBe('/og/money-plant.jpg')
    for (const path of ['shop/listing/a.jpg', '/photos/../secret.webp', 'https://x.test/photos/a.webp', '/photos/a.jpg']) {
      expect(isBundledPath(path), path).toBe(false)
    }
  })
})

const listing = (overrides: Partial<Listing>): Listing => ({
  id: 'a',
  sellerId: 's',
  type: 'food',
  title: 'Veg thali',
  description: 'Lunch',
  priceKind: 'fixed',
  price: 120,
  images: [],
  ...overrides,
})

const sellers: Seller[] = [{ id: 's', shopName: 'Test Kitchen', tower: 'Tower A', about: '' }]

describe('formatPrice', () => {
  it('covers fixed, from and ask prices in rupees', () => {
    expect(formatPrice(listing({ price: 1500 }))).toBe('₹1,500')
    expect(formatPrice(listing({ priceKind: 'from', price: 550 }))).toBe('From ₹550')
    expect(formatPrice(listing({ priceKind: 'ask', price: undefined }))).toBe('Ask price')
  })
})

describe('countdown', () => {
  it('counts hours, minutes and seconds only within the last day', () => {
    expect(countdown(at(125), now)).toBe('2h 05m 00s')
    expect(countdown(at(1.5), now)).toBe('1m 30s')
    expect(countdown(at(-1), now)).toBeNull()
    expect(countdown(at(25 * 60), now)).toBeNull()
  })
})

describe('availability', () => {
  it('closes after the cut-off or when sold out', () => {
    expect(isOpen(listing({ closesAt: at(5) }), now)).toBe(true)
    expect(isOpen(listing({ closesAt: at(-5) }), now)).toBe(false)
    expect(isOpen(listing({ soldOut: true }), now)).toBe(false)
  })

  it('treats the next 24 hours as closing soon', () => {
    expect(isClosingSoon(listing({ closesAt: at(23 * 60) }), now)).toBe(true)
    expect(isClosingSoon(listing({ closesAt: at(25 * 60) }), now)).toBe(false)
    expect(isClosingSoon(listing({}), now)).toBe(false)
  })

  it('words the time left', () => {
    expect(closingLabel(at(40), now)).toBe('Closes in 40 min')
    expect(closingLabel(at(180), now)).toBe('Closes in 3 h')
    expect(closingLabel(at(-1), now)).toBe('Orders closed')
    expect(closingLabel(at(48 * 60), now)).toMatch(/^Closes Wed/)
  })
})

describe('searchListings', () => {
  const listings = [
    listing({ id: 'gone', title: 'Paneer thali', soldOut: true }),
    listing({ id: 'thali' }),
    listing({ id: 'maths', type: 'service', title: 'Maths tuition', description: 'Classes' }),
  ]
  const ids = (query: string, type: Listing['type'] | null = null) =>
    searchListings(listings, sellers, { query, type }, now).map((item) => item.id)

  it('matches every word, in any case, including the shop name', () => {
    expect(ids('THALI test')).toEqual(['thali', 'gone'])
    expect(ids('thali tuition')).toEqual([])
  })

  it('filters by category', () => {
    expect(ids('', 'service')).toEqual(['maths'])
  })

  it('puts open listings first', () => {
    expect(ids('')).toEqual(['thali', 'maths', 'gone'])
  })
})
