// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, projects } from './supabase'

const asha = '00000000-0000-4000-8000-00000000000a'
const ravi = '00000000-0000-4000-8000-00000000000b'

const createProfile = (id: string, name: string, adult = 'true', terms = `'draft-1'`) =>
  `insert into profiles (id, display_name, adult_confirmed, terms_version) values ('${id}', '${name}', ${adult}, ${terms})`

describe.each(projects)('profiles on %s', (_project, defaults) => {
  let database: Awaited<ReturnType<typeof createDatabase>>
  const as = (person: string | null, sql: string) => database.as(person, sql)

  beforeAll(async () => {
    database = await createDatabase(defaults, [asha, ravi])
  }, 60_000)

  afterAll(() => database.db.close())

  it('are refused without the age confirmation or the accepted terms', async () => {
    await expect(as(asha, createProfile(asha, 'Asha', 'false'))).rejects.toThrow(/check constraint/)
    await expect(as(asha, createProfile(asha, 'Asha', 'true', 'null'))).rejects.toThrow(/null value/)
    await expect(as(asha, createProfile(asha, ' A '))).rejects.toThrow(/check constraint/)
  })

  it('can be created only for yourself', async () => {
    await expect(as(asha, createProfile(ravi, 'Not Ravi'))).rejects.toThrow(/row-level security/)
    await as(asha, createProfile(asha, 'Asha'))
    await as(ravi, createProfile(ravi, 'Ravi'))
  })

  it('are readable only by their owner', async () => {
    const { rows } = await as(asha, 'select id, display_name from profiles')
    expect(rows).toEqual([{ id: asha, display_name: 'Asha' }])
  })

  it('are closed to visitors', async () => {
    await expect(as(null, 'select * from profiles')).rejects.toThrow(/permission denied/)
    await expect(as(null, createProfile(asha, 'Anon'))).rejects.toThrow(/permission denied/)
  })

  it('let the owner rename, and no one else', async () => {
    expect((await as(asha, `update profiles set display_name = 'Asha K' where id = '${asha}'`)).affectedRows).toBe(1)
    expect((await as(asha, `update profiles set display_name = 'Hacked' where id = '${ravi}'`)).affectedRows).toBe(0)
    const { rows } = await as(ravi, 'select display_name from profiles')
    expect(rows).toEqual([{ display_name: 'Ravi' }])
  })

  it('keep the consent record and the role out of reach of the app', async () => {
    for (const change of [`consented_at = now()`, `terms_version = 'other'`, `adult_confirmed = true`, `role = 'admin'`]) {
      await expect(as(asha, `update profiles set ${change}`)).rejects.toThrow(/permission denied/)
    }
    await expect(as(asha, 'delete from profiles')).rejects.toThrow(/permission denied/)
  })
})
