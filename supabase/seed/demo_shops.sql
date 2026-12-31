-- Adds 10 made-up demo shops with 21 listings, so residents can see how the app works before
-- real sellers join. Run it in the Supabase SQL Editor after migration 0005_demo_shops.sql.
-- Running it again changes nothing. Remove every demo shop with remove_demo_shops.sql.
--
-- Every shop here has demo = true and no owner: the app labels it as a demo, and the database
-- refuses orders and number requests for it. The photos are the CC0 pictures that ship with
-- the app (public/photos/, see PHOTO_SOURCES.md), so nothing is uploaded to storage.
-- Food cut-off times are set for today (India time); the app moves a demo's cut-off on by a
-- day once it has passed, so the countdowns keep running.

begin;

insert into public.sellers (id, owner_id, shop_name, tower, about, status, demo) values
  ('0de00000-0000-4000-8000-000000000001', null, 'Sunday Tiffin Kitchen', 'Tower B', 'Home-style lunch and weekend specials.', 'approved', true),
  ('0de00000-0000-4000-8000-000000000002', null, 'Little Oven Bakes', 'Tower D', 'Eggless cakes and festive sweets, made to order.', 'approved', true),
  ('0de00000-0000-4000-8000-000000000003', null, 'Marigold Crafts', 'Tower A', 'Handmade clothes, pickles and home things.', 'approved', true),
  ('0de00000-0000-4000-8000-000000000004', null, 'Number Sense Tuitions', 'Tower C', 'Small-batch maths classes after school.', 'approved', true),
  ('0de00000-0000-4000-8000-000000000005', null, 'Thread and Needle Studio', 'Tower E', 'Stitching, alterations and mehendi bookings.', 'approved', true),
  ('0de00000-0000-4000-8000-000000000006', null, 'Fix-It Flat Repairs', 'Tower F', 'Small repairs, usually the same day.', 'approved', true),
  ('0de00000-0000-4000-8000-000000000007', null, 'Moving Out Sale', 'Tower A', 'Things in good shape looking for a new flat.', 'approved', true),
  ('0de00000-0000-4000-8000-000000000008', null, 'Morning Nashta Corner', 'Tower G', 'Fresh breakfast and evening snacks.', 'approved', true),
  ('0de00000-0000-4000-8000-000000000009', null, 'Green Balcony Plants', 'Tower C', 'Easy indoor and balcony plants, grown at home.', 'approved', true),
  ('0de00000-0000-4000-8000-000000000010', null, 'Little Picasso Art Club', 'Tower E', 'Drawing and painting classes for children.', 'approved', true)
on conflict (id) do nothing;

-- "today at" a time of day in India.
create or replace function pg_temp.today_at(p_time text) returns timestamptz language sql stable as $$
  select (date_trunc('day', now() at time zone 'Asia/Kolkata') + p_time::interval) at time zone 'Asia/Kolkata'
$$;

-- created_at is staggered so the feed mixes the kinds of listing.
insert into public.listings (id, seller_id, type, title, description, price_kind, price, unit, diet, handover,
  condition, closes_at, quantity_left, sold_out, announced, created_at) values
  ('0de00001-0000-4000-8000-000000000001', '0de00000-0000-4000-8000-000000000001', 'food', 'Veg thali lunch',
    'Three rotis, dal, rice, two sabzis, salad and a sweet. The sabzis change every day.',
    'fixed', 120, 'per plate', 'veg', 'both', null, pg_temp.today_at('13:00'), 6, false, true, now() - interval '1 minute'),
  ('0de00001-0000-4000-8000-000000000002', '0de00000-0000-4000-8000-000000000001', 'food', 'Chicken dum biryani',
    'Slow-cooked in a sealed pot, with raita and salan on the side. Enough for one hungry person.',
    'fixed', 260, 'per box', 'nonveg', 'both', null, pg_temp.today_at('20:00'), 9, false, true, now() - interval '9 minutes'),
  ('0de00001-0000-4000-8000-000000000003', '0de00000-0000-4000-8000-000000000001', 'food', 'Puran poli, pack of 4',
    'Soft and thin, brushed with ghee. Back next Sunday.',
    'fixed', 140, 'per pack', 'veg', 'pickup', null, null, null, true, true, now() - interval '21 minutes'),
  ('0de00001-0000-4000-8000-000000000004', '0de00000-0000-4000-8000-000000000002', 'food', 'Ukadiche modak, box of 11',
    'Steamed rice-flour shells filled with fresh coconut and jaggery, made the same morning.',
    'fixed', 330, 'per box', 'veg', 'pickup', null, pg_temp.today_at('18:00'), 4, false, true, now() - interval '6 minutes'),
  ('0de00001-0000-4000-8000-000000000005', '0de00000-0000-4000-8000-000000000002', 'food', 'Eggless chocolate truffle cake',
    'Half a kilo and up. Tell us the message for the top, and order a day ahead.',
    'from', 550, 'per half kilo', 'veg', 'pickup', null, null, null, false, true, now() - interval '16 minutes'),
  ('0de00001-0000-4000-8000-000000000006', '0de00000-0000-4000-8000-000000000003', 'food', 'Mango pickle, 500 g jar',
    'Sun-cured raw mango with mustard and fenugreek. No preservatives added.',
    'fixed', 220, 'per jar', 'veg', 'both', null, null, null, false, true, now() - interval '10 minutes'),
  ('0de00001-0000-4000-8000-000000000007', '0de00000-0000-4000-8000-000000000003', 'product', 'Block-printed cotton kurta',
    'Sizes M to XXL in soft cotton. Printed by hand, so each piece differs a little.',
    'fixed', 750, null, null, 'both', null, null, null, false, true, now() - interval '3 minutes'),
  ('0de00001-0000-4000-8000-000000000008', '0de00000-0000-4000-8000-000000000003', 'product', 'Soy wax candles, set of 3',
    'Poured by hand: lemongrass, sandalwood and one unscented.',
    'fixed', 399, 'per set', null, 'both', null, null, null, false, true, now() - interval '14 minutes'),
  ('0de00001-0000-4000-8000-000000000009', '0de00000-0000-4000-8000-000000000004', 'service', 'Maths tuition, classes 6 to 10',
    'Batches of six, three evenings a week. The first class is free.',
    'from', 1500, 'per month', null, null, null, null, null, false, true, now() - interval '4 minutes'),
  ('0de00001-0000-4000-8000-000000000010', '0de00000-0000-4000-8000-000000000005', 'service', 'Mehendi for functions',
    'Bridal and party designs at your flat. Share the date and the number of guests.',
    'ask', null, null, null, null, null, null, null, false, true, now() - interval '8 minutes'),
  ('0de00001-0000-4000-8000-000000000011', '0de00000-0000-4000-8000-000000000005', 'service', 'Blouse stitching and alterations',
    'Falls, picot, resizing and new blouses. Usually ready in five days.',
    'from', 450, null, null, null, null, null, null, false, true, now() - interval '15 minutes'),
  ('0de00001-0000-4000-8000-000000000012', '0de00000-0000-4000-8000-000000000006', 'service', 'Tap, switch and fitting repairs',
    'Leaking taps, loose switches, curtain rods and shelf fitting.',
    'ask', null, null, null, null, null, null, null, false, true, now() - interval '18 minutes'),
  ('0de00001-0000-4000-8000-000000000013', '0de00000-0000-4000-8000-000000000007', 'secondhand', 'City bicycle with basket',
    'Step-through frame with a front basket. New tubes fitted last month.',
    'fixed', 2200, null, null, 'pickup', 'Used for 1 year', null, 1, false, true, now() - interval '5 minutes'),
  ('0de00001-0000-4000-8000-000000000014', '0de00000-0000-4000-8000-000000000007', 'secondhand', 'Study table with shelf',
    'Engineered wood, 3 ft wide. A small scratch on the left side.',
    'fixed', 1800, null, null, 'pickup', 'Used for 2 years', null, 1, false, true, now() - interval '12 minutes'),
  ('0de00001-0000-4000-8000-000000000015', '0de00000-0000-4000-8000-000000000007', 'secondhand', 'Class 9 guide books, set of 6',
    'Lightly marked in pencil. All pages there.',
    'fixed', 600, 'for the set', null, 'pickup', 'Good', null, 1, false, true, now() - interval '19 minutes'),
  ('0de00001-0000-4000-8000-000000000016', '0de00000-0000-4000-8000-000000000008', 'food', 'Idli sambar, 4 idlis',
    'Soft steamed idlis with hot sambar and coconut chutney.',
    'fixed', 70, 'per plate', 'veg', 'both', null, pg_temp.today_at('10:30'), 20, false, true, now() - interval '2 minutes'),
  ('0de00001-0000-4000-8000-000000000017', '0de00000-0000-4000-8000-000000000008', 'food', 'Punjabi samosa, 2 pieces',
    'Crisp pastry with spiced potato and peas, and sweet tamarind chutney.',
    'fixed', 40, 'per plate', 'veg', 'both', null, pg_temp.today_at('18:30'), 30, false, true, now() - interval '13 minutes'),
  ('0de00001-0000-4000-8000-000000000018', '0de00000-0000-4000-8000-000000000009', 'product', 'Money plant in a glass jar',
    'A rooted cutting in water. Hard to kill, even on a shady shelf.',
    'fixed', 199, null, null, 'both', null, null, null, false, true, now() - interval '7 minutes'),
  ('0de00001-0000-4000-8000-000000000019', '0de00000-0000-4000-8000-000000000009', 'product', 'Succulent in a clay pot',
    'Slow-growing and happy with a little water once a week.',
    'fixed', 249, null, null, 'pickup', null, null, null, false, true, now() - interval '17 minutes'),
  ('0de00001-0000-4000-8000-000000000020', '0de00000-0000-4000-8000-000000000009', 'product', 'Flowering balcony plants',
    'Seasonal flowers in 6-inch pots. Ask what is in bloom this week.',
    'from', 150, 'per pot', null, 'pickup', null, null, null, false, true, now() - interval '20 minutes'),
  ('0de00001-0000-4000-8000-000000000021', '0de00000-0000-4000-8000-000000000010', 'service', 'Weekend art class, ages 5 to 12',
    'Drawing, colouring and painting on Saturday mornings. All materials included.',
    'from', 1200, 'per month', null, null, null, null, null, false, true, now() - interval '11 minutes')
on conflict (id) do nothing;

insert into public.listing_images (listing_id, position, path) values
  ('0de00001-0000-4000-8000-000000000001', 0, '/photos/thali.webp'),
  ('0de00001-0000-4000-8000-000000000001', 1, '/photos/thali-2.webp'),
  ('0de00001-0000-4000-8000-000000000001', 2, '/photos/thali-3.webp'),
  ('0de00001-0000-4000-8000-000000000002', 0, '/photos/biryani.webp'),
  ('0de00001-0000-4000-8000-000000000002', 1, '/photos/biryani-2.webp'),
  ('0de00001-0000-4000-8000-000000000002', 2, '/photos/biryani-3.webp'),
  ('0de00001-0000-4000-8000-000000000003', 0, '/photos/flatbread.webp'),
  ('0de00001-0000-4000-8000-000000000004', 0, '/photos/modak.webp'),
  ('0de00001-0000-4000-8000-000000000004', 1, '/photos/modak-2.webp'),
  ('0de00001-0000-4000-8000-000000000005', 0, '/photos/cake.webp'),
  ('0de00001-0000-4000-8000-000000000005', 1, '/photos/cake-2.webp'),
  ('0de00001-0000-4000-8000-000000000005', 2, '/photos/cake-3.webp'),
  ('0de00001-0000-4000-8000-000000000006', 0, '/photos/jar.webp'),
  ('0de00001-0000-4000-8000-000000000007', 0, '/photos/kurta.webp'),
  ('0de00001-0000-4000-8000-000000000007', 1, '/photos/kurta-2.webp'),
  ('0de00001-0000-4000-8000-000000000008', 0, '/photos/candles.webp'),
  ('0de00001-0000-4000-8000-000000000009', 0, '/photos/tuition.webp'),
  ('0de00001-0000-4000-8000-000000000010', 0, '/photos/mandala.webp'),
  ('0de00001-0000-4000-8000-000000000011', 0, '/photos/stitching.webp'),
  ('0de00001-0000-4000-8000-000000000012', 0, '/photos/repair.webp'),
  ('0de00001-0000-4000-8000-000000000013', 0, '/photos/bicycle.webp'),
  ('0de00001-0000-4000-8000-000000000013', 1, '/photos/bicycle-2.webp'),
  ('0de00001-0000-4000-8000-000000000014', 0, '/photos/desk.webp'),
  ('0de00001-0000-4000-8000-000000000015', 0, '/photos/books.webp'),
  ('0de00001-0000-4000-8000-000000000016', 0, '/photos/idli.webp'),
  ('0de00001-0000-4000-8000-000000000017', 0, '/photos/samosa.webp'),
  ('0de00001-0000-4000-8000-000000000018', 0, '/photos/money-plant.webp'),
  ('0de00001-0000-4000-8000-000000000019', 0, '/photos/succulent.webp'),
  ('0de00001-0000-4000-8000-000000000020', 0, '/photos/flower-pots.webp'),
  ('0de00001-0000-4000-8000-000000000021', 0, '/photos/crayons.webp')
on conflict (listing_id, position) do nothing;

commit;
