# Go-live guide: Supabase, Google sign-in, Cloudflare and Hostinger

Follow the steps in order. [SETUP.md](SETUP.md) is the short version of steps 1 to 3.
Screens and prices change. If a button has moved, the linked help page has the current path.

The examples use `padosibazaar.com` from [app.config.json](app.config.json). If you choose another name or domain,
change it there first, then commit and push.

> **Test with a few neighbours only for now.** Reporting, blocking and account deletion are not built yet, and the
> terms and privacy pages are still marked "Draft" (PLAN.md, Task 6).

## What you will use

| Part | Service | Cost |
| --- | --- | --- |
| Database, sign-in, photo storage | Supabase, Free plan | ₹0 |
| Google sign-in | Google Cloud | ₹0 |
| Website and link previews | Cloudflare Pages | ₹0 |
| Domain name | Hostinger | Yearly. Check the renewal price at checkout |
| Play Store (later) | Google Play Console | US$25 once |

From Hostinger you need **only the domain**, not a hosting plan. The link previews in `functions/` are written for
Cloudflare Pages.

## Before you start

- Use a Google account you will keep for years, for example the support address.
- Have a password manager ready for the database password, the Google client secret and recovery codes.
- Turn on two-factor sign-in for GitHub, Google, Supabase, Cloudflare and Hostinger.
- Settle the name and domain. A later domain change signs everyone out, and once the Android app exists it needs a
  new app upload.

You will collect these values:

| Value | From | Goes into |
| --- | --- | --- |
| Project URL, `https://<ref>.supabase.co` | Step 1 | `.env.local`, Cloudflare |
| Publishable key, `sb_publishable_…` | Step 1 | `.env.local`, Cloudflare |
| Google client ID | Step 2 | Supabase |
| Google client secret | Step 2 | Supabase **only** |
| Pages address, `https://<project>.pages.dev` | Step 4 | Supabase, Google |

`<ref>` and `<project>` stand for your own values.

---

## Step 1: Supabase (database)

1. Open https://supabase.com, choose **Start your project** and sign up with GitHub.
2. Create an organisation (for example `Weblithic`) on the **Free** plan.
3. **New project:**
   - Name: `padosi-bazaar`
   - Database password: generate one and save it in your password manager.
   - Region: **South Asia (Mumbai)**
4. In the security options, keep the **Data API** enabled. Leave **Automatically expose new tables** unchecked,
   because the scripts grant access themselves
   ([why this setting exists](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)).
5. Wait until the project is ready.
6. Open **SQL Editor → New query**. Paste all of
   [supabase/migrations/0001_profiles.sql](supabase/migrations/0001_profiles.sql) and click **Run**.
7. Open another new query and do the same with
   [supabase/migrations/0002_market.sql](supabase/migrations/0002_market.sql).
   - Run each script once. If one shows an error, stop and keep the message. The scripts pass tests on a local
     database but have never run on a real Supabase project.
8. Check the result:
   - **Table Editor** lists `profiles`, `sellers`, `seller_contacts`, `listings`, `listing_images`, `orders` and
     `contact_events`.
   - **Storage** has a bucket called `listing-photos`.
9. Open **Authentication → Sign In / Providers → Email** and turn it **off**. The app uses only Google. With email
   left on, people could create accounts by calling your project directly. Keep anonymous sign-ins off.
10. Click **Connect** at the top and copy the **Project URL** and the **Publishable key**.
    Never copy the *secret* or *service_role* key into the app, Cloudflare or GitHub.

The [Free plan](https://supabase.com/pricing) gives 500 MB of database, 1 GB of files and 5 GB of data transfer,
and pauses a project after a week without activity.

## Step 2: Google sign-in

1. Open https://console.cloud.google.com, then the project picker, **New project**, and name it `Padosi Bazaar`.
2. Open **Google Auth Platform → Get started**. Enter the app name and support email, choose **External** as the
   audience, add your contact email and finish.
3. **Data access → Add or remove scopes:** select `openid`, `userinfo.email` and `userinfo.profile`. Save.
   Add nothing else, because other scopes can trigger a long Google review.
4. In Supabase, open **Authentication → Sign In / Providers → Google** and copy the **Callback URL**
   (`https://<ref>.supabase.co/auth/v1/callback`).
5. Back in Google, **Clients → Create client → Web application**:
   - Authorised JavaScript origins: `http://localhost:5173`
   - Authorised redirect URIs: the callback URL from Supabase
6. Copy the **client ID** and **client secret** immediately. Google
   [shows the secret only once](https://support.google.com/cloud/answer/15549257).
7. In Supabase, on the Google provider page, enable it, paste both values and save.
8. In Supabase, **Authentication → URL Configuration**:
   - Site URL: `http://localhost:5173`
   - Redirect URLs: add `http://localhost:5173/**`

## Step 3: Test on your computer

1. In the project folder, run `copy .env.example .env.local` and fill in:

   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   Git ignores `.env.local`. Do not commit it.
2. Run `npm install`, then `npm run dev`, and open http://localhost:5173.
3. Sign in and accept the terms. The "Preview mode" notice should be gone and your name should show on **Me**.
4. Make yourself the admin. In Supabase **SQL Editor**, with your own Google address:

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com')
   returning display_name, role;
   ```

   The result should show your name with `admin`. An empty result means the email did not match.
5. Reload the app. **Approve sellers** appears on **Me**.

## Step 4: Put it online with Cloudflare Pages

Cloudflare builds from GitHub, so only pushed code goes live.

1. Create an account at https://dash.cloudflare.com/sign-up and verify your email.
2. Open **Workers & Pages → Create application**. Use the small link **at the bottom** to continue to **Pages**,
   then **Import an existing Git repository**
   ([guide](https://developers.cloudflare.com/pages/get-started/git-integration/)).
   The main buttons create a "Worker", which is the wrong type for this project. Cloudflare now suggests Workers for
   new projects, but this app is written for Pages.
3. Connect GitHub and give access to **Society-Marketplace** only. Select it, then **Begin setup**.
4. Enter:

   | Field | Value |
   | --- | --- |
   | Project name | `padosi-bazaar` |
   | Production branch | `master` |
   | Framework preset | None |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | leave empty |

5. Under environment variables, add:

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | your Project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | your Publishable key |
   | `NODE_VERSION` | `22.23.4` |

   The project needs Node 22.22 or later. `22.23.4` is
   [Cloudflare's current default](https://developers.cloudflare.com/pages/configuration/build-image), and setting it
   keeps builds on that version.
6. Click **Save and Deploy** and note the `https://<project>.pages.dev` address.

Good to know:

- The two `VITE_` values are built into the site. If you add or change them later (**Settings → Variables and
  Secrets**), redeploy from the **Deployments** tab.
- If they are missing, the live site shows the preview with made-up sample listings.
- From now on, every push to `master` deploys automatically.
- This build has not been run on Cloudflare yet. If it fails, keep the build log.

## Step 5: Tell Supabase and Google the online address

1. Supabase **URL Configuration:** set Site URL to `https://<project>.pages.dev` and add
   `https://<project>.pages.dev/**` to Redirect URLs.
2. Google **Clients →** your client: add `https://<project>.pages.dev` to the JavaScript origins.
3. Wait a few minutes, then open the address on your phone and sign in.

## Step 6: Buy the domain at Hostinger

`padosibazaar.com` had no registration record when this guide was written. Check again when you search.

1. Search on https://www.hostinger.com/in/domain-name-search and add the `.com` to your cart.
2. Check the term and the **renewal** price. Very cheap first-year offers
   [need a 3-year term](https://www.hostinger.com/in/cheap-domain). Hostinger's India page listed
   [`.com` renewal at ₹1,499 a year](https://www.hostinger.com/in/transfer/godaddy).
3. Skip the hosting, email and website builder add-ons.
4. Register it under Weblithic's details, with an email address you will keep.
5. Click the verification link Hostinger emails you. An unverified `.com` is
   [suspended after 15 days](https://www.hostinger.com/support/1583443-how-to-verify-domain-registrant-s-contact-details-at-hostinger/).
6. Turn on auto-renew, and domain privacy if it is free.

## Step 7: Connect the domain to the site

**A. Add the domain to Cloudflare** ([guide](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/))

1. Cloudflare **Domains → Onboard a domain**, enter `padosibazaar.com`, choose the **Free** plan.
2. In the list of DNS records, delete any `A` or `AAAA` record for `@` and any `www` record that point to
   Hostinger's parking page.
3. Copy the **two nameservers** Cloudflare gives you.

**B. Change the nameservers at Hostinger** ([guide](https://www.hostinger.com/support/1696789-how-to-change-nameservers-at-hostinger/))

1. Check that DNSSEC is off for the domain.
2. Open the domain, then **DNS / Nameservers → Change Nameservers**, enter Cloudflare's two names and save.
3. Wait for Cloudflare to email that the domain is **Active**. It can take up to 24 hours. To check:
   `nslookup -type=ns padosibazaar.com 1.1.1.1`

**C. Attach it to the site** ([guide](https://developers.cloudflare.com/pages/configuration/custom-domains/))

1. **Workers & Pages →** your project **→ Custom domains → Set up a custom domain**.
2. Enter `padosibazaar.com`, continue and confirm. Cloudflare creates the DNS record itself. A record added by hand,
   without this step, gives error 522.

**D. Send `www` to the main address** ([guide](https://developers.cloudflare.com/pages/how-to/www-redirect/))

1. In **Bulk Redirects**, create a list with source `www.padosibazaar.com`, target `https://padosibazaar.com`,
   status `301`, and tick *Preserve query string*, *Subpath matching*, *Preserve path suffix* and
   *Include subdomains*.
2. Create a redirect rule that uses the list.
3. In **DNS**, add an `A` record: name `www`, address `192.0.2.1`, **Proxied**. The address is a placeholder.

**E.** Check that Cloudflare **Web Analytics** is off for the domain. The project's rule is no third-party tracking.

## Step 8: Move sign-in to your domain

1. Supabase **URL Configuration:** Site URL `https://padosibazaar.com`, and add `https://padosibazaar.com/**`.
2. Google **Clients:** add `https://padosibazaar.com` to the JavaScript origins. The redirect URI stays as it is.
3. Google **Branding:**
   - Home page: `https://padosibazaar.com`
   - Privacy policy: `https://padosibazaar.com/privacy`
   - Terms: `https://padosibazaar.com/terms`
   - Authorised domain: `padosibazaar.com`
4. Google **Audience → Publish app**. Name, email and profile
   [do not need the long review](https://support.google.com/cloud/answer/15549945).
5. Optional: **Verify branding**, so Google shows your app name instead of `<ref>.supabase.co`. You verify the domain
   in [Search Console](https://search.google.com/search-console) with a DNS record added in Cloudflare
   ([guide](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)).
   I have not confirmed it passes with a Supabase callback address. Sign-in works without it.

Share only the `padosibazaar.com` address. A sign-in on the `pages.dev` address does not carry over.

## Step 9: Test the whole journey

Use two Google accounts and real phones.

- [ ] Signed out, browsing works, with no sample listings and no preview notice.
- [ ] Account B applies to sell. Account A (admin) approves it under **Me → Approve sellers**.
- [ ] B posts a dish with photos, and the photos appear.
- [ ] A orders it, and B accepts it on the seller dashboard. B is not notified yet, so open the dashboard.
- [ ] Sharing a listing on WhatsApp shows its title and photo.
- [ ] Opening that link inside WhatsApp allows sign-in. Google blocks sign-in in some in-app browsers.
- [ ] The app can be added to the home screen.
- [ ] On a computer, press F12 and open **Console**: no "Content Security Policy" errors. The local tests cannot
      catch these.

## Step 10: Keep it running

**Paused project.** If Supabase pauses it, open the dashboard and restore it.

**Backups.** The Free plan [has no automatic backups](https://supabase.com/docs/guides/platform/backups).
Do this weekly:

1. Once: install PostgreSQL from https://www.postgresql.org/download/windows/ (only **Command Line Tools** are
   needed), the same major version as your project or newer.
2. In Supabase, **Connect → Session pooler**, and note the host and user.
3. Run, with your values and today's date:

   ```bat
   mkdir "%USERPROFILE%\Documents\padosi-backups"
   "C:\Program Files\PostgreSQL\<version>\bin\pg_dump" -h <pooler-host> -p 5432 -U postgres.<ref> -d postgres -n public -n auth -Fc -f "%USERPROFILE%\Documents\padosi-backups\backup-YYYY-MM-DD.dump"
   ```

   It asks for the database password. The file holds phone numbers, so keep it private. Photos are not included.
   I have not run this against a real project or tested a restore. A tested backup script is planned (PLAN.md,
   Task 7). If the command reports a permission error, keep the message.

## Step 11: Google Play account (start early)

The Android app is not built yet (PLAN.md, Task 7), but the account can take weeks.
Details are in [Google's requirements](https://support.google.com/googleplay/android-developer/answer/13628312).

1. Check for, or apply for, Weblithic's **D-U-N-S number**. It is free and can take up to 30 days.
2. Set up an email address on `weblithic.com`. Google says an organisation's contact and developer addresses should
   not be generic or personal ones, so do not rely on a Gmail address.
3. Register at https://play.google.com/console/signup as an **Organisation** and pay the US$25 fee. The name and
   address in the payments profile must match the D-U-N-S record exactly.
4. Play shows your legal name, D-U-N-S number, address, developer email and phone to the public.

---

## If something goes wrong

| What you see | What to do |
| --- | --- |
| `redirect_uri_mismatch` | The redirect URI in Google must match the Supabase callback URL exactly. |
| `provider is not enabled` | Enable Google under Supabase **Sign In / Providers**. |
| After Google you land on `localhost` or the wrong address | Check Site URL and Redirect URLs in Supabase. |
| Live site shows "Preview mode" or sample listings | Add the two `VITE_` values in Cloudflare and redeploy. |
| `relation ... does not exist` | A database script did not run (step 1). |
| Sign-in shows "Try again" | The Supabase project may be paused. Restore it. |
| Domain shows error 522 | Add it under the Pages project's **Custom domains** (step 7C). |
| Domain does not open after the nameserver change | Wait up to 24 hours, then check with `nslookup`. |
| `disallowed_useragent` | Open the link in Chrome. |
