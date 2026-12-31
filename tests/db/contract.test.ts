// @vitest-environment node
// There is no Supabase project to try the app against yet, so this records every request the
// app's Supabase code makes and checks each table, column, function and permission it relies on
// against the real migrations.
import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createSupabaseMarket } from '../../src/data/supabaseMarket'
import { createSupabaseBackend } from '../../src/lib/auth/supabaseBackend'
import { stream } from '../../supabase/functions/notifications/index'
import { createDatabase, projects } from './supabase'

interface Sent {
  method: string
  url: URL
  body: unknown
}

const sent: Sent[] = []

const listing = {
  id: 'L',
  seller_id: 'S',
  type: 'food',
  title: 'Veg thali',
  description: '',
  price_kind: 'fixed',
  price: 120,
  quantity_left: 1,
  sold_out: false,
  listing_images: [{ position: 0, path: 'S/L/a.jpg' }],
}
const shop = {
  id: 'S',
  shop_name: 'Kitchen',
  tower: 'Tower B',
  about: 'Food',
  status: 'approved',
  flat: '1204',
  whatsapp: '+919876543210',
  verify_code: 'ABC123',
}

function reply(path: string, single: boolean): unknown {
  if (path.startsWith('/storage/')) return path.includes('/object/listing-photos/') ? { Key: 'k' } : []
  if (path.endsWith('/rpc/my_shop') || path.endsWith('/rpc/shop_applications')) return [shop]
  if (path.endsWith('/rpc/enquiry_count')) return 1
  if (path.endsWith('/rpc/reveal_number')) return shop.whatsapp
  if (path.includes('/rpc/')) return null
  if (path.endsWith('/listings')) return single ? listing : [listing]
  if (path.endsWith('/sellers')) return [shop]
  if (path.endsWith('/listing_images')) return [{ path: 'S/L/a.jpg' }]
  if (path.endsWith('/profiles')) return { display_name: 'Asha', role: 'admin' }
  return []
}

const record: typeof fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input))
  const method = init?.method ?? 'GET'
  sent.push({ method, url, body: typeof init?.body === 'string' ? JSON.parse(init.body) : null })
  const single = new Headers(init?.headers).get('accept')?.includes('pgrst.object') ?? false
  return new Response(JSON.stringify(reply(url.pathname, single)), { headers: { 'content-type': 'application/json' } })
}

const client = createClient('https://project.test', 'sb_publishable_test', {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: record },
})

vi.mock('../../src/lib/supabaseClient', () => ({ supabaseClient: () => client }))

/** Calls everything the app can ask of Supabase. */
async function exercise() {
  const market = createSupabaseMarket(client)
  const draft = { type: 'food', title: 'Veg thali', description: '', priceKind: 'fixed', price: 120, diet: 'veg', handover: 'both' } as const
  const photo = { kind: 'new', full: new Blob(['full']), thumb: new Blob(['thumb']), url: '' } as const

  await market.catalogue()
  await market.myShop()
  await market.applyForShop({ shopName: 'Kitchen', tower: 'B', flat: '1', whatsapp: '98765 43210', about: 'Food' })
  await market.saveListing('S', draft, [photo])
  await market.saveListing('S', draft, [{ kind: 'saved', image: { src: '', thumb: '', path: 'S/L/b.jpg' } }], 'L')
  await market.setSoldOut('L', true)
  await market.removeListing('L')
  await market.placeOrder({ listingId: 'L', quantity: 1, handover: 'pickup', deliverTo: '', phone: '98765 43210', note: '' })
  await market.myOrders('U')
  await market.shopOrders('S')
  await market.updateOrder('O', 'accept')
  await market.revealNumber('S')
  await market.enquiries(7)
  await market.applications()
  await market.decide('S', true)
  await market.follows()
  await market.follow(['00000000-0000-4000-8000-0000000000b1'])
  await market.unfollow('00000000-0000-4000-8000-0000000000b1')
  await market.notifications()
  await market.markNotificationsRead(5)
  await market.notificationPreferences()
  await market.saveNotificationPreferences({ newPosts: true, myOrders: true, shopOrders: false })
  // The Edge Function reads the database too.
  const asked = new Request('https://project.test/functions/v1/notifications', {
    headers: { authorization: 'Bearer t', apikey: 'k' },
  })
  await (await stream(asked, { url: 'https://project.test', lifetimeMs: 0, fetch: record })).text()

  const auth = createSupabaseBackend('https://project.test', 'sb_publishable_test')
  await auth.loadProfile('U')
  await auth.createProfile('U', { displayName: 'Asha', adultConfirmed: true, termsVersion: 'draft-3' })
  await auth.renameProfile('U', 'Asha K')
}

/** The columns named in a select list, grouped by table (an embedded table is named in it). */
function selected(table: string, select: string): [string, string][] {
  const found: [string, string][] = []
  const embedded = /(\w+)\(([^)]*)\)/g
  for (const [, other, columns] of select.matchAll(embedded)) {
    found.push(...columns.split(',').map((column): [string, string] => [other, column]))
  }
  const own = select.replace(embedded, '').split(',').filter(Boolean)
  return [...found, ...own.map((column): [string, string] => [table, column])]
}

describe.each(projects)('the app’s Supabase requests on %s', (_project, defaults) => {
  let database: Awaited<ReturnType<typeof createDatabase>>
  const ask = async (sql: string, params: unknown[]) => Object.values((await database.db.query<Record<string, unknown>>(sql, params)).rows[0] ?? {})[0]

  beforeAll(async () => {
    database = await createDatabase(defaults)
    sent.length = 0
    await exercise()
  }, 60_000)

  afterAll(() => database.db.close())

  it('call only functions that exist, with their argument names, and that members may run', async () => {
    const calls = sent.filter((request) => request.url.pathname.startsWith('/rest/v1/rpc/'))
    expect([...new Set(calls.map((request) => request.url.pathname.split('/').pop()))].sort()).toEqual([
      'apply_for_shop',
      'decide_shop',
      'enquiry_count',
      'follow_shops',
      'my_shop',
      'place_order',
      'reveal_number',
      'set_notification_preferences',
      'shop_applications',
      'update_order',
    ])
    for (const { url, body } of calls) {
      const name = url.pathname.split('/').pop()!
      const { rows } = await database.db.query<{ oid: number; names: string[] | null; inputs: number }>(
        `select oid, proargnames as names, pronargs as inputs from pg_proc
         where proname = $1 and pronamespace = 'public'::regnamespace`,
        [name],
      )
      expect(rows, name).toHaveLength(1)
      const expected = (rows[0].names ?? []).slice(0, rows[0].inputs)
      expect(Object.keys((body as object | null) ?? {}).sort(), name).toEqual([...expected].sort())
      expect(await ask(`select has_function_privilege('authenticated', $1::oid, 'execute')`, [rows[0].oid]), name).toBe(true)
    }
  })

  it('get back the columns the app reads from its functions', async () => {
    for (const name of ['my_shop', 'shop_applications']) {
      const names = (await ask(`select proargnames from pg_proc where proname = $1`, [name])) as string[]
      expect(names).toEqual(expect.arrayContaining(['id', 'shop_name', 'tower', 'about', 'status', 'flat', 'whatsapp', 'verify_code']))
    }
  })

  it('touch only tables and columns the app is allowed to', async () => {
    const calls = sent.filter((request) => /^\/rest\/v1\/(?!rpc\/)/.test(request.url.pathname))
    expect(calls.length).toBeGreaterThan(10)

    for (const { method, url, body } of calls) {
      const table = url.pathname.split('/').pop()!
      const needs: [string, string, string][] = []
      const rows = [body].flat().filter(Boolean) as object[]
      const written = method === 'POST' ? 'INSERT' : method === 'PATCH' ? 'UPDATE' : null
      if (written) for (const column of Object.keys(rows[0] ?? {})) needs.push([table, column, written])
      for (const [owner, column] of selected(table, url.searchParams.get('select') ?? '')) {
        needs.push([owner, column, 'SELECT'])
      }
      for (const [key, value] of url.searchParams) {
        if (key === 'order') needs.push([table, value.split('.')[0], 'SELECT'])
        else if (!['select', 'limit', 'columns'].includes(key)) needs.push([table, key, 'SELECT'])
      }

      for (const [owner, column, privilege] of needs) {
        const allowed = await ask(`select has_column_privilege('authenticated', $1, $2, $3)`, [`public.${owner}`, column, privilege])
        expect(allowed, `${method} ${owner}.${column} ${privilege}`).toBe(true)
      }
      if (method === 'DELETE') {
        expect(await ask(`select has_table_privilege('authenticated', $1, 'DELETE')`, [`public.${table}`]), table).toBe(true)
      }
    }
  })

  it('let visitors read what browsing needs', async () => {
    const market = createSupabaseMarket(client)
    sent.length = 0
    await market.catalogue()
    for (const { url } of sent) {
      const table = url.pathname.split('/').pop()!
      for (const [owner, column] of selected(table, url.searchParams.get('select')!)) {
        expect(await ask(`select has_column_privilege('anon', $1, $2, 'SELECT')`, [`public.${owner}`, column]), `${owner}.${column}`).toBe(true)
      }
    }
  })

  it('use a photo bucket that the migrations create', async () => {
    expect(await ask(`select public from storage.buckets where id = $1`, ['listing-photos'])).toBe(true)
  })
})
