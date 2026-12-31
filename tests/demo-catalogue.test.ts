// @vitest-environment node
// How the app reads demo shops from Supabase: marked as made up, with the bundled pictures,
// and with a cut-off that comes round again each day.
import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createSupabaseMarket } from '../src/data/supabaseMarket'

const yesterday = new Date(Date.now() - 20 * 3_600_000).toISOString()
const listing = (id: string, seller: string, path: string) => ({
  id,
  seller_id: seller,
  type: 'food',
  title: 'Veg thali',
  description: '',
  price_kind: 'fixed',
  price: 120,
  diet: 'veg',
  handover: 'both',
  closes_at: yesterday,
  quantity_left: 6,
  sold_out: false,
  listing_images: [{ position: 0, path }],
})
const rows: Record<string, unknown[]> = {
  sellers: [
    { id: 'D', shop_name: 'Demo Kitchen', tower: 'Tower B', about: 'Food', demo: true },
    { id: 'R', shop_name: 'Real Kitchen', tower: 'Tower C', about: 'Food', demo: false },
  ],
  listings: [listing('L1', 'D', '/photos/thali.webp'), listing('L2', 'R', 'R/L2/a.jpg')],
}

const client = createClient('https://project.test', 'sb_publishable_test', {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: async (input) => {
      const table = new URL(input instanceof Request ? input.url : String(input)).pathname.split('/').pop()!
      return Response.json(rows[table] ?? [])
    },
  },
})

describe('demo shops from the database', () => {
  it('are marked, use the bundled pictures and never look closed', async () => {
    const { sellers, listings } = await createSupabaseMarket(client).catalogue()
    expect(sellers.map((seller) => [seller.id, seller.sample ?? false])).toEqual([
      ['D', true],
      ['R', false],
    ])
    const [demo, real] = listings
    expect(demo.images[0]).toMatchObject({ src: '/photos/thali.webp', thumb: '/photos/thali-480.webp', og: '/og/thali.jpg' })
    expect(new Date(demo.closesAt!).getTime()).toBeGreaterThan(Date.now())
    expect(new Date(demo.closesAt!).getUTCMinutes()).toBe(new Date(yesterday).getUTCMinutes())
    // A real seller's closed listing stays closed, and its photo comes from storage.
    expect(real.closesAt).toBe(yesterday)
    expect(real.images[0].src).toBe('https://project.test/storage/v1/object/public/listing-photos/R/L2/a.jpg')
  })
})
