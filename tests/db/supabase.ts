// Just enough of Supabase for the real migrations to run in PGlite (Postgres inside Node),
// with its roles, auth schema and storage tables, so the access rules apply as on the server.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'

const migrations = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url))

const standIn = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable
    as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema auth, public, storage to anon, authenticated, service_role;
  grant select, insert, delete on storage.objects to authenticated;
`

// Older Supabase projects hand every new table to the app's roles, so migrations must take
// access away. Newer ones hand out nothing, so migrations must also grant what the app needs.
export const projects: [string, string][] = [
  [
    'a project that grants new tables by default',
    'alter default privileges in schema public grant all on tables to anon, authenticated;',
  ],
  ['a project that grants nothing by default', 'alter default privileges revoke execute on functions from public;'],
]

export async function createDatabase(defaults = '', users: string[] = []) {
  const db = new PGlite()
  await db.exec(standIn + defaults)
  for (const user of users) await db.query('insert into auth.users values ($1)', [user])
  for (const file of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(path.join(migrations, file), 'utf8'))
  }

  /** Runs one statement as a signed-in person, or as a visitor when no one is given. */
  async function as(person: string | null, sql: string, params: unknown[] = []) {
    await db.exec(`set request.jwt.claim.sub = '${person ?? ''}'; set role ${person ? 'authenticated' : 'anon'}`)
    try {
      return await db.query<Record<string, unknown>>(sql, params)
    } finally {
      await db.exec('reset role')
    }
  }

  return { db, as }
}
