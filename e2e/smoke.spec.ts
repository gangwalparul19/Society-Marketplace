import { chromium, expect, test, type Page } from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import config from '../app.config.json' with { type: 'json' }

const routes = [
  '/',
  '/search',
  '/post',
  '/following',
  '/me',
  '/sign-in',
  '/listing/veg-thali',
  '/shop/tiffin',
  '/terms',
  '/privacy',
]

test('signing up from a listing comes back to it, and survives a reload', async ({ page }) => {
  await page.goto('/listing/veg-thali')
  await page.getByRole('button', { name: 'Message on WhatsApp' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Sign in' }).click()

  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await page.getByRole('checkbox', { name: 'I am 18 or older' }).check()
  await page.getByRole('checkbox', { name: /I accept the/ }).check()
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page).toHaveURL(/\/listing\/veg-thali$/)
  await page.reload()
  await page.getByRole('button', { name: 'Message on WhatsApp' }).click()
  await expect(page.getByRole('dialog', { name: 'Message Sunday Tiffin Kitchen' })).toBeVisible()
})

/** Signs up with the preview sign-in and opens the demo shop. */
async function openDemoShop(page: Page) {
  await page.goto('/sign-in?next=%2Fpost')
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await page.getByRole('checkbox', { name: 'I am 18 or older' }).check()
  await page.getByRole('checkbox', { name: /I accept the/ }).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByRole('button', { name: 'Try a demo shop' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Demo Kitchen' })).toBeVisible()
}

test('a seller posts a dish with photos from the phone', async ({ page }) => {
  await openDemoShop(page)
  await page.getByRole('link', { name: 'New listing' }).click()
  await page.getByLabel('Add photos').setInputFiles(['public/photos/thali.webp', 'public/photos/cake.webp'])
  await expect(page.getByRole('img', { name: 'Photo 2' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Name' }).fill('Paneer paratha')
  await page.getByRole('textbox', { name: 'Rupees' }).fill('90')
  await page.getByRole('button', { name: 'Veg', exact: true }).click()
  await page.getByRole('button', { name: 'Pickup', exact: true }).click()
  await page.getByRole('button', { name: 'Post listing' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Paneer paratha' })).toBeVisible()
  await expect(page.getByText('1 / 2')).toBeVisible()
  // The photo was redrawn on the phone as a JPEG.
  await expect(page.getByRole('img', { name: 'Paneer paratha', exact: true })).toHaveAttribute('src', /^data:image\/jpeg/)
  await page.getByRole('list', { name: 'Photos of Paneer paratha' }).evaluate((list) => list.scrollTo({ left: list.clientWidth }))
  await expect(page.getByText('2 / 2')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Paneer paratha' })).toBeVisible()
})

test('the seller screens fit a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await openDemoShop(page)
  const fits = async (screen: string) => {
    await expect(page.locator('.skeleton')).toHaveCount(0)
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(extra, screen).toBeLessThanOrEqual(0)
  }
  await fits('orders')
  await page.getByRole('button', { name: /My listings/ }).click()
  await fits('my listings')
  for (const route of ['/post/new', '/post/mine-thali', '/listing/mine-thali', '/orders', '/admin', '/me']) {
    await page.goto(route)
    await fits(route)
  }
  await page.goto('/listing/veg-thali')
  await page.getByRole('button', { name: 'Order now' }).click()
  await fits('order sheet')
})

test('the cursor stays put while editing a search', async ({ page }) => {
  await page.goto('/search')
  const box = page.getByRole('searchbox', { name: 'Search listings' })
  await box.pressSequentially('biryani', { delay: 50 })
  await box.press('Home')
  await box.pressSequentially('xyz', { delay: 50 })
  await expect(box).toHaveValue('xyzbiryani')
})

test('a shop can be shared', async ({ page }) => {
  await page.goto('/listing/veg-thali')
  await page.getByRole('link', { name: /Sunday Tiffin Kitchen/ }).click()
  await page.getByRole('button', { name: 'Share shop' }).click()

  const sheet = page.getByRole('dialog', { name: 'Share' })
  await expect(sheet.getByRole('link', { name: 'Send on WhatsApp' })).toHaveAttribute('href', /wa\.me.*shop%2Ftiffin/)
})

test('a guest can browse, open a listing and is asked to sign in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Buy from your neighbours' })).toBeVisible()

  await page.getByRole('link', { name: /Veg thali lunch/ }).click()
  await page.getByRole('button', { name: 'Message on WhatsApp' }).click()

  await expect(page.getByRole('dialog', { name: 'Sign in to contact the seller' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { name: 'Buy from your neighbours' })).toBeVisible()
})

test('a story leads to its listing and leaves the page scrollable', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'See what Little Oven Bakes has today' }).click()
  const viewer = page.getByRole('dialog', { name: 'Today at Little Oven Bakes' })
  await viewer.getByRole('link', { name: 'View and order' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ukadiche modak, box of 11' })).toBeVisible()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await page.mouse.wheel(0, 600)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
})

test('the bottom tabs move between screens', async ({ page }) => {
  await page.goto('/')
  const tabs = page.getByRole('navigation', { name: 'Main' })

  for (const [tab, title] of [
    ['Search', 'Search your neighbours'],
    ['Post', 'Sell to your neighbours'],
    ['Following', 'Following'],
    ['Me', 'Me'],
    ['Today', 'Buy from your neighbours'],
  ]) {
    await tabs.getByRole('link', { name: tab }).click()
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible()
  }
})

for (const width of [360, 390]) {
  test(`no screen scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const route of routes) {
      await page.goto(route)
      await expect(page.locator('.skeleton')).toHaveCount(0)
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(extra, route).toBeLessThanOrEqual(0)
    }
  })
}

test('the app can be installed', async ({ baseURL }) => {
  // Chrome reports "in incognito" for Playwright's default context, so use a real profile.
  const profile = await mkdtemp(path.join(tmpdir(), 'install-check-'))
  const context = await chromium.launchPersistentContext(profile, { channel: 'chrome' })
  try {
    const page = context.pages()[0] ?? (await context.newPage())
    await page.goto(baseURL!)
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })

    const session = await context.newCDPSession(page)
    const manifest = await session.send('Page.getAppManifest')
    expect(manifest.errors).toEqual([])
    expect(JSON.parse(manifest.data!).name).toBe(config.appName)
    const { installabilityErrors } = await session.send('Page.getInstallabilityErrors')
    expect(installabilityErrors).toEqual([])
    await expect(page).toHaveTitle(`${config.appName} · ${config.tagline}`)
  } finally {
    await context.close()
    await rm(profile, { recursive: true, force: true })
  }
})
