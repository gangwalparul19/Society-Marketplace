// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import config from '../app.config.json'
import { sampleListings, sampleSellers } from '../src/data/sample'
import { previewFor, servePreview, storedPreview, withPreview } from '../src/lib/preview'

const origin = 'https://example.test'
const file = (relative: string) => fileURLToPath(new URL(`../${relative}`, import.meta.url))

const page = '<html><head><title>x</title><meta property="og:title" content="Old" /></head><body></body></html>'

const serve = (path: string, response: Response) =>
  servePreview({ request: new Request(origin + path), next: async () => response })

describe('link previews', () => {
  it('describe the shared listing', () => {
    const preview = previewFor('/listing/veg-thali', origin)
    expect(preview.title).toBe('Veg thali lunch · ₹120 per plate')
    expect(preview.description).toContain('Sunday Tiffin Kitchen (Tower B)')
    expect(preview.url).toBe(`${origin}/listing/veg-thali`)
    expect(preview.image).toBe(`${origin}/og/thali.jpg`)
  })

  it('describe the shared shop, and fall back to the app for anything else', () => {
    expect(previewFor('/shop/oven', origin).title).toBe(`Little Oven Bakes · ${config.appName}`)
    expect(previewFor('/listing/nope', origin)).toMatchObject({ title: config.appName, url: `${origin}/` })
  })

  it('replace the default tags and escape the text', () => {
    const html = withPreview(page, { title: '"<b> $& & co', description: 'd', url: 'u', image: 'i' })
    expect(html).not.toContain('content="Old"')
    expect(html).not.toContain('<b>')
    expect(html).toContain('<meta property="og:title" content="&#34;&#60;b&#62; $&#38; &#38; co" />')
    expect(html.match(/og:title/g)).toHaveLength(1)
  })

  it('describe what a seller posted, once there is a database', async () => {
    const id = '00000000-0000-4000-8000-00000000000a'
    const env = { VITE_SUPABASE_URL: 'https://project.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' }
    const rows = [
      {
        title: 'Paneer paratha',
        description: 'Hot and soft.',
        price_kind: 'fixed',
        price: 90,
        unit: 'per plate',
        listing_images: [
          { position: 1, path: 's/l/b.jpg' },
          { position: 0, path: 's/l/a.jpg' },
        ],
        sellers: { shop_name: 'Asha Kitchen', tower: 'Tower C' },
      },
    ]
    const fetched = vi.fn(async () => Response.json(rows))
    vi.stubGlobal('fetch', fetched)

    const preview = await storedPreview(`/listing/${id}`, origin, env)
    expect(preview).toMatchObject({
      title: 'Paneer paratha · ₹90 per plate',
      description: 'Paneer paratha, ₹90 per plate, from Asha Kitchen (Tower C). Hot and soft.',
      image: 'https://project.test/storage/v1/object/public/listing-photos/s/l/a.jpg',
    })

    // A demo shop's listing says so first, and uses the picture that ships with the app.
    rows[0].sellers = { shop_name: 'Sunday Tiffin Kitchen', tower: 'Tower B', demo: true } as (typeof rows)[0]['sellers']
    rows[0].listing_images = [{ position: 0, path: '/photos/thali-2.webp' }]
    expect(await storedPreview(`/listing/${id}`, origin, env)).toMatchObject({
      description: expect.stringMatching(/^Demo shop, not a real offer\. Paneer paratha/),
      image: `${origin}/og/thali.jpg`,
    })
    // Nothing but a well-formed id reaches the query.
    fetched.mockClear()
    expect(await storedPreview('/listing/1&select=*', origin, env)).toBeNull()
    expect(await storedPreview(`/listing/${id}`, origin, {})).toBeNull()
    expect(fetched).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('are written into HTML responses only', async () => {
    const html = new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8', etag: 'abc' } })
    const served = await serve('/listing/veg-thali', html)
    expect(await served.text()).toContain('Veg thali lunch')
    expect(served.headers.get('etag')).toBeNull()

    const script = new Response('let a', { headers: { 'content-type': 'text/javascript' } })
    expect(await serve('/listing/veg-thali', script)).toBe(script)
  })

  // Chat apps drop large pictures, and do not document support for WebP.
  it('have a JPEG under 300 KB for every listing and shop', () => {
    const paths = [
      '/',
      ...sampleListings(new Date()).map((listing) => `/listing/${listing.id}`),
      ...sampleSellers.map((seller) => `/shop/${seller.id}`),
    ]
    for (const path of paths) {
      const image = file(`public${new URL(previewFor(path, origin).image).pathname}`)
      expect(existsSync(image), image).toBe(true)
      expect(statSync(image).size, image).toBeLessThan(300_000)
      expect(readFileSync(image).subarray(0, 2).toString('hex'), image).toBe('ffd8')
    }
  })
})
