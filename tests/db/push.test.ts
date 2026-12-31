// @vitest-environment node
// Who may store and read the addresses phone notifications are sent to.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, projects } from './supabase'

const asha = '00000000-0000-4000-8000-000000000001'
const bina = '00000000-0000-4000-8000-000000000002'
const phone = 'https://fcm.googleapis.com/fcm/send/asha-phone'

describe.each(projects)('push subscriptions on %s', (_project, defaults) => {
  let database: Awaited<ReturnType<typeof createDatabase>>
  const as = (person: string | null, sql: string, params?: unknown[]) => database.as(person, sql, params)
  const save = (person: string | null, endpoint: string) => as(person, `select save_push_subscription($1, 'key', 'secret')`, [endpoint])
  const owners = async () =>
    (await database.db.query<{ user_id: string; endpoint: string }>('select user_id, endpoint from push_subscriptions')).rows

  beforeAll(async () => {
    database = await createDatabase(defaults, [asha, bina])
    for (const person of [asha, bina]) {
      await as(person, `insert into profiles (id, display_name, adult_confirmed, terms_version) values ($1, 'Name', true, 'v')`, [
        person,
      ])
    }
  }, 60_000)

  afterAll(() => database.db.close())
  beforeEach(() => database.db.exec('delete from push_subscriptions'))

  it('accepts the browsers’ push services and nothing else', async () => {
    for (const endpoint of [
      phone,
      'https://jmt17.google.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://wns2-pn1p.notify.windows.com/w/?token=abc',
      'https://web.push.apple.com/abc',
    ]) {
      await save(asha, endpoint)
    }
    for (const endpoint of [
      'http://fcm.googleapis.com/fcm/send/x',
      'https://evil.example/fcm.googleapis.com/',
      'https://evilgoogle.com/x',
      'https://fcm.googleapis.com.evil.example/x',
      'https://fcm.googleapis.com:8080/x',
      'https://user@fcm.googleapis.com/x',
      'https://127.0.0.1/x',
      'https://localhost/x',
    ]) {
      await expect(save(asha, endpoint), endpoint).rejects.toThrow('check constraint')
    }
  })

  it('moves a phone to whoever saves it last, and lets people remove only their own', async () => {
    await save(asha, phone)
    await save(asha, phone)
    await save(bina, phone)
    expect(await owners()).toEqual([{ user_id: bina, endpoint: phone }])

    expect((await as(asha, 'select * from push_subscriptions')).rows).toEqual([])
    await as(asha, 'delete from push_subscriptions')
    expect(await owners()).toHaveLength(1)
    await as(bina, 'delete from push_subscriptions where endpoint = $1', [phone])
    expect(await owners()).toEqual([])
  })

  it('keeps the ten newest devices of each person', async () => {
    for (let device = 1; device <= 12; device++) await save(asha, `${phone}-${device}`)
    await save(bina, phone)
    const endpoints = (await owners()).filter((row) => row.user_id === asha).map((row) => row.endpoint)
    expect(endpoints).toHaveLength(10)
    expect(endpoints).not.toContain(`${phone}-1`)
    expect(endpoints).toContain(`${phone}-12`)
  })

  it('is closed to visitors and cannot be written around the function', async () => {
    await expect(save(null, phone)).rejects.toThrow('permission denied')
    await expect(as(null, 'select * from push_subscriptions')).rejects.toThrow('permission denied')
    await expect(
      as(asha, `insert into push_subscriptions (endpoint, user_id, p256dh, auth) values ($1, $2, 'k', 'a')`, [phone, bina]),
    ).rejects.toThrow('permission denied')
  })

  it('lets the push function read what it needs and drop dead addresses', async () => {
    await save(asha, phone)
    await database.db.exec('set role service_role')
    try {
      await database.db.query('select user_id, title, body, link from notifications where id = 1')
      const found = await database.db.query('select endpoint, p256dh, auth from push_subscriptions where user_id = $1', [asha])
      expect(found.rows).toHaveLength(1)
      await database.db.query('delete from push_subscriptions where endpoint = $1', [phone])
    } finally {
      await database.db.exec('reset role')
    }
    expect(await owners()).toEqual([])
  })
})
