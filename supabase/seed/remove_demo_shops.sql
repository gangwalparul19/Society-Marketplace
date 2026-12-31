-- Removes every demo shop, once real sellers have joined. Run it in the Supabase SQL Editor.
-- Their listings, photo rows, follows, notifications and any refused requests go with them.
-- Real shops are not touched: only rows marked demo = true are deleted.
-- The photos are files that ship with the app, so there is nothing to delete from storage.

delete from public.sellers where demo;

-- Should show 0.
select count(*) as demo_shops_left from public.sellers where demo;
