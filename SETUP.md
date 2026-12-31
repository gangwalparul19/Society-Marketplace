# Turning on real Google sign-in

Until these steps are done the app runs a **preview sign-in** that stays on the device.
Allow about 30 minutes. All accounts below have a free tier.

## 1. Supabase project

1. Create a project at https://supabase.com, region **South Asia (Mumbai)**. Keep the database password safe.
2. Open **SQL Editor** and run each of these once, in order: paste all of
   [supabase/migrations/0001_profiles.sql](supabase/migrations/0001_profiles.sql), run it, then do the same with
   [supabase/migrations/0002_market.sql](supabase/migrations/0002_market.sql). The second also creates the
   `listing-photos` storage bucket.
3. From the project's **Connect** dialog copy the **Project URL** and the **Publishable key** (`sb_publishable_…`).

## 2. Google OAuth client

1. In https://console.cloud.google.com create a project, then open **Google Auth Platform**.
2. **Branding:** app name, support email, and (after deployment) the home page, `/privacy` and `/terms` links.
3. **Audience:** External. While in "Testing", only the test users you add can sign in.
4. **Data access:** `openid`, `userinfo.email`, `userinfo.profile`. Nothing else.
5. **Clients → Create client → Web application.**
   - Authorized JavaScript origins: `http://localhost:5173` and later your live address.
   - Authorized redirect URI: the callback URL shown on Supabase under **Authentication → Providers → Google**
     (`https://<project-ref>.supabase.co/auth/v1/callback`).

## 3. Connect the two

1. Supabase **Authentication → Providers → Google:** enable it and paste the client ID and client secret.
   The secret goes only here, never into this project.
2. Supabase **Authentication → URL Configuration:**
   - Site URL: your live address (use `http://localhost:5173` until deployed).
   - Redirect URLs: `http://localhost:5173/**` and `<live address>/**`.
3. In this folder copy `.env.example` to `.env.local` and fill in the URL and publishable key.
4. Restart `npm run dev`. The "Preview mode" notice on the sign-in page disappears.

## Check it

- Sign in, accept the terms, and see your name on the Me page.
- In Supabase **Table Editor → profiles** there is one row for you.
- Sign out and in again: no consent form the second time.

## 4. Make yourself the admin

After signing in once, run this in the **SQL Editor** with your own Google address:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

Reload the app. **Approve sellers** appears on the Me page. Then try the whole journey with two Google accounts:
apply to sell with one, approve it, post a dish with photos, order it from the other account, and accept the order
on the seller's dashboard.

## 5. Notifications

Two kinds, both driven by the same list in the database:

- **In the app:** the bell and pop-up messages update while it is open (Server-Sent Events).
- **On the phone:** they arrive with the app closed, like any other app's (Web Push).

Do the steps in this order. All of it is free.

### 5.1 Database

In the Supabase **SQL Editor**, run [0003_notifications.sql](supabase/migrations/0003_notifications.sql), then
[0004_push.sql](supabase/migrations/0004_push.sql), each once.

### 5.2 Keys

In this folder run `npm run vapid`. It writes the secret values to `.env.push.local` and adds
`VITE_VAPID_PUBLIC_KEY` to `.env.local`. Git ignores both. Run it only once: new keys cut off everyone who has
already turned notifications on. (If `.env.push.local` is already there, the keys exist.)

In Supabase **Edge Functions → Secrets**, add the four values from `.env.push.local`:
`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` and `PUSH_SECRET`.

### 5.3 The two functions

In **Edge Functions → Deploy a new function → Via Editor**:

| Name | Files to paste | "Verify JWT" setting |
| --- | --- | --- |
| `notifications` | [index.ts](supabase/functions/notifications/index.ts) | leave **on** |
| `push` | [index.ts](supabase/functions/push/index.ts) and a second file named `handler.ts` with [handler.ts](supabase/functions/push/handler.ts) | turn **off** (it checks `PUSH_SECRET` instead) |

With the Supabase CLI instead:
`supabase functions deploy notifications` and `supabase functions deploy push --no-verify-jwt`.

### 5.4 The webhook that sends each push

In **Database → Webhooks** (enable webhooks if asked), create one:

- Name `send-push`, table `public.notifications`, event **Insert** only.
- Type **Supabase Edge Functions**, function `push`, method `POST`, timeout `5000`.
- Add an HTTP header: name `x-push-secret`, value the `PUSH_SECRET` from `.env.push.local`.

### 5.5 The website

Build and deploy as usual (`npm run build`, then your normal deploy). If Cloudflare does the building, add
`VITE_VAPID_PUBLIC_KEY` beside the two Supabase values in its build settings.

### Check it on two phones

1. Sign in on both and tap **Turn on** when asked (or bell → **Phone notifications**).
2. On one, follow your test shop. Close the app completely.
3. On the other, post a listing from that shop. The first phone should show a notification within seconds.
4. Order it from the first phone. The seller's phone is told, and accepting tells the buyer.

If nothing arrives: **Edge Functions → push → Logs** shows each send. A `401` there means the webhook header and
`PUSH_SECRET` differ. No entry at all means the webhook is missing.

- **iPhone:** notifications work only after **Share → Add to Home Screen**, opening the app from that icon and
  turning them on there (iOS 16.4 or later).
- **Android:** Chrome and the installed app both work. Some phones delay notifications for apps under battery
  saving.

## Good to know

- Google's consent screen shows `<project-ref>.supabase.co` until Supabase has a custom domain (a paid add-on)
  or the Google brand is verified.
- A free Supabase project pauses after a week without activity. Sign-in then shows "Try again"; browsing still works.
- On Cloudflare Pages add the two `VITE_…` values as build environment variables. Build command
  `npm run build`, output folder `dist`. The `functions/` folder, which makes link previews, is picked up automatically.
- `public/_headers` lets the app talk only to itself and `*.supabase.co`. If Supabase gets a custom domain,
  add it to `connect-src` there.
