# Implementation Plan: Padosi Bazaar (society marketplace)

## Instructions for the execution agent

1. Project folder: `C:\E Drive\Client Work\Society-Marketplace`. The user named this path explicitly. Create it if missing. If it already has files, do not overwrite them without asking.
2. First, save this whole plan as `C:\E Drive\Client Work\Society-Marketplace\PLAN.md`. The user asked to "move the plan" to this folder. This means this plan. The existing `c:\E Drive\Client Work\Reels-Agent\PLAN.md` is an unrelated Reels channel plan: do not move, edit or delete it.
3. If your file tools cannot write outside the current workspace, say so and ask the user to open the new folder as the workspace.
4. Then start Task 1. When Task 1 is verified, show the demo and get the user's feedback before Task 2, which needs accounts only the user can create.
5. Read the relevant saved memories before acting, if you have a memory tool: `no-commit-or-deploy-unprompted`, `gangwalparul19-repos-private-noreply-identity`, `polished-interactive-web-ui`, `original-content-no-third-party-material`, `no-repetitive-polling-report-instead`.
6. Ask before committing, pushing or deploying. `git init` is fine. Any GitHub repo must be private and use the user's noreply commit email.
7. Keep PLAN.md task checkboxes up to date as tasks are finished.

Environment: Windows, cmd shell. Node, Git and uv were installed and Docker was not (verify, don't assume).

## Problem

Residents of Megapolis Splendour (Hinjewadi Phase 3, Pune) sell through WhatsApp and community groups, where posts get buried. Build one ad-free place to post, find and follow neighbours' offers, as a PWA and an Android app.

## Decisions agreed with the user

- App name (not final): **Padosi Bazaar**. Domain (not final): **padosibazaar.com**. Both must be editable in one config file.
- Android package ID: **com.weblithic.societymarket** (permanent after first upload).
- Designed and developed by **Weblithic** (https://weblithic.com/), a GST registered firm. Show "Designed and developed by Weblithic" with a link on the sign-in and Me screens, terms and privacy pages, and the Play Store description. Name Weblithic as the operator in the terms and privacy policy.
- Listing types: home food and bakery, products, services, second-hand items.
- Anyone can browse without signing in. Google sign-in is needed to see seller numbers. Only approved residents can sell.
- Buyers contact and pay sellers directly. No in-app payment.
- Pre-orders (reservations without payment) are included (Task 10).
- Buyers follow sellers to get alerts.
- No ads and no third-party tracking. The society's ADDA and MyGate apps show ads, which the user dislikes.
- Zero monthly service cost to start. Seller fees may come later.
- Publish on Google Play with a Weblithic organisation account.
- English only. Plan for about 200 sellers and 2,000 buyers.
- Theme: orange on a neutral off-white, with a dark mode. The user rejected the first green design as too plain, then the soft light-orange one with drawn illustrations as unprofessional and lacking animation. The current design uses photos, stories, live countdowns and page transitions.
- Support: support.weblithic@gmail.com and +91 93025 90767.
- Grievance officer (India IT Rules): Hemant Gangwal, founder of Weblithic, reached at the support email. Set in `app.config.json`.
- Food listings carry a veg, egg or non-veg mark, with a veg-only filter. Food, products and second-hand items say pickup, delivery or both.
- Up to five photos per listing; the first is the cover.
- Sellers get a dashboard with orders, sales and their listings. An order is a request inside the app for a fixed-price food, product or second-hand item. Services and "from" or "ask" prices are arranged on WhatsApp.
- UI/UX must be clearly better than Hoodzy (https://hoodzy.in/): polished, compact, fast, responsive.

## Research findings

- Hoodzy is the closest existing product (pre-orders, follow, reviews, neighbour verification, no commission). Our differences: browse without joining, one tap to WhatsApp without waiting for the seller to accept, admin approval from a phone instead of an in-person QR scan, second-hand items and a Wanted board. Use our own design, text and code. Copy nothing from Hoodzy.
- Supabase free plan (https://supabase.com/pricing): 500 MB database, 1 GB file storage, 5 GB egress, pauses after 1 week of inactivity, no automatic backups.
- Google Play user content policy (https://support.google.com/googleplay/android-developer/answer/9876937): terms acceptance before posting, in-app reporting and blocking, moderation.
- Account deletion (https://support.google.com/googleplay/android-developer/answer/13327111): in-app path and a web link.
- Payments policy (https://support.google.com/googleplay/android-developer/answer/10281818): physical goods and services do not use Play billing. Our reading: selling a "featured" spot inside the Android app would need Play billing.
- Organisation developer account (https://support.google.com/googleplay/android-developer/answer/13628312): needs a D-U-N-S number (free, can take up to 30 days), name and address that exactly match the D&B record, organisation website, emails and phones. Legal name, address, D-U-N-S, developer email and phone are shown publicly. The 12-tester, 14-day rule applies to personal accounts only.
- padosibazaar.com had no .com registry record when checked during planning.

## Design

```mermaid
flowchart LR
  C[app.config.json] -.build.-> W
  C -.build.-> A[Android app: Trusted Web Activity]
  A --> W[React PWA on Cloudflare Pages]
  P[Browser and installed PWA] --> W
  W --> S[(Supabase: Postgres, Auth, Storage)]
  W --> F[Pages Function: link previews]
  F --> S
  S --> N[Edge Function: sends Web Push]
  N --> A
  N --> P
  W --> WA[WhatsApp chat with seller]
```

**Stack:** React, TypeScript, Vite, vite-plugin-pwa, Tailwind CSS, Supabase (Postgres with row-level security, Google Auth, Storage, Edge Functions), Cloudflare Pages and Pages Functions, Bubblewrap for the Android app, Vitest, React Testing Library, Playwright. Use current stable versions and check official docs.

**Config (`app.config.json`):** app name, short name, tagline, domain, society name, developer name and URL, package ID, support email and WhatsApp number (ask the user; use clear placeholders until then), theme colours, limits (daily number reveals: 30; alerts per seller per day: 2). The web manifest, HTML meta, UI, legal pages, link previews, notifications and Android build all read from it. No secrets in this file. Do not store the brand name in the database.

**Affiliation:** show a short note that the app is for residents of Megapolis Splendour and is not run by the builder or society association. Do not put "Megapolis" in the app name or use builder or society logos.

**Screens:** bottom tabs Today, Search, Post, Following, Me. Compact photo cards, loading skeletons, empty states. Posting should take under a minute. "Today" shows what is available now and closing soon.

**Data (grow it task by task):** profiles (with role), sellers, seller contacts (separate table, not directly readable), listings (type, price kind fixed/from/ask, status, expiry), listing images, contact events, reports, blocks, follows, push subscriptions, notification outbox, reservations, reviews, wanted posts.

**Security and privacy:**
- Row-level security on every table, with tests. Admin actions enforced in the database, not only in the UI.
- Seller numbers are returned one at a time by a database function, only to signed-in users, with the daily limit. Each release is logged as an enquiry.
- Flat numbers are never public.
- Photos are resized and re-encoded on the device (removes location metadata), with thumbnails and long cache headers.
- 18+ only, consent notice, data minimisation, account deletion.
- Secrets in environment variables, never in code or logs.

**Seller fees (not built now):** later, collect outside the app with no payment link inside it, and add a labelled "Featured" flag. Re-check the payments policy at that time.

## Current phase: sharing and sign-in

The user accepted the Task 1 design. This phase covers Task 2 and pulls the share links forward from Task 5, because they need no accounts.

1. **Share links** (no accounts needed): shop page at `/shop/:id`; share sheet with WhatsApp, copy link and the phone's share menu; link previews for `/`, `/listing/:id` and `/shop/:id` from Cloudflare Pages Functions.
2. **Sign-in:** Google through Supabase; 18+ and terms consent; return to the page you came from; signed-in states; draft terms and privacy pages; `profiles` table with row-level security. Without Supabase keys the app runs a clearly labelled preview sign-in that stays on the device.
3. **Go live (needs the user):** create the Supabase and Google Cloud accounts, follow [SETUP.md](SETUP.md), then check real sign-in on a phone. Deploy to Cloudflare Pages only when the user says so.

Database rules are tested with PGlite (Postgres running inside Node), so Docker is not needed.

**Status:** 1 and 2 are built and tested, with sign-in checked against a simulated Supabase server and link previews under Cloudflare's local runtime. 3 is waiting for the accounts, so Task 2 stays unchecked. After it, check on a real phone that a link opened from WhatsApp can sign in, because Google refuses sign-in inside some in-app browsers.

Not in this phase: report, block and account deletion (Task 6). Follows stay on the device until Task 8.

## Seller side, built ahead of the accounts

The user asked for the backend and screens before creating any account. `supabase/migrations/0002_market.sql` and the screens are built and tested on this PC (database rules in PGlite; a test checks the app's Supabase requests against the migrations). Nothing has run against a real Supabase project, so the tasks below stay unchecked.

- **Task 3:** application, pending state, admin approval. Built.
- **Task 4:** all four types, up to five photos shrunk on the phone, edit and delete. Built.
- **Task 5:** number release with the daily limit and link previews of posted listings are built. Typo-tolerant search is not.
- **Task 9:** sold out, restock and enquiry counts are built. Automatic expiry, pause shop, the shareable image card and view counts are not.
- **Task 10:** ordering with cut-off and stock limits, accept or decline, seller totals and the "paid" mark. Built.

Still to check with real accounts: photo upload to Supabase storage, ordering between two accounts, and sign-in from a link opened in WhatsApp. Sellers are not yet told about a new order; they see it when they open the dashboard (alerts are Task 8).

## Demo shops and clarity pass (after go-live)

The live site had no listings, so the user asked for demo shops they can remove once real sellers join.

- `supabase/migrations/0005_demo_shops.sql`: `sellers.demo`, demo shops have no owner, and triggers refuse orders and number requests for them. `supabase/seed/demo_shops.sql` adds 10 shops with 21 listings using bundled CC0 photos; `remove_demo_shops.sql` deletes them. The user runs these by hand (SETUP.md section 6), 0005 before the new code goes live.
- The app marks demo shops everywhere (banner on Today, "Demo" tag, notices, honest trust tile), explains instead of opening the order form, and moves a demo's daily cut-off on so it never looks closed.
- Clarity: a dismissible "How it works" strip, an opening-soon empty state, a labelled WhatsApp button, no "↗" on cards, the "+" story circle for approved sellers only, and a 3-step progress tracker on the seller application.
- Link previews now run in a Cloudflare Worker (`worker/`, `run_worker_first` in `wrangler.jsonc`), because the live site is a Worker and does not run `functions/`. It needs the two Supabase values as Worker variables.

## Tasks

### [x] Task 1: Clickable app with sample listings
**Objective:** An installable PWA that shows the design with sample data.
**Guidance:** Vite + React + TypeScript + Tailwind project, `app.config.json`, manifest and meta generated from it, bottom tabs, listing card and detail screens, loading and empty states, Weblithic credit, affiliation note. Use original placeholder art only; no third-party photos, logos or real people.
**Tests:** Component tests; a test that fails if the app name or domain is typed anywhere in source outside the config; Playwright smoke test at phone size; production build passes and the manifest is installable.
**Demo:** Browse sample listings on a phone-sized screen (locally, or on the same Wi-Fi). Rename the app in one file and see it change. Installing on a real phone needs HTTPS, so ask before deploying to Cloudflare Pages.

### [ ] Task 2: Google sign-in and profile
**Objective:** Real accounts on a real backend.
**Guidance:** Supabase migrations, local database for tests (needs Docker Desktop, which the user installs; otherwise a second free Supabase project), Google OAuth, profile with 18+ confirmation and terms and privacy consent.
**Tests:** A user can read and edit only their own profile; consent is required.
**Demo:** Sign in on a phone and see the profile.

### [ ] Task 3: Seller sign-up and approval
**Objective:** Only verified residents can sell.
**Guidance:** Form with shop name, tower, flat, WhatsApp number. "Verify on WhatsApp" opens a prefilled message with a code to the admin. Admin screen to match code and sender, then approve or reject. Admin role set in the database.
**Open, confirm before building:** the code proves who owns the phone number, not that they live in the society. Proposed: the admin checks that the number is in the residents' WhatsApp group; if it is not, the applicant sends a maintenance bill or MyGate screenshot, which is deleted after the decision.
**Tests:** Only admins approve; pending sellers cannot post; numbers cannot be read directly.
**Demo:** A second account applies and the admin approves it.

### [ ] Task 4: Posting listings
**Objective:** Approved sellers post all four types.
**Guidance:** Type-specific fields; price fixed, "from" or "ask"; photo compression; edit and delete; feed reads real data instead of samples (keep samples only as test seed). Require veg, egg or non-veg on food; ask for pickup, delivery or both on goods (`diet` and `handover` in `src/data/types.ts`). Allow the photo storage address in `img-src` in `public/_headers`. New tables need explicit grants, including to `service_role` where an Edge Function reads them.
**Tests:** Validation per type; image size limit; sellers edit only their own listings.
**Demo:** Post an item from a phone and see it in the feed.

### [ ] Task 5: Find and contact
**Objective:** Buyers discover items and message sellers.
**Guidance:** Today feed, category filters, typo-tolerant search (pg_trgm), seller pages, "Order on WhatsApp" with a prefilled item name, rate-limited number release, share button, Pages Function adding Open Graph tags for listing and seller links.
**Tests:** Browsing works signed out and never returns a number; limit enforced; "biriyani" finds "biryani"; preview tags present.
**Demo:** Share a listing to WhatsApp, open it signed out, sign in, message the seller.

### [ ] Task 6: Safety and policy
**Objective:** Meet Play policy before the first upload.
**Guidance:** Report and block (content and users), moderation queue, remove listing, suspend seller, terms and community rules (define prohibited content and seller responsibility for FSSAI and other laws), privacy policy, account deletion in app and on a public web page, optional FSSAI number on food sellers, shown on food listings.
**Legal (have a lawyer check):**
- IT Rules 2021, as amended in February 2026: the grievance officer and the 24-hour and 7-day promise are already on the Terms, Privacy and Me screens. The moderation queue must record when each complaint arrived, because some removals are due within hours. Remind users of the rules at least once every three months. Sources: https://indiankanoon.org/doc/25285592/ and https://www.medianama.com/2026/02/223-meity-amendments-it-rules-synthetic-media-deepfakes/
- DPDP Rules, from 13 May 2027: consent notice, security safeguards, breach notification to users and the Data Protection Board, and access, correction and erasure requests. Ask again for consent when the terms change (`TERMS_VERSION` is stored but not yet checked). Source: https://ireniclegal.com/insights/dpdp-act-timeline/
**Tests:** Terms accepted before posting; blocked users are hidden; suspended sellers' listings disappear; deletion removes personal data and photos.
**Demo:** Report and remove a listing; delete a test account.

### [ ] Task 7: Android app and internal test
**Objective:** The app installs on Android and a few neighbours try it.
**Guidance:** Bubblewrap Trusted Web Activity with package ID com.weblithic.societymarket and name and domain from config; `/.well-known/assetlinks.json` with both the upload key and Play App Signing SHA-256 fingerprints; notification delegation; keep the signing key out of Git and tell the user to back it up. Store listing, data safety form answers, content rating, 18+ audience, and an email/password login for Google's reviewers with a pre-approved test seller. Weekly database backup script (scheduled on the user's PC) with output outside the repo. Confirm the name and domain with the user before this task, because sign-ins and alert subscriptions are tied to the web address and a domain change needs a new app upload. Until the organisation account is ready, hand out the APK directly for testing.
**Tests:** App opens without a browser address bar; sign-in works on a real phone; a backup restores successfully.
**Demo:** Testers install through Play internal testing (or the APK file).

### [ ] Task 8: Follow and alerts
**Objective:** Buyers get alerts only from sellers they follow.
**Guidance:** Follow and mute, Web Push (VAPID) subscriptions, notification outbox sent in batches by a scheduled Edge Function, at most 2 alerts per seller per day, tap opens the listing, iPhone "Add to Home Screen" instructions.
**Tests:** Only followers are alerted; cap holds; expired subscriptions are removed.
**Demo:** A new post alerts a follower's phone.

### [ ] Task 9: Seller tools
**Objective:** Selling daily takes a few taps.
**Guidance:** Sold out, automatic expiry (food at the end of its day, products and second-hand after 30 days, services stay until paused), repost, pause shop, shareable image card for WhatsApp, view and enquiry counts.
**Tests:** Expiry job; repost; counts are correct.
**Demo:** Repost yesterday's menu in one tap.

### [ ] Task 10: Pre-orders
**Objective:** No more counting "+1" replies.
**Guidance:** Cut-off time, quantity limit, reserve, seller accepts or declines, automatic sold out, seller's order list with totals, "paid" mark. Payment stays outside the app.
**Tests:** Two buyers cannot both get the last item; no reservations after cut-off.
**Demo:** Reserve from two phones and see the totals.

### [ ] Task 11: Reviews
**Objective:** Buyers can judge sellers.
**Guidance:** One rating and review per buyer per seller, only after contacting or reserving; seller reply; report a review.
**Tests:** Eligibility enforced; averages correct.
**Demo:** Rate a seller.

### [ ] Task 12: Wanted board and keyword alerts
**Objective:** Buyers can ask for what they need.
**Guidance:** Wanted posts, seller responses, buyers opt in to sharing their number (same rate-limited release), category and keyword alerts, moderation and blocking apply.
**Tests:** Numbers stay hidden unless shared; alerts match keywords.
**Demo:** Post "Need a maths tutor" and have a seller respond.

### [ ] Task 13: Public launch
**Objective:** Anyone can install from Google Play.
**Guidance:** Performance and accessibility pass, offline viewing of cached listings, final name and domain check, publish to production from the organisation account, launch message for the community groups. May run right after Task 9 if the user wants to launch sooner.
**Tests:** Full Playwright journey; full journey on a real phone; Lighthouse check.
**Demo:** Install from Google Play.

## The user's part

- **Now:** check for or apply for Weblithic's D-U-N-S number using GST certificate details (free, up to 30 days). Then register the organisation Play account (US$25 once). Payments profile name and address must match D&B exactly.
- Provide a Weblithic email, business phone, and support WhatsApp number.
- Create free Supabase, Cloudflare and Google Cloud (OAuth) accounts before Task 2 and deployment.
- Buy padosibazaar.com (yearly fee) before Task 7 if the name is settled.
- Install Docker Desktop for local database tests.

If no D-U-N-S number can be obtained, fall back to a personal account, which requires 12 testers opted into a closed test for 14 days before public release.
