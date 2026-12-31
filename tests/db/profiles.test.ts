// @vitest-environment node
// Runs the real migrations in PGlite (Postgres inside Node), with just enough of Supabase's
// roles and auth schema for the row-level security rules to apply as they do on the server.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const migrations = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url))

const asha = '00000000-0000-4000-8000-00000000000a'
const ravi = '00000000-0000-4000-8000-00000000000b'

const supabaseStandIn = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  insert into auth.users values ('${asha}'), ('${ravi}');
`

// Older Supabase projects hand every new table to the app's roles, so migrations must take
// access away. Newer ones hand out nothing, so migrations must also grant what the app needs.
const oldDefaults = 'alter default privileges in schema public grant all on tables to anon, authenticated;'

let db: PGlite

/** Runs one statement as a signed-in person, or as a visitor when no one is given. */
async function as(person: string | null, sql: string) {
  await db.exec(`set request.jwt.claim.sub = '${person ?? ''}'; set role ${person ? 'authenticated' : 'anon'}`)
  try {
    return await db.query<Record<string, unknown>>(sql)
  } finally {
    await db.exec('reset role')
  }
}

const createProfile = (id: string, name: string, adult = 'true', terms = `'draft-1'`) =>
  `insert into profiles (id, display_name, adult_confirmed, terms_version) values ('${id}', '${name}', ${adult}, ${terms})`

describe.each([
  ['a project that grants new tables by default', oldDefaults],
  ['a project that grants nothing by default', ''],
])('profiles on %s', (_project, defaults) => {
  beforeAll(async () => {
    db = new PGlite()
    await db.exec(supabaseStandIn + defaults)
    for (const file of readdirSync(migrations).sort()) {
      await db.exec(readFileSync(path.join(migrations, file), 'utf8'))
    }
  }, 60_000)

  afterAll(() => db.close())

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

  it('keep the consent record out of reach of the app', async () => {
    for (const change of [`consented_at = now()`, `terms_version = 'other'`, `adult_confirmed = true`]) {
      await expect(as(asha, `update profiles set ${change}`)).rejects.toThrow(/permission denied/)
    }
    await expect(as(asha, 'delete from profiles')).rejects.toThrow(/permission denied/)
  })
})
