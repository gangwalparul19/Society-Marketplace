-- Demo shops: made-up shops that show residents how the app works before real sellers join.
-- The shops themselves are added by supabase/seed/demo_shops.sql and removed, all at once, by
-- supabase/seed/remove_demo_shops.sql.
--
-- A demo shop has no owner, so nobody can sign in as it, edit it or receive its orders.
-- The app marks it as a demo everywhere it appears, and the database refuses orders and
-- number requests for it, so no buyer waits for an answer that never comes.

alter table public.sellers add column demo boolean not null default false;
alter table public.sellers alter column owner_id drop not null;
alter table public.sellers add constraint sellers_owner_unless_demo check (demo or owner_id is not null);

-- Browsing needs to know which shops are demos. Nobody can set the flag from the app.
grant select (demo) on public.sellers to anon, authenticated;

create function public.refuse_demo_shop()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.sellers where id = new.seller_id and demo) then
    raise exception 'This is a demo shop. Orders and messages to it are not sent to anyone.';
  end if;
  return new;
end $$;

-- place_order() and reveal_number() write these rows, so the refusal reaches the buyer as their error.
create trigger orders_not_for_demo_shops before insert on public.orders
  for each row execute function public.refuse_demo_shop();
create trigger contacts_not_for_demo_shops before insert on public.contact_events
  for each row execute function public.refuse_demo_shop();

revoke all on function public.refuse_demo_shop() from public, anon, authenticated;
