// Screenshots the built app at phone and desktop sizes into screenshots/ and reports
// anything that sticks out sideways. Run `npm run build` first.
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const outDir = `${root}screenshots/`
const port = 4174
const base = `http://localhost:${port}`

const screens = [
  { name: 'today', path: '/' },
  { name: 'search', path: '/search' },
  { name: 'post', path: '/post' },
  { name: 'following', path: '/following' },
  { name: 'me', path: '/me' },
  { name: 'sign-in', path: '/sign-in' },
  { name: 'listing', path: '/listing/veg-thali' },
  { name: 'sheet', path: '/listing/veg-thali', click: 'Order now' },
  { name: 'story', path: '/', click: 'See what Sunday Tiffin Kitchen has today' },
  { name: 'shop', path: '/shop/tiffin' },
  { name: 'share', path: '/listing/veg-thali', click: 'Share' },
  { name: 'consent', path: '/sign-in', account: 'new' },
  { name: 'me-signed-in', path: '/me', account: 'done' },
  { name: 'order-sheet', path: '/listing/veg-thali', account: 'done', click: 'Order now' },
  { name: 'seller-apply', path: '/post', account: 'done' },
  { name: 'dashboard', path: '/dashboard', account: 'seller' },
  { name: 'dashboard-listings', path: '/dashboard', account: 'seller', click: /^My listings/ },
  { name: 'listing-form', path: '/post/mine-thali', account: 'seller' },
  { name: 'my-orders', path: '/orders', account: 'buyer' },
  { name: 'privacy', path: '/privacy' },
]

/** Puts the preview sign-in into the state a screen needs: signed out, new or set up. */
async function setAccount(page, account) {
  await page.goto(`${base}/privacy`)
  await page.evaluate((account) => {
    localStorage.clear()
    if (account) localStorage.setItem('preview-signed-in', 'yes')
    if (account && account !== 'new') {
      localStorage.setItem('preview-profile', JSON.stringify({ displayName: 'Preview Neighbour' }))
    }
  }, account)

  // A seller gets the demo shop; a buyer places one order.
  if (account === 'seller') {
    await page.goto(`${base}/post`)
    await page.getByRole('button', { name: 'Try a demo shop' }).click()
    await page.waitForURL(/\/dashboard$/)
  }
  if (account === 'buyer') {
    await page.goto(`${base}/listing/veg-thali`)
    await page.getByRole('button', { name: 'Order now' }).click()
    await page.getByLabel('Your WhatsApp number').fill('98765 43210')
    await page.getByRole('button', { name: 'Place order' }).click()
    await page.waitForURL(/\/orders$/)
  }
}

// Lazy pictures load only near the viewport, so scroll through the page before a shot.
async function settle(page) {
  await page.waitForFunction(() => !document.querySelector('.skeleton'))
  await page.evaluate(async () => {
    await document.fonts.ready
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
      scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
    scrollTo(0, 0)
  })
  // Pictures far along a sideways strip would otherwise never start loading.
  await page.evaluate(() => [...document.images].forEach((image) => (image.loading = 'eager')))
  await page.waitForFunction(() => [...document.images].every((image) => image.complete))
  await page.waitForTimeout(150)
}
const sheets = [
  { file: 'phone-light.png', width: 390, scheme: 'light' },
  { file: 'phone-dark.png', width: 390, scheme: 'dark' },
  { file: 'small-phone.png', width: 360, scheme: 'light' },
  { file: 'desktop.png', width: 1280, scheme: 'light' },
]

await mkdir(outDir, { recursive: true })
// The screens below assume the preview sign-in, so the build must be made without keys.
const server = await preview({ root, preview: { port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const problems = []
const shots = new Map()

// Layout is checked at every width. Colour scheme does not affect layout, so dark is only
// captured where it is reviewed.
const views = [
  ...[360, 390, 768, 1024, 1280, 1440].map((width) => ({ width, scheme: 'light' })),
  { width: 390, scheme: 'dark' },
]

try {
  for (const { width, scheme } of views) {
    const phone = width < 768
    const reviewed = sheets.some((sheet) => sheet.width === width && sheet.scheme === scheme)
    const context = await browser.newContext({
      viewport: { width, height: phone ? 800 : 900 },
      colorScheme: scheme,
      isMobile: phone,
      hasTouch: phone,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    })
    const page = await context.newPage()
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console ${width} ${scheme}: ${message.text()}`)
    })
    page.on('pageerror', (error) => problems.push(`error ${width} ${scheme}: ${error.message}`))
    // The console message for a failed request does not say which file it was.
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push(`${response.status()} ${width} ${scheme}: ${response.url()}`)
    })

    for (const screen of screens) {
      await setAccount(page, screen.account)
      await page.goto(base + screen.path)
      await settle(page)
      if (screen.click) {
        await page.getByRole('button', { name: screen.click, exact: true }).first().click()
        await page.waitForTimeout(300)
      }

      const overflow = await page.evaluate(() => {
        const limit = document.documentElement.clientWidth
        return [...document.querySelectorAll('body *')]
          .filter((element) => !(element instanceof SVGElement))
          // Items inside a sideways strip are meant to run past the edge.
          .filter((element) => !element.parentElement.closest('[data-scroll-x]'))
          .filter((element) => {
            const box = element.getBoundingClientRect()
            return box.width > 1 && (box.right > limit + 1 || box.left < -1)
          })
          .slice(0, 3)
          .map((element) => `${element.tagName}.${element.className}`)
      })
      if (overflow.length) problems.push(`overflow ${screen.name} ${width} ${scheme}: ${overflow.join(', ')}`)

      if (reviewed) shots.set(`${screen.name}-${width}-${scheme}`, await page.screenshot())
    }

    if (width === 390) {
      for (const [name, path, account] of [
        ['today', '/'],
        ['listing', '/listing/veg-thali'],
        ['dashboard', '/dashboard', 'seller'],
      ]) {
        await setAccount(page, account)
        await page.goto(base + path)
        await settle(page)
        await page.screenshot({ path: `${outDir}${name}-full-${scheme}.png`, fullPage: true })
      }
    }
    await context.close()
    console.log(`checked ${width}px ${scheme}`)
  }

  // Put the screens of one size side by side, so they can be reviewed in a few images.
  const page = await browser.newPage({ viewport: { width: 1300, height: 800 } })
  for (const sheet of sheets) {
    const columns = sheet.width > 700 ? 2 : 4
    const images = screens
      .map((screen) => shots.get(`${screen.name}-${sheet.width}-${sheet.scheme}`).toString('base64'))
      .map((data) => `<img src="data:image/png;base64,${data}">`)
      .join('')
    await page.setContent(
      `<style>body{margin:0;padding:12px;background:#777;display:grid;gap:12px;grid-template-columns:repeat(${columns},1fr);align-items:start}img{width:100%}</style>${images}`,
    )
    await page.screenshot({ path: outDir + sheet.file, fullPage: true })
  }
} finally {
  await browser.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}

const report = problems.length ? problems.join('\n') : 'No overflow or console errors.'
await writeFile(`${outDir}report.txt`, report)
console.log(report)
