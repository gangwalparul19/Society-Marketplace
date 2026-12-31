-- One profile per signed-in person. A profile exists only once they have confirmed their age
-- and accepted the terms, so "has a profile" means "has consented".

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 40),
  adult_confirmed boolean not null check (adult_confirmed),
  terms_version text not null check (char_length(terms_version) between 1 and 20),
  consented_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Grants are per column: the app cannot set the consent time or change the consent later.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (id, display_name, adult_confirmed, terms_version) on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy "read own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "create own profile" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "rename own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
