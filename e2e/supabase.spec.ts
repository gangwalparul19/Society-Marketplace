// The real Supabase code, in the app built with a Supabase address. The test plays the server,
// so it checks what the app sends. The database rules are tested in tests/db.
import { expect, test } from '@playwright/test'

test.use({ baseURL: 'http://localhost:4175', serviceWorkers: 'block' })

const api = 'https://project.test'
const id = '00000000-0000-4000-8000-00000000000a'
const shopId = '00000000-0000-4000-8000-0000000000b1'
const listingId = '00000000-0000-4000-8000-0000000000c1'
const user = {
  id,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'asha@example.com',
  app_metadata: { provider: 'google' },
  user_metadata: { full_name: 'Asha K' },
  created_at: '2026-01-01T00:00:00Z',
}
const seller = { id: shopId, shop_name: 'Real Kitchen', tower: 'Tower B', about: 'Home food.' }
const listing = {
  id: listingId,
  seller_id: shopId,
  type: 'food',
  title: 'Paneer paratha',
  description: 'Hot and soft.',
  price_kind: 'fixed',
  price: 90,
  unit: 'per plate',
  diet: 'veg',
  handover: 'pickup',
  condition: null,
  closes_at: null,
  quantity_left: 5,
  sold_out: false,
  listing_images: [{ position: 0, path: `${shopId}/${listingId}/a.jpg` }],
}
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
const expiresAt = Math.floor(Date.now() / 1000) + 3600
const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id, exp: expiresAt })}.signature`

test('sign in through Supabase, order what a seller posted, and sign out', async ({ page }) => {
  const sent: { method: string; url: URL; headers: Record<string, string>; body: unknown }[] = []
  const to = (method: string, path: string) => sent.filter((r) => r.method === method && r.url.pathname === path)
  let profile: { display_name: string; role: string } | null = null
  const orders: Record<string, unknown>[] = []
  const notifications: (Record<string, unknown> & { id: number; read_at: string | null })[] = []
  /** The seller accepts, and the database writes the buyer a notification. */
  const sellerAccepts = () => {
    orders[0].status = 'accepted'
    notifications.push({
      id: 1,
      kind: 'my_order',
      title: 'Real Kitchen accepted your order',
      body: '1 × Paneer paratha',
      link: '/orders',
      created_at: new Date().toISOString(),
      read_at: null,
    })
  }

  await page.route(`${api}/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const headers = request.headers()
    const body = request.postData() ? request.postDataJSON() : null
    sent.push({ method, url, headers, body })
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    const json = (value: unknown, status = 200) =>
      route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(value) })

    if (url.pathname === '/auth/v1/authorize') {
      // Where Google and Supabase would send the person back to.
      const back = new URL(url.searchParams.get('redirect_to')!)
      back.searchParams.set('code', 'one-time-code')
      return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(back.href)})</script>` })
    }
    if (url.pathname === '/auth/v1/token') {
      return json({ access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: expiresAt, refresh_token: 'r', user })
    }
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: cors })
    if (url.pathname === '/rest/v1/profiles') {
      if (method !== 'GET') profile = { display_name: (body as { display_name: string }).display_name, role: 'member' }
      const single = headers.accept?.includes('vnd.pgrst.object')
      if (single && !profile) return json({ code: 'PGRST116', details: 'The result contains 0 rows' }, 406)
      return json(single ? profile : profile ? [profile] : [], method === 'POST' ? 201 : 200)
    }
    if (url.pathname === '/rest/v1/sellers') return json([seller])
    if (url.pathname === '/rest/v1/listings') return json([listing])
    if (url.pathname === '/rest/v1/orders') return json(orders)
    if (url.pathname === '/rest/v1/rpc/my_shop') return json([])
    if (url.pathname === '/rest/v1/follows') return json([])
    if (url.pathname === '/rest/v1/notification_preferences') return json([])
    if (url.pathname === '/rest/v1/notifications') {
      if (method === 'PATCH') notifications.forEach((item) => (item.read_at = new Date().toISOString()))
      return json(notifications)
    }
    if (url.pathname === '/functions/v1/notifications') {
      // Says where things stand and closes, as the real one does after a while; the app reconnects.
      const state = { latest: notifications.at(-1)?.id ?? 0, unread: notifications.filter((item) => !item.read_at).length }
      return route.fulfill({ headers: cors, contentType: 'text/event-stream', body: `data: ${JSON.stringify(state)}\n\n` })
    }
    if (url.pathname === '/rest/v1/rpc/place_order') {
      orders.push({
        id: 'order-1',
        listing_id: listingId,
        seller_id: shopId,
        title: listing.title,
        quantity: 1,
        unit_price: 90,
        handover: 'pickup',
        deliver_to: null,
        buyer_name: 'Asha K',
        buyer_phone: '+919876543210',
        note: null,
        status: 'requested',
        paid: false,
        created_at: new Date().toISOString(),
      })
      return json('order-1')
    }
    if (url.pathname.startsWith('/storage/')) return route.fulfill({ status: 404, headers: cors })
    return json({ message: `unexpected ${url.pathname}` }, 404)
  })

  await page.goto(`/listing/${listingId}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Paneer paratha' })).toBeVisible()
  // What a seller posted is not labelled as made up.
  await expect(page.getByText(/demo shop/i)).toHaveCount(0)
  await expect(page.getByText('Approved resident')).toBeVisible()
  await page.getByRole('button', { name: 'Order now' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Sign in' }).click()
  await expect(page.getByText('Preview mode')).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue with Google' }).click()

  await expect(page.getByText('Signed in as asha@example.com')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your name' })).toHaveValue('Asha K')
  await page.getByRole('checkbox', { name: 'I am 18 or older' }).check()
  await page.getByRole('checkbox', { name: /I accept the/ }).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(new RegExp(`/listing/${listingId}$`))

  const [authorize] = to('GET', '/auth/v1/authorize')
  expect(authorize.url.searchParams.get('provider')).toBe('google')
  expect(authorize.url.searchParams.get('code_challenge_method')).toBe('s256')
  expect(authorize.url.searchParams.get('redirect_to')).toBe(`http://localhost:4175/sign-in?next=%2Flisting%2F${listingId}`)
  expect(to('POST', '/auth/v1/token')[0].body).toMatchObject({ auth_code: 'one-time-code' })
  expect(to('GET', '/rest/v1/profiles')[0].url.searchParams.get('id')).toBe(`eq.${id}`)
  const [created] = to('POST', '/rest/v1/profiles')
  // Exactly the columns the database allows the app to write.
  expect(created.body).toEqual({ id, display_name: 'Asha K', adult_confirmed: true, terms_version: 'draft-4' })
  expect(created.headers.apikey).toBe('sb_publishable_test')
  expect(created.headers.authorization).toBe(`Bearer ${token}`)

  await page.getByRole('button', { name: 'Order now' }).click()
  await page.getByLabel('Your WhatsApp number').fill('98765 43210')
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page).toHaveURL(/\/orders$/)
  await expect(page.getByText('1 × Paneer paratha')).toBeVisible()
  const [order] = to('POST', '/rest/v1/rpc/place_order')
  expect(order.body).toEqual({
    p_listing: listingId,
    p_quantity: 1,
    p_handover: 'pickup',
    p_deliver_to: '',
    p_phone: '+919876543210',
    p_note: '',
  })
  expect(order.headers.authorization).toBe(`Bearer ${token}`)

  // The seller's answer reaches the open page without a reload.
  await expect.poll(() => to('GET', '/functions/v1/notifications').length).toBeGreaterThan(0)
  expect(to('GET', '/functions/v1/notifications')[0].headers.authorization).toBe(`Bearer ${token}`)
  await expect(page.getByRole('button', { name: 'Cancel order' })).toBeVisible()
  sellerAccepts()
  await expect(page.getByText('Real Kitchen accepted your order')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Notifications, 1 unread' }).click()
  await expect(page.getByRole('list', { name: 'Notifications' })).toContainText('1 × Paneer paratha')
  await expect(page.getByRole('link', { name: 'Notifications', exact: true })).toBeVisible()
  expect(to('PATCH', '/rest/v1/notifications')[0].url.searchParams.get('id')).toBe('lte.1')

  // The session is still there after a reload.
  await page.goto('/me')
  await expect(page.getByText('asha@example.com')).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByRole('button', { name: 'Yes, sign out' }).click()
  await expect(page.getByText("You're browsing as a guest")).toBeVisible()
  expect(to('POST', '/auth/v1/logout')[0].url.searchParams.get('scope')).toBe('local')
})
