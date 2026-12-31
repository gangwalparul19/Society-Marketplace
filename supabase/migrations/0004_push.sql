-- Where to send a notification to a phone or computer that has the app closed (Web Push).

create table public.push_subscriptions (
  -- The server posts to this address, so only the browsers' own push services are accepted.
  endpoint text primary key check (
    char_length(endpoint) <= 1000
    and endpoint ~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|google\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/'
  ),
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  saved_at timestamptz not null default now()
);
create index push_subscriptions_by_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

-- Addresses are added only by save_push_subscription().
grant select, delete on public.push_subscriptions to authenticated;
create policy "read own devices" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "remove own devices" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- The push Edge Function reads these with the service key.
grant select, delete on public.push_subscriptions to service_role;
grant select on public.notifications to service_role;

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  -- A phone passed to another account then receives only that account's news.
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values (p_endpoint, me, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, saved_at = now();
  -- Ten devices each is plenty, and stops one account filling the table.
  delete from public.push_subscriptions where user_id = me and endpoint not in (
    select endpoint from public.push_subscriptions where user_id = me order by saved_at desc limit 10
  );
end $$;

revoke all on function public.save_push_subscription(text, text, text) from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
