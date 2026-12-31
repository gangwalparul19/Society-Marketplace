// @vitest-environment node
// Who is told what, run against the real migrations.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, projects } from './supabase'

const admin = '00000000-0000-4000-8000-000000000001'
const seller = '00000000-0000-4000-8000-000000000002'
const buyer = '00000000-0000-4000-8000-000000000003'
const stranger = '00000000-0000-4000-8000-000000000004'
const people = [admin, seller, buyer, stranger]

describe.each(projects)('notifications on %s', (_project, defaults) => {
  let database: Awaited<ReturnType<typeof createDatabase>>
  let shop = ''
  const as = (person: string | null, sql: string, params?: unknown[]) => database.as(person, sql, params)

  /** What a person has been told, oldest first. */
  const told = async (person: string) =>
    (await as(person, 'select kind, title, body, link from notifications order by id')).rows

  const titles = async (person: string) => (await told(person)).map((row) => row.title)

  /** Posts as the app does: the listing first, then its photos. */
  async function post(title: string) {
    const { rows } = await as(
      seller,
      `insert into listings (seller_id, type, title, price_kind, price, diet, handover)
       values ($1, 'food', $2, 'fixed', 100, 'veg', 'both') returning id`,
      [shop, title],
    )
    const id = rows[0].id as string
    await as(seller, 'insert into listing_images (listing_id, position, path) values ($1, 0, $2), ($1, 1, $3)', [
      id,
      `${shop}/${id}/a.jpg`,
      `${shop}/${id}/b.jpg`,
    ])
    return id
  }

  const follow = (person: string, ids = [shop]) => as(person, 'select follow_shops($1)', [ids])

  const order = async (listing: string) =>
    (await as(buyer, `select place_order($1, 2, 'pickup', '', '+919876543210', '') as id`, [listing])).rows[0].id as string

  const act = (person: string, id: string, action: string) => as(person, 'select update_order($1, $2)', [id, action])

  beforeAll(async () => {
    database = await createDatabase(defaults, people)
    for (const [person, name] of [[admin, 'Admin'], [seller, 'Sunita'], [buyer, 'Bina'], [stranger, 'Sid']]) {
      await as(person, `insert into profiles (id, display_name, adult_confirmed, terms_version) values ($1, $2, true, 'v')`, [
        person,
        name,
      ])
    }
    await database.db.query(`update profiles set role = 'admin' where id = $1`, [admin])
  }, 60_000)

  afterAll(() => database.db.close())

  beforeEach(async () => {
    await database.db.exec('delete from sellers; delete from notifications; delete from notification_preferences')
    const { rows } = await as(seller, `select apply_for_shop('Kitchen', 'Tower B', '12', '+919876543210', 'Food') as id`)
    shop = rows[0].id as string
    await as(admin, 'select decide_shop($1, true)', [shop])
    await database.db.exec('delete from notifications')
  })

  it('tells the admin of an application and the applicant of the decision', async () => {
    await database.db.exec('delete from sellers')
    const apply = () => as(stranger, `select apply_for_shop('Crafts', 'Tower A', '3', '+919876543211', 'Candles') as id`)
    const id = (await apply()).rows[0].id
    // Sent again while still waiting.
    await apply()
    expect(await told(admin)).toEqual([
      { kind: 'application', title: 'New seller application', body: 'Crafts, Tower A', link: '/admin' },
    ])

    await as(admin, 'select decide_shop($1, false)', [id])
    expect(await titles(stranger)).toEqual(['Your shop was not approved'])

    await apply()
    expect(await titles(admin)).toHaveLength(2)
    await as(admin, 'select decide_shop($1, true)', [id])
    expect((await told(stranger)).at(-1)).toMatchObject({ title: 'Your shop is approved', link: '/dashboard' })
  })

  it('tells the seller of orders and cancellations, and the buyer of the answers', async () => {
    const listing = await post('Veg thali')
    await act(buyer, await order(listing), 'cancel')
    expect(await told(seller)).toEqual([
      { kind: 'shop_order', title: 'New order from Bina', body: '2 × Veg thali', link: '/dashboard' },
      { kind: 'shop_order', title: 'Bina cancelled an order', body: '2 × Veg thali', link: '/dashboard' },
    ])
    expect(await told(buyer)).toEqual([])

    const second = await order(listing)
    await act(seller, second, 'accept')
    await act(seller, second, 'paid')
    await act(seller, second, 'complete')
    await act(seller, await order(listing), 'decline')
    expect(await titles(buyer)).toEqual([
      'Kitchen accepted your order',
      'Kitchen marked your order done',
      'Kitchen declined your order',
    ])
    expect(await titles(stranger)).toEqual([])
  })

  it('tells only followers of a new listing, at most twice a day, and not again on edits', async () => {
    await follow(buyer)
    await follow(buyer)
    await follow(seller)
    const first = await post('Poha')
    expect(await told(buyer)).toEqual([{ kind: 'new_post', title: 'New from Kitchen', body: 'Poha', link: `/listing/${first}` }])
    expect(await told(stranger)).toEqual([])
    expect(await told(seller)).toEqual([])

    // The app replaces all the photos when a listing is edited.
    await as(seller, 'delete from listing_images where listing_id = $1', [first])
    await as(seller, 'insert into listing_images (listing_id, position, path) values ($1, 0, $2)', [first, `${shop}/${first}/c.jpg`])
    expect(await told(buyer)).toHaveLength(1)

    await post('Upma')
    await post('Idli')
    expect((await told(buyer)).map((row) => row.body)).toEqual(['Poha', 'Upma'])

    // Yesterday's do not count against today.
    await database.db.exec(`update notifications set created_at = now() - interval '1 day'`)
    await post('Dosa')
    expect(await told(buyer)).toHaveLength(3)

    await as(buyer, 'delete from follows where seller_id = $1', [shop])
    await database.db.exec('delete from notifications')
    await post('Vada')
    expect(await told(buyer)).toEqual([])
  })

  it('clears out month-old notifications when something is posted', async () => {
    await follow(buyer)
    await post('Poha')
    await database.db.exec(`update notifications set created_at = now() - interval '31 days'`)
    await post('Upma')
    expect((await told(buyer)).map((row) => row.body)).toEqual(['Upma'])
  })

  it('respects each preference', async () => {
    await follow(buyer)
    await as(buyer, 'select set_notification_preferences(false, false, true)')
    await as(seller, 'select set_notification_preferences(true, true, false)')
    const listing = await post('Poha')
    const id = await order(listing)
    await act(seller, id, 'accept')
    expect(await told(buyer)).toEqual([])
    expect(await told(seller)).toEqual([])

    // Each switch covers only its own kind, and can be turned back on.
    await as(buyer, 'select set_notification_preferences(false, true, true)')
    await act(seller, id, 'complete')
    expect(await titles(buyer)).toEqual(['Kitchen marked your order done'])
    expect((await as(buyer, 'select new_posts, my_orders, shop_orders from notification_preferences')).rows).toEqual([
      { new_posts: false, my_orders: true, shop_orders: true },
    ])
  })

  it('keeps each person’s follows and notifications to themselves', async () => {
    await follow(buyer)
    await post('Poha')
    for (const table of ['follows', 'notifications', 'notification_preferences']) {
      expect((await as(stranger, `select * from ${table}`)).rows, table).toEqual([])
      await expect(as(null, `select * from ${table}`), table).rejects.toThrow('permission denied')
    }
    await as(stranger, 'update notifications set read_at = now()')
    await as(stranger, 'delete from follows')
    expect((await as(buyer, 'select read_at from notifications')).rows).toEqual([{ read_at: null }])
    expect((await as(buyer, 'select * from follows')).rows).toHaveLength(1)

    await as(buyer, 'update notifications set read_at = now()')
    expect((await as(buyer, 'select read_at from notifications')).rows[0].read_at).not.toBeNull()
  })

  it('lets nobody write or send a notification', async () => {
    await expect(
      as(stranger, `insert into notifications (user_id, kind, title, body, link) values ($1, 'new_post', 't', 'b', '/')`, [buyer]),
    ).rejects.toThrow('permission denied')
    await expect(as(stranger, `select notify($1, 'new_post', 't', 'b', '/', null)`, [buyer])).rejects.toThrow('permission denied')
    await post('Poha')
    await expect(as(seller, `update listings set announced = false`)).rejects.toThrow('permission denied')
    await expect(as(buyer, `update notifications set title = 'x'`)).rejects.toThrow('permission denied')
    await expect(as(null, `select follow_shops($1)`, [[shop]])).rejects.toThrow('permission denied')
  })
})
