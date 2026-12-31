# Society marketplace

A marketplace for the residents of one housing society, built as a PWA and (later) an Android app.
Designed and developed by [Weblithic](https://weblithic.com/). The roadmap is in [PLAN.md](PLAN.md).

**Current state:** made-up sample listings, shop pages, sharing with link previews, and Google
sign-in with consent. Sign-in runs as a device-only **preview** until the accounts in
[SETUP.md](SETUP.md) exist. There is no posting or seller approval yet.
The listing pictures are CC0 or public-domain stand-ins, listed in [PHOTO_SOURCES.md](PHOTO_SOURCES.md).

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
