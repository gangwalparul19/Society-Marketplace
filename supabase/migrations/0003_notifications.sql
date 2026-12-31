-- Follows, what each person wants to be told, and their notifications.
-- Notifications are written only by the triggers here, so nobody can send one by hand.

create table public.follows (
  user_id uuid not null references public.profiles (id) on delete cascade,
  seller_id uuid not null references public.sellers (id) on delete cascade,
  primary key (user_id, seller_id)
);
create index follows_by_seller on public.follows (seller_id);

-- No row means everything is on. News about one's own shop application cannot be turned off.
create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  new_posts boolean not null default true,
  my_orders boolean not null default true,
  shop_orders boolean not null default true
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('new_post', 'my_order', 'shop_order', 'shop_status', 'application')),
  title text not null,
  body text not null,
  link text not null,
  -- The shop it is about, for the daily limit on new posts.
  seller_id uuid references public.sellers (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_by_user on public.notifications (user_id, id desc);
create index notifications_by_age on public.notifications (created_at);

-- Set once followers have been told, so editing a listing's photos does not tell them again.
-- The app has no insert or update grant on it. What is already posted is not announced.
alter table public.listings add column announced boolean not null default false;
update public.listings set announced = true;

---------------------------------------------------------------------------------------------
-- Access.

alter table public.follows enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notifications enable row level security;

revoke all on public.follows, public.notification_preferences, public.notifications from anon, authenticated;

-- Follows are added only by follow_shops().
grant select, delete on public.follows to authenticated;
create policy "read own follows" on public.follows
  for select to authenticated using (user_id = (select auth.uid()));
create policy "unfollow" on public.follows
  for delete to authenticated using (user_id = (select auth.uid()));

-- Preferences are written only by set_notification_preferences().
grant select on public.notification_preferences to authenticated;
create policy "read own preferences" on public.notification_preferences
  for select to authenticated using (user_id = (select auth.uid()));

grant select, update (read_at) on public.notifications to authenticated;
create policy "read own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "mark own notifications read" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.follow_shops(p_sellers uuid[])
returns void language sql security definer set search_path = '' as $$
  insert into public.follows (user_id, seller_id)
  select (select auth.uid()), id from public.sellers where id = any (p_sellers) and status = 'approved'
  on conflict do nothing
$$;

create function public.set_notification_preferences(p_new_posts boolean, p_my_orders boolean, p_shop_orders boolean)
returns void language sql security definer set search_path = '' as $$
  insert into public.notification_preferences (user_id, new_posts, my_orders, shop_orders)
  values ((select auth.uid()), p_new_posts, p_my_orders, p_shop_orders)
  on conflict (user_id) do update
    set new_posts = excluded.new_posts, my_orders = excluded.my_orders, shop_orders = excluded.shop_orders
$$;

---------------------------------------------------------------------------------------------
-- Who is told what.

-- Adds one notification, unless the person has turned that kind off.
create function public.notify(p_user uuid, p_kind text, p_title text, p_body text, p_link text, p_seller uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, title, body, link, seller_id)
  select p_user, p_kind, p_title, p_body, p_link, p_seller
  where coalesce((
    select case p_kind when 'my_order' then my_orders when 'shop_order' then shop_orders end
    from public.notification_preferences where user_id = p_user
  ), true)
$$;

-- The seller hears of new and cancelled orders; the buyer hears the seller's answer.
create function public.notify_order()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  shop public.sellers;
  what text := new.quantity || ' × ' || new.title;
begin
  select * into shop from public.sellers where id = new.seller_id;
  if tg_op = 'INSERT' then
    perform public.notify(shop.owner_id, 'shop_order', 'New order from ' || new.buyer_name, what, '/dashboard', shop.id);
  elsif new.status = 'cancelled' then
    perform public.notify(shop.owner_id, 'shop_order', new.buyer_name || ' cancelled an order', what, '/dashboard', shop.id);
  else
    perform public.notify(new.buyer_id, 'my_order',
      shop.shop_name || case new.status
        when 'accepted' then ' accepted your order'
        when 'declined' then ' declined your order'
        else ' marked your order done' end,
      what, '/orders', shop.id);
  end if;
  return null;
end $$;

create trigger order_placed after insert on public.orders
  for each row execute function public.notify_order();
create trigger order_moved after update of status on public.orders
  for each row when (old.status is distinct from new.status and new.status <> 'requested')
  execute function public.notify_order();

-- Admins hear of applications; the applicant hears the decision.
create function public.notify_shop()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Correcting an application that is still waiting is not news.
  if tg_op = 'UPDATE' and old.status = new.status then
    return null;
  end if;
  if new.status = 'pending' then
    perform public.notify(id, 'application', 'New seller application', new.shop_name || ', ' || new.tower, '/admin', new.id)
    from public.profiles where role = 'admin';
  elsif tg_op = 'UPDATE' then
    perform public.notify(new.owner_id, 'shop_status',
      case new.status
        when 'approved' then 'Your shop is approved'
        when 'rejected' then 'Your shop was not approved'
        else 'Your shop is suspended' end,
      case new.status
        when 'approved' then 'You can post your first listing.'
        when 'rejected' then 'Correct the details and apply again.'
        else 'Contact support to find out why.' end,
      case new.status when 'approved' then '/dashboard' else '/post' end,
      new.id);
  end if;
  return null;
end $$;

create trigger shop_changed after insert or update of status on public.sellers
  for each row execute function public.notify_shop();

-- Followers hear of a new listing once its cover photo is in, so the link opens a complete page.
-- At most 2 a day from each shop: keep in step with limits.alertsPerSellerPerDay in app.config.json.
create function public.announce_listing()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  item public.listings;
  shop public.sellers;
  today timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  update public.listings set announced = true where id = new.listing_id and not announced returning * into item;
  if not found then
    return null;
  end if;
  select * into shop from public.sellers where id = item.seller_id;

  -- Keeps the table small without a scheduled job.
  delete from public.notifications where created_at < now() - interval '30 days';

  insert into public.notifications (user_id, kind, title, body, link, seller_id)
  select f.user_id, 'new_post', 'New from ' || shop.shop_name, item.title, '/listing/' || item.id, shop.id
  from public.follows f
  left join public.notification_preferences p on p.user_id = f.user_id
  where f.seller_id = shop.id and f.user_id <> shop.owner_id and coalesce(p.new_posts, true)
    and (
      select count(*) from public.notifications n
      where n.user_id = f.user_id and n.seller_id = shop.id and n.kind = 'new_post' and n.created_at >= today
    ) < 2;
  return null;
end $$;

create trigger listing_ready after insert on public.listing_images
  for each row when (new.position = 0) execute function public.announce_listing();

-- Functions are open to everyone by default. notify() above all must not be callable.
revoke all on function public.follow_shops(uuid[]), public.set_notification_preferences(boolean, boolean, boolean),
  public.notify(uuid, text, text, text, text, uuid), public.notify_order(), public.notify_shop(),
  public.announce_listing()
  from public, anon, authenticated;
grant execute on function public.follow_shops(uuid[]), public.set_notification_preferences(boolean, boolean, boolean)
  to authenticated;
