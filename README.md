# Society marketplace

A marketplace for the residents of one housing society, built as a PWA and (later) an Android app.
Designed and developed by [Weblithic](https://weblithic.com/). The roadmap is in [PLAN.md](PLAN.md).

**Current state:** browsing and sharing, Google sign-in, seller sign-up with admin approval, listings with up to five
photos, in-app orders, and a seller dashboard with orders and sales. Until the accounts in [SETUP.md](SETUP.md) exist
it runs as a **preview**: everything works, but is kept on the one device, next to made-up sample listings.
The sample pictures are CC0 or public-domain stand-ins, listed in [PHOTO_SOURCES.md](PHOTO_SOURCES.md).

To see the dashboard in the preview: sign in, open **Post**, and choose **Try a demo shop**.

## Run it

Needs Node 22.22 or later and Google Chrome.

```bash
npm install
npm run dev        # http://localhost:5173
npm run dev:lan    # also reachable from a phone on the same Wi-Fi (see the printed Network address)
```

Over Wi-Fi the address is plain `http`, so the phone can browse but cannot install the app.
Installing needs HTTPS, which comes with deployment.

## Rename or recolour

Edit [app.config.json](app.config.json): name, domain, society, support contacts and colours.
The pages, web manifest and browser metadata are built from it. A running `npm run dev`
picks the change up; a built copy needs `npm run build` again. After changing colours,
run `npm run icons` to redraw the app icons. After changing sample pictures, run `npm run og`
to remake the link-preview images.

## Check it

```bash
npm test               # unit and component tests, plus the check that the name lives only in the config
npm run build          # type check and production build into dist/
npm run test:e2e       # phone-size browser tests and the installability check
npm run screenshots    # screenshots and a sideways-scroll report in screenshots/ (build first)
```
