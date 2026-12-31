// @vitest-environment node
// The demo shops: added by the seed file, shown to everyone as demos, never sent an order or
// asked for a number, and all removed by the removal file without touching real shops.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { bundledImage, isBundledPath } from '../../src/data/art'
import { createDatabase, projects } from './supabase'

const seed = (file: string) => readFileSync(fileURLToPath(new URL(`../../supabase/seed/${file}`, import.meta.url)), 'utf8')
const photo = (path: string) => fileURLToPath(new URL(`../../public${path}`, import.meta.url))

const person = (letter: string) => `00000000-0000-4000-8000-00000000000${letter}`
const admin = person('a')
const seller = person('b')
const buyer = person('c')

describe.each(projects)('demo shops on %s', (_project, defaults) => {
  let database: Awaited<ReturnType<typeof createDatabase>>
  let realShop: string
  const as = (who: string | null, sql: string, params: unknown[] = []) => database.as(who, sql, params)
  const one = async (who: string | null, sql: string, params: unknown[] = []) =>
    Object.values((await as(who, sql, params)).rows[0] ?? {})[0]

  beforeAll(async () => {
    database = await createDatabase(defaults, [admin, seller, buyer])
    for (const [id, name] of [[admin, 'Admin'], [seller, 'Seema'], [buyer, 'Bharat']]) {
      await as(id, `insert into profiles (id, display_name, adult_confirmed, terms_version) values ($1, $2, true, 'draft-4')`, [id, name])
    }
    await database.db.query(`update profiles set role = 'admin' where id = $1`, [admin])
    realShop = (await one(seller, `select apply_for_shop('Real Kitchen', 'Tower B', '1204', '+919876543210', 'Home food')`)) as string
    await as(admin, 'select decide_shop($1, true)', [realShop])
    // Run twice: the second run must change nothing.
    await database.db.exec(seed('demo_shops.sql'))
    await database.db.exec(seed('demo_shops.sql'))
  }, 60_000)

  afterAll(() => database.db.close())

  it('adds 10 demo shops that visitors see, marked as demos', async () => {
    const shops = (await as(null, 'select shop_name, demo from sellers order by shop_name')).rows
    expect(shops.filter((shop) => shop.demo)).toHaveLength(10)
    expect(shops).toContainEqual({ shop_name: 'Real Kitchen', demo: false })
    expect(await one(null, 'select count(*)::int from listings')).toBe(21)
    // Every listing has a cover photo, and every photo ships with the app.
    expect(await one(null, 'select count(distinct listing_id)::int from listing_images where position = 0')).toBe(21)
    const paths = (await as(null, 'select path from listing_images')).rows.map((row) => row.path as string)
    for (const path of paths) {
      expect(isBundledPath(path), path).toBe(true)
      expect(() => readFileSync(photo(path)), path).not.toThrow()
      expect(() => readFileSync(photo(path.replace('.webp', '-480.webp'))), path).not.toThrow()
      // Chat apps need a JPEG under 300 KB for the link preview.
      const preview = readFileSync(photo(bundledImage(path).og!))
      expect(preview.subarray(0, 2).toString('hex'), path).toBe('ffd8')
      expect(preview.length, path).toBeLessThan(300_000)
    }
  })

  it('cannot be marked or made by the app', async () => {
    await expect(as(seller, 'update sellers set demo = true')).rejects.toThrow(/permission denied/)
    await expect(
      as(seller, `insert into sellers (shop_name, tower, about, demo) values ('Fake', 'A', 'Fake shop', true)`),
    ).rejects.toThrow(/permission denied/)
    // A shop without an owner must be a demo.
    await expect(
      database.db.query(`insert into sellers (shop_name, tower, about, status) values ('Nobody', 'A', 'No owner', 'approved')`),
    ).rejects.toThrow(/sellers_owner_unless_demo/)
  })

  it('refuses orders and number requests, with a message the buyer can read', async () => {
    // The kurta has no cut-off, so nothing but the demo rule stands in the way.
    const kurta = '0de00001-0000-4000-8000-000000000007'
    await expect(as(buyer, `select place_order($1, 1, 'pickup', '', '+919812345678', '')`, [kurta])).rejects.toThrow(
      /This is a demo shop/,
    )
    const demoShop = '0de00000-0000-4000-8000-000000000003'
    await expect(as(buyer, 'select reveal_number($1)', [demoShop])).rejects.toThrow(/This is a demo shop/)
    for (const table of ['orders', 'contact_events']) {
      const { rows } = await database.db.query<{ n: number }>(`select count(*)::int as n from ${table}`)
      expect(rows[0].n, table).toBe(0)
    }
    // A real shop still works as before.
    expect(await one(buyer, 'select reveal_number($1)', [realShop])).toBe('+919876543210')
  })

  it('can all be removed at once, leaving real shops alone', async () => {
    await as(buyer, 'select follow_shops($1)', [['0de00000-0000-4000-8000-000000000002', realShop]])
    await database.db.exec(seed('remove_demo_shops.sql'))
    expect((await as(null, 'select shop_name from sellers')).rows).toEqual([{ shop_name: 'Real Kitchen' }])
    expect(await one(null, 'select count(*)::int from listings')).toBe(0)
    expect(await one(null, 'select count(*)::int from listing_images')).toBe(0)
    expect((await as(buyer, 'select seller_id from follows')).rows).toEqual([{ seller_id: realShop }])
  })
})
