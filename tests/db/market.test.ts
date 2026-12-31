// @vitest-environment node
// The rules for shops, listings, photos, orders and numbers, run as the people involved.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import config from '../../app.config.json'
import { createDatabase, projects } from './supabase'

const person = (letter: string) => `00000000-0000-4000-8000-00000000000${letter}`
const admin = person('a')
const seller = person('b')
const buyer = person('c')
const other = person('d')

describe.each(projects)('the market on %s', (_project, defaults) => {
  let database: Awaited<ReturnType<typeof createDatabase>>
  let shop: string
  let thali: string

  const as = (who: string | null, sql: string, params: unknown[] = []) => database.as(who, sql, params)
  const one = async (who: string | null, sql: string, params: unknown[] = []) =>
    Object.values((await as(who, sql, params)).rows[0] ?? {})[0]

  const apply = (who: string, name = 'Test Kitchen') =>
    one(who, `select apply_for_shop($1, 'Tower B', '1204', '+919876543210', 'Home food')`, [name])

  const post = async (who: string, extra: Record<string, unknown> = {}) => {
    const row: Record<string, unknown> = {
      seller_id: shop,
      type: 'food',
      title: 'Veg thali',
      description: 'Lunch',
      price_kind: 'fixed',
      price: 120,
      diet: 'veg',
      handover: 'both',
      ...extra,
    }
    const columns = Object.keys(row)
    return (await one(
      who,
      `insert into listings (${columns.join()}) values (${columns.map((_, i) => `$${i + 1}`).join()}) returning id`,
      Object.values(row),
    )) as string
  }

  const order = (who: string, listing: string, quantity = 1, handover = 'pickup', deliverTo = '') =>
    one(who, `select place_order($1, $2, $3, $4, '+919812345678', '')`, [listing, quantity, handover, deliverTo]) as Promise<string>

  const act = (who: string, id: string, action: string) => as(who, 'select update_order($1, $2)', [id, action])

  const stock = async (listing: string) =>
    (await database.db.query('select quantity_left, sold_out from listings where id = $1', [listing])).rows[0]

  beforeAll(async () => {
    database = await createDatabase(defaults, [admin, seller, buyer, other])
    for (const [id, name] of [[admin, 'Admin'], [seller, 'Seema'], [buyer, 'Bharat'], [other, 'Omar']]) {
      await as(id, `insert into profiles (id, display_name, adult_confirmed, terms_version) values ($1, $2, true, 'draft-3')`, [id, name])
    }
    await database.db.query(`update profiles set role = 'admin' where id = $1`, [admin])
  }, 60_000)

  afterAll(() => database.db.close())

  it('keeps a new shop private until an admin approves it', async () => {
    await expect(apply(seller, 'x')).rejects.toThrow(/check constraint/)
    shop = (await apply(seller)) as string
    expect((await as(null, 'select id from sellers')).rows).toEqual([])
    await expect(post(seller)).rejects.toThrow(/row-level security/)

    await expect(as(seller, 'select decide_shop($1, true)', [shop])).rejects.toThrow(/Only an admin/)
    expect((await as(buyer, 'select * from shop_applications()')).rows).toEqual([])
    const [application] = (await as(admin, 'select * from shop_applications()')).rows
    expect(application).toMatchObject({ shop_name: 'Test Kitchen', flat: '1204', owner_name: 'Seema' })
    expect(application.verify_code).toMatch(/^[0-9A-F]{6}$/)

    await as(admin, 'select decide_shop($1, true)', [shop])
    expect((await as(null, 'select shop_name from sellers')).rows).toEqual([{ shop_name: 'Test Kitchen' }])
    await expect(apply(seller, 'Second try')).rejects.toThrow(/already have a shop/)
  })

  it('never hands out a flat or number by reading tables', async () => {
    for (const who of [null, buyer, seller]) {
      await expect(as(who, 'select * from seller_contacts')).rejects.toThrow(/permission denied/)
      await expect(as(who, 'select owner_id from sellers')).rejects.toThrow(/permission denied/)
    }
    await expect(as(null, 'select * from my_shop()')).rejects.toThrow(/permission denied/)
    expect((await as(buyer, 'select * from my_shop()')).rows).toEqual([])
    expect((await as(seller, 'select flat from my_shop()')).rows).toEqual([{ flat: '1204' }])
  })

  it('lets only the approved owner post and change listings', async () => {
    await expect(post(buyer)).rejects.toThrow(/row-level security/)
    await expect(post(seller, { diet: null })).rejects.toThrow(/check constraint/)
    await expect(post(seller, { price: null })).rejects.toThrow(/check constraint/)
    await expect(post(seller, { type: 'service', diet: null })).rejects.toThrow(/check constraint/)
    thali = await post(seller, { quantity_left: 3 })

    expect((await as(null, 'select title from listings')).rows).toEqual([{ title: 'Veg thali' }])
    expect((await as(buyer, `update listings set title = 'Taken over'`)).affectedRows).toBe(0)
    expect((await as(buyer, 'delete from listings')).affectedRows).toBe(0)
    await expect(as(seller, 'update listings set seller_id = gen_random_uuid()')).rejects.toThrow(/permission denied/)
  })

  it('allows five photos, only in the shop’s own folder', async () => {
    const add = (who: string, position: number, path = `${shop}/${thali}/${position}.jpg`) =>
      as(who, 'insert into listing_images (listing_id, position, path) values ($1, $2, $3)', [thali, position, path])

    for (const position of [0, 1, 2, 3, 4]) await add(seller, position)
    await expect(add(seller, 5)).rejects.toThrow(/check constraint/)
    await expect(add(buyer, 0)).rejects.toThrow(/row-level security/)
    await as(seller, 'delete from listing_images where position = 4')
    await expect(add(seller, 4, 'someone-else/x.jpg')).rejects.toThrow(/row-level security/)
    expect((await as(null, 'select path from listing_images')).rows).toHaveLength(4)

    const upload = (who: string, folder: string) =>
      as(who, `insert into storage.objects (bucket_id, name) values ('listing-photos', $1)`, [`${folder}/a.jpg`])
    await upload(seller, shop)
    await expect(upload(buyer, shop)).rejects.toThrow(/row-level security/)
    await expect(upload(seller, 'someone-else')).rejects.toThrow(/row-level security/)
    expect((await as(buyer, 'delete from storage.objects')).affectedRows).toBe(0)
  })

  it('takes orders without overselling', async () => {
    await expect(order(seller, thali)).rejects.toThrow(/your own shop/)
    await expect(order(buyer, thali, 4)).rejects.toThrow(/Only 3 left/)
    await expect(order(buyer, thali, 1, 'delivery', ' ')).rejects.toThrow(/check constraint/)

    const first = await order(buyer, thali, 2, 'delivery', 'Tower C 301')
    await expect(order(buyer, thali)).rejects.toThrow(/already have a request/)
    expect(await stock(thali)).toEqual({ quantity_left: 1, sold_out: false })

    const second = await order(other, thali)
    expect(await stock(thali)).toEqual({ quantity_left: 0, sold_out: true })
    await expect(order(admin, thali)).rejects.toThrow(/Not taking orders/)

    // Declining puts the stock back and opens the listing again.
    await act(seller, second, 'decline')
    expect(await stock(thali)).toEqual({ quantity_left: 1, sold_out: false })
    expect((await as(buyer, 'select id from orders')).rows).toEqual([{ id: first }])
    expect((await as(seller, 'select id from orders')).rows).toHaveLength(2)
    expect((await as(admin, 'select id from orders')).rows).toEqual([])
    await expect(as(null, 'select * from orders')).rejects.toThrow(/permission denied/)
    await expect(as(buyer, `update orders set paid = true`)).rejects.toThrow(/permission denied/)
  })

  it('moves an order only as each side is allowed to', async () => {
    const [{ id }] = (await as(buyer, `select id from orders where status = 'requested'`)).rows as { id: string }[]
    for (const action of ['accept', 'complete', 'paid']) {
      await expect(act(buyer, id, action)).rejects.toThrow(/cannot be done/)
    }
    await expect(act(seller, id, 'paid')).rejects.toThrow(/cannot be done/)
    await expect(act(admin, id, 'accept')).rejects.toThrow(/cannot be done/)

    await act(seller, id, 'accept')
    await expect(act(buyer, id, 'cancel')).rejects.toThrow(/cannot be done/)
    await act(seller, id, 'paid')
    await act(seller, id, 'complete')
    expect((await as(seller, 'select status, paid from orders where id = $1', [id])).rows).toEqual([
      { status: 'completed', paid: true },
    ])

    const again = await order(buyer, thali)
    await act(buyer, again, 'cancel')
    expect(await stock(thali)).toEqual({ quantity_left: 1, sold_out: false })
  })

  it('refuses orders after the cut-off and for things priced by message', async () => {
    const late = await post(seller, { closes_at: '2020-01-01T00:00:00Z' })
    await expect(order(buyer, late)).rejects.toThrow(/Not taking orders/)
    const custom = await post(seller, { price_kind: 'from' })
    await expect(order(buyer, custom)).rejects.toThrow(/Message the seller/)
    const pickupOnly = await post(seller, { handover: 'pickup' })
    await expect(order(buyer, pickupOnly, 1, 'delivery', 'Tower C')).rejects.toThrow(/does not offer/)
  })

  it('releases a number to signed-in people, counts it once a day and stops at the limit', async () => {
    await expect(as(null, 'select reveal_number($1)', [shop])).rejects.toThrow(/permission denied/)
    expect(await one(buyer, 'select reveal_number($1)', [shop])).toBe('+919876543210')
    expect(await one(buyer, 'select reveal_number($1)', [shop])).toBe('+919876543210')
    expect(await one(seller, 'select enquiry_count(7)')).toBe(1)
    expect(await one(buyer, 'select enquiry_count(7)')).toBe(0)

    // Fill up the day with visits to other shops.
    const limit = config.limits.dailyNumberReveals
    await database.db.exec(`
      with people as (
        insert into auth.users select gen_random_uuid() from generate_series(1, ${limit}) returning id
      ), members as (
        insert into profiles (id, display_name, adult_confirmed, terms_version)
        select id, 'Extra', true, 'draft-3' from people returning id
      ), shops as (
        insert into sellers (owner_id, shop_name, tower, about, status)
        select id, 'Extra shop', 'Tower A', 'Things', 'approved' from members returning id
      )
      insert into contact_events (seller_id, viewer_id) select id, '${other}' from shops;
    `)
    await expect(one(other, 'select reveal_number($1)', [shop])).rejects.toThrow(/today's limit/)
  })
})
