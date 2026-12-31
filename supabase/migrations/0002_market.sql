-- Sellers, listings with up to five photos, orders and number release.
-- Money is whole rupees. Everything is closed by default; grants and policies open only what
-- the app needs, and anything with rules to enforce goes through a function.

alter table public.profiles add column role text not null default 'member' check (role in ('member', 'admin'));
-- The app has no insert or update grant on role. Make an admin in the SQL editor (see SETUP.md).

create table public.sellers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  shop_name text not null check (char_length(btrim(shop_name)) between 2 and 40),
  tower text not null check (char_length(btrim(tower)) between 1 and 20),
  about text not null check (char_length(btrim(about)) between 2 and 140),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  created_at timestamptz not null default now()
);

-- No grants at all: numbers leave only through reveal_number(), one at a time.
create table public.seller_contacts (
  seller_id uuid primary key references public.sellers (id) on delete cascade,
  flat text not null check (char_length(btrim(flat)) between 1 and 20),
  whatsapp text not null check (whatsapp ~ '^\+91[6-9][0-9]{9}$'),
  verify_code text not null default upper(substr(md5(gen_random_uuid()::text), 1, 6))
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers (id) on delete cascade,
  type text not null check (type in ('food', 'product', 'service', 'secondhand')),
  title text not null check (char_length(btrim(title)) between 3 and 80),
  description text not null default '' check (char_length(description) <= 500),
  price_kind text not null check (price_kind in ('fixed', 'from', 'ask')),
  price integer check (price between 1 and 1000000),
  unit text check (char_length(unit) <= 30),
  diet text check (diet in ('veg', 'egg', 'nonveg')),
  handover text check (handover in ('pickup', 'delivery', 'both')),
  condition text check (char_length(condition) <= 40),
  closes_at timestamptz,
  -- Null means no limit.
  quantity_left integer check (quantity_left between 0 and 1000),
  sold_out boolean not null default false,
  created_at timestamptz not null default now(),
  check ((price_kind = 'ask') = (price is null)),
  check ((type = 'food') = (diet is not null)),
  check ((type = 'service') = (handover is null)),
  check (condition is null or type = 'secondhand')
);
create index listings_by_seller on public.listings (seller_id);

-- Position 0 is the cover. The range and the key together allow at most five.
create table public.listing_images (
  listing_id uuid not null references public.listings (id) on delete cascade,
  position smallint not null check (position between 0 and 4),
  path text not null check (char_length(path) <= 200),
  primary key (listing_id, position)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  -- Order history outlives a deleted listing, so the title and price are copied in.
  listing_id uuid references public.listings (id) on delete set null,
  seller_id uuid not null references public.sellers (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  quantity integer not null check (quantity between 1 and 20),
  unit_price integer not null check (unit_price >= 1),
  handover text not null check (handover in ('pickup', 'delivery')),
  deliver_to text check (char_length(deliver_to) <= 60),
  buyer_name text not null,
  buyer_phone text not null check (buyer_phone ~ '^\+91[6-9][0-9]{9}$'),
  note text check (char_length(note) <= 200),
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'declined', 'cancelled', 'completed')),
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  check (handover <> 'delivery' or coalesce(char_length(btrim(deliver_to)), 0) > 0)
);
-- Stops one person holding all the stock with repeated requests.
create unique index orders_one_open_request on public.orders (listing_id, buyer_id) where status = 'requested';
create index orders_by_seller on public.orders (seller_id, created_at desc);
create index orders_by_buyer on public.orders (buyer_id, created_at desc);

-- One row per person per shop per day: the daily limit on numbers, and the seller's enquiry count.
create table public.contact_events (
  seller_id uuid not null references public.sellers (id) on delete cascade,
  viewer_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  primary key (seller_id, viewer_id, day)
);
create index contact_events_by_viewer on public.contact_events (viewer_id, day);

---------------------------------------------------------------------------------------------
-- Helpers for the policies. They run as the owner, so policies need no access to owner_id.

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
$$;

create function public.shop_is_public(p_seller uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sellers where id = p_seller and status = 'approved')
$$;

create function public.owns_shop(p_seller uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sellers where id = p_seller and owner_id = (select auth.uid()))
$$;

create function public.owns_approved_shop(p_seller uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sellers where id = p_seller and owner_id = (select auth.uid()) and status = 'approved'
  )
$$;

-- Photos live in a folder named after the shop.
create function public.owns_photo_folder(p_folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sellers
    where id::text = p_folder and owner_id = (select auth.uid()) and status = 'approved'
  )
$$;

---------------------------------------------------------------------------------------------
-- Access.

alter table public.sellers enable row level security;
alter table public.seller_contacts enable row level security;
alter table public.listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.orders enable row level security;
alter table public.contact_events enable row level security;

revoke all on public.sellers, public.seller_contacts, public.listings, public.listing_images,
  public.orders, public.contact_events from anon, authenticated;

grant select (id, shop_name, tower, about, status) on public.sellers to anon, authenticated;
create policy "approved shops are public" on public.sellers
  for select to anon, authenticated using (status = 'approved');

grant select on public.listings to anon, authenticated;
grant insert (seller_id, type, title, description, price_kind, price, unit, diet, handover, condition,
  closes_at, quantity_left) on public.listings to authenticated;
grant update (type, title, description, price_kind, price, unit, diet, handover, condition,
  closes_at, quantity_left, sold_out) on public.listings to authenticated;
grant delete on public.listings to authenticated;

create policy "listings of approved shops are public" on public.listings
  for select to anon, authenticated using (public.shop_is_public(seller_id) or public.owns_shop(seller_id));
create policy "approved sellers post" on public.listings
  for insert to authenticated with check (public.owns_approved_shop(seller_id));
create policy "approved sellers edit their own" on public.listings
  for update to authenticated
  using (public.owns_approved_shop(seller_id)) with check (public.owns_approved_shop(seller_id));
create policy "approved sellers delete their own" on public.listings
  for delete to authenticated using (public.owns_approved_shop(seller_id));

grant select on public.listing_images to anon, authenticated;
grant insert (listing_id, position, path), delete on public.listing_images to authenticated;

create policy "photos follow their listing" on public.listing_images
  for select to anon, authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "sellers add photos to their own listings" on public.listing_images
  for insert to authenticated
  with check (exists (
    select 1 from public.listings l
    where l.id = listing_id and public.owns_approved_shop(l.seller_id) and split_part(path, '/', 1) = l.seller_id::text
  ));
create policy "sellers remove their own photos" on public.listing_images
  for delete to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and public.owns_approved_shop(l.seller_id)));

-- Orders are written only by place_order() and update_order().
grant select on public.orders to authenticated;
create policy "buyer and seller see the order" on public.orders
  for select to authenticated using (buyer_id = (select auth.uid()) or public.owns_shop(seller_id));

---------------------------------------------------------------------------------------------
-- What the app may do beyond plain reads and writes.

create function public.my_shop()
returns table (id uuid, shop_name text, tower text, about text, status text, flat text, whatsapp text, verify_code text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.shop_name, s.tower, s.about, s.status, c.flat, c.whatsapp, c.verify_code
  from public.sellers s join public.seller_contacts c on c.seller_id = s.id
  where s.owner_id = (select auth.uid())
$$;

create function public.apply_for_shop(p_shop_name text, p_tower text, p_flat text, p_whatsapp text, p_about text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  shop uuid;
begin
  if not exists (select 1 from public.profiles where id = me) then
    raise exception 'Sign up first';
  end if;

  -- A pending or rejected application can be sent again; an approved or suspended shop cannot.
  insert into public.sellers as s (owner_id, shop_name, tower, about)
  values (me, btrim(p_shop_name), btrim(p_tower), btrim(p_about))
  on conflict (owner_id) do update
    set shop_name = excluded.shop_name, tower = excluded.tower, about = excluded.about, status = 'pending'
    where s.status in ('pending', 'rejected')
  returning s.id into shop;

  if shop is null then
    raise exception 'You already have a shop';
  end if;

  insert into public.seller_contacts (seller_id, flat, whatsapp) values (shop, btrim(p_flat), p_whatsapp)
  on conflict (seller_id) do update set flat = excluded.flat, whatsapp = excluded.whatsapp;
  return shop;
end $$;

create function public.shop_applications()
returns table (id uuid, shop_name text, tower text, about text, status text, flat text, whatsapp text,
  verify_code text, owner_name text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.shop_name, s.tower, s.about, s.status, c.flat, c.whatsapp, c.verify_code, p.display_name
  from public.sellers s
  join public.seller_contacts c on c.seller_id = s.id
  join public.profiles p on p.id = s.owner_id
  where s.status = 'pending' and public.is_admin()
  order by s.created_at
$$;

create function public.decide_shop(p_seller uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can do this';
  end if;
  update public.sellers set status = case when p_approve then 'approved' else 'rejected' end
  where id = p_seller and status = 'pending';
  if not found then
    raise exception 'This application is no longer waiting';
  end if;
end $$;

create function public.place_order(p_listing uuid, p_quantity integer, p_handover text, p_deliver_to text,
  p_phone text, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  who text;
  item public.listings;
  placed uuid;
begin
  select display_name into who from public.profiles where id = me;
  if who is null then
    raise exception 'Sign up first';
  end if;
  -- Locked, so two people cannot both take the last one.
  select * into item from public.listings where id = p_listing for update;
  if not found or not public.shop_is_public(item.seller_id) then
    raise exception 'This listing is gone';
  end if;
  if public.owns_shop(item.seller_id) then
    raise exception 'You cannot order from your own shop';
  end if;
  if item.type = 'service' or item.price_kind <> 'fixed' then
    raise exception 'Message the seller about this one';
  end if;
  if item.sold_out or item.closes_at <= now() then
    raise exception 'Not taking orders';
  end if;
  if item.quantity_left < p_quantity then
    raise exception 'Only % left', item.quantity_left;
  end if;
  if item.handover <> 'both' and item.handover <> p_handover then
    raise exception 'The seller does not offer that';
  end if;
  if exists (select 1 from public.orders where listing_id = p_listing and buyer_id = me and status = 'requested') then
    raise exception 'You already have a request waiting for this';
  end if;

  insert into public.orders (listing_id, seller_id, buyer_id, title, quantity, unit_price, handover, deliver_to,
    buyer_name, buyer_phone, note)
  values (item.id, item.seller_id, me, item.title, p_quantity, item.price, p_handover,
    case when p_handover = 'delivery' then btrim(p_deliver_to) end, who, p_phone, nullif(btrim(p_note), ''))
  returning id into placed;

  update public.listings
  set quantity_left = quantity_left - p_quantity,
      sold_out = coalesce(quantity_left - p_quantity = 0, sold_out)
  where id = item.id;
  return placed;
end $$;

create function public.update_order(p_order uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  item public.orders;
  selling boolean;
  buying boolean;
  next_status text;
begin
  select * into item from public.orders where id = p_order for update;
  selling := found and public.owns_shop(item.seller_id);
  buying := found and item.buyer_id = (select auth.uid());

  if selling and p_action in ('paid', 'unpaid') and item.status in ('accepted', 'completed') then
    update public.orders set paid = (p_action = 'paid') where id = p_order;
    return;
  end if;

  next_status := case
    when selling and p_action = 'accept' and item.status = 'requested' then 'accepted'
    when selling and p_action = 'decline' and item.status in ('requested', 'accepted') then 'declined'
    when selling and p_action = 'complete' and item.status = 'accepted' then 'completed'
    when buying and p_action = 'cancel' and item.status = 'requested' then 'cancelled'
  end;
  if next_status is null then
    raise exception 'That cannot be done to this order';
  end if;
  update public.orders set status = next_status where id = p_order;

  -- Put the stock back. A listing that sold out because of this order opens again.
  if next_status in ('declined', 'cancelled') then
    update public.listings
    set quantity_left = quantity_left + item.quantity,
        sold_out = case when quantity_left = 0 then false else sold_out end
    where id = item.listing_id;
  end if;
end $$;

-- 30 shops a day: keep in step with limits.dailyNumberReveals in app.config.json.
create function public.reveal_number(p_seller uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not exists (select 1 from public.profiles where id = me) then
    raise exception 'Sign in to contact sellers';
  end if;
  if not public.shop_is_public(p_seller) then
    raise exception 'This shop is not taking messages';
  end if;
  if not public.owns_shop(p_seller)
    and not exists (select 1 from public.contact_events where seller_id = p_seller and viewer_id = me and day = today)
  then
    if (select count(*) from public.contact_events where viewer_id = me and day = today) >= 30 then
      raise exception 'You have reached today''s limit. Try again tomorrow.';
    end if;
    insert into public.contact_events (seller_id, viewer_id, day) values (p_seller, me, today);
  end if;
  return (select whatsapp from public.seller_contacts where seller_id = p_seller);
end $$;

create function public.enquiry_count(p_days integer)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer
  from public.contact_events e join public.sellers s on s.id = e.seller_id
  where s.owner_id = (select auth.uid()) and e.day > (now() at time zone 'Asia/Kolkata')::date - p_days
$$;

-- Functions are open to everyone by default, so take that away and grant each one on purpose.
revoke all on function public.is_admin(), public.shop_is_public(uuid), public.owns_shop(uuid),
  public.owns_approved_shop(uuid), public.owns_photo_folder(text), public.my_shop(),
  public.apply_for_shop(text, text, text, text, text), public.shop_applications(), public.decide_shop(uuid, boolean),
  public.place_order(uuid, integer, text, text, text, text), public.update_order(uuid, text),
  public.reveal_number(uuid), public.enquiry_count(integer)
  from public, anon, authenticated;

-- Used inside policies, which run as the visitor.
grant execute on function public.shop_is_public(uuid), public.owns_shop(uuid) to anon, authenticated;
grant execute on function public.is_admin(), public.owns_approved_shop(uuid), public.owns_photo_folder(text),
  public.my_shop(), public.apply_for_shop(text, text, text, text, text), public.shop_applications(),
  public.decide_shop(uuid, boolean), public.place_order(uuid, integer, text, text, text, text),
  public.update_order(uuid, text), public.reveal_number(uuid), public.enquiry_count(integer)
  to authenticated;

---------------------------------------------------------------------------------------------
-- Photo storage. Anyone can view a photo by its address; only the shop's owner can add or remove.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

create policy "sellers upload to their own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'listing-photos' and public.owns_photo_folder((storage.foldername(name))[1]));
-- Needed for delete to find the files.
create policy "sellers list their own photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'listing-photos' and public.owns_photo_folder((storage.foldername(name))[1]));
create policy "sellers delete their own photo files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'listing-photos' and public.owns_photo_folder((storage.foldername(name))[1]));
