/*
 * Link previews. WhatsApp and similar apps read the meta tags of the HTML they fetch and
 * run no scripts, so the server (functions/) writes the tags for the page being shared.
 */
import { appConfig } from '../config'
import { bundledImage, isBundledPath } from '../data/art'
import { sampleListings, sampleSellers } from '../data/sample'
import type { Listing, Seller } from '../data/types'
import { listingShare, shopShare } from './share'

export interface Preview {
  title: string
  description: string
  url: string
  /** Absolute address of a JPEG under 300 KB. */
  image: string
}

/** The Supabase project, as set for the Pages build. Absent in the preview. */
export interface PreviewEnv {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

const appPreview = (origin: string): Preview => ({
  title: appConfig.appName,
  description: `${appConfig.tagline}. For residents of ${appConfig.societyName}, ${appConfig.societyArea}.`,
  url: `${origin}/`,
  image: `${origin}/og/thali.jpg`,
})

/** Previews of the made-up sample listings and shops. */
export function previewFor(pathname: string, origin: string): Preview {
  const [, section, id] = pathname.split('/')
  const listings = sampleListings(new Date())
  // First, because chat apps cut long descriptions short.
  const sample = 'Sample, not a real offer.'

  if (section === 'listing') {
    const listing = listings.find((item) => item.id === id)
    const seller = listing && sampleSellers.find((item) => item.id === listing.sellerId)
    if (listing && seller) {
      const share = listingShare(listing, seller)
      return {
        title: share.title,
        description: `${sample} ${share.text}. ${listing.description}`,
        url: origin + share.path,
        image: origin + listing.images[0].og,
      }
    }
  }

  if (section === 'shop') {
    const seller = sampleSellers.find((item) => item.id === id)
    if (seller) {
      const share = shopShare(seller)
      const image = listings.find((item) => item.sellerId === seller.id)?.images[0].og ?? '/og/thali.jpg'
      return { title: share.title, description: `${sample} ${share.text}`, url: origin + share.path, image: origin + image }
    }
  }

  return appPreview(origin)
}

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come from the network untyped */
type Row = any

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Previews of what sellers posted, read the way any visitor could. */
export async function storedPreview(pathname: string, origin: string, env: PreviewEnv | undefined): Promise<Preview | null> {
  const [, section, id] = pathname.split('/')
  const url = env?.VITE_SUPABASE_URL
  const key = env?.VITE_SUPABASE_PUBLISHABLE_KEY
  // The id goes into the query, so only a well-formed one is let through.
  if (!url || !key || !ID.test(id ?? '') || (section !== 'listing' && section !== 'shop')) return null

  const query =
    section === 'listing'
      ? `listings?id=eq.${id}&select=title,description,price_kind,price,unit,listing_images(position,path),sellers(shop_name,tower,demo)`
      : `sellers?id=eq.${id}&select=shop_name,tower,about,demo`
  const response = await fetch(`${url}/rest/v1/${query}`, { headers: { apikey: key } })
  const [row]: Row[] = response.ok ? await response.json() : []
  if (!row) return null

  const seller: Seller = {
    id: id!,
    shopName: (row.sellers ?? row).shop_name,
    tower: (row.sellers ?? row).tower,
    about: row.about ?? '',
  }
  // First, as for the samples, because chat apps cut long descriptions short.
  const demo = (row.sellers ?? row).demo ? 'Demo shop, not a real offer. ' : ''
  if (section === 'shop') {
    const share = shopShare(seller)
    return { ...appPreview(origin), title: share.title, description: demo + share.text, url: origin + share.path }
  }
  const listing = {
    id: id!,
    title: row.title,
    priceKind: row.price_kind,
    price: row.price ?? undefined,
    unit: row.unit ?? undefined,
  } as Listing
  const share = listingShare(listing, seller)
  const cover = [...(row.listing_images ?? [])].sort((a: Row, b: Row) => a.position - b.position)[0]
  const image = !cover
    ? appPreview(origin).image
    : isBundledPath(cover.path)
      ? origin + bundledImage(cover.path).og
      : `${url}/storage/v1/object/public/listing-photos/${cover.path}`
  return {
    title: share.title,
    description: `${demo}${share.text}. ${row.description}`,
    url: origin + share.path,
    image,
  }
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function withPreview(html: string, preview: Preview): string {
  const tags = [
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', appConfig.appName],
    ['property', 'og:title', preview.title],
    ['property', 'og:description', preview.description],
    ['property', 'og:url', preview.url],
    ['property', 'og:image', preview.image],
    // The bundled pictures have a known size, which helps chat apps show them large at once.
    ...(preview.image.includes('/og/')
      ? [
          ['property', 'og:image:width', '1200'],
          ['property', 'og:image:height', '630'],
        ]
      : []),
    ['name', 'twitter:card', 'summary_large_image'],
  ]
    .map(([attribute, key, value]) => `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`)
    .join('')

  return (
    html
      .replace(/<meta\s+(?:property|name)="(?:og|twitter):[^>]*>\s*/g, '')
      // A function, so that "$" in a seller's text is not read as a replacement pattern.
      .replace('</head>', () => `${tags}</head>`)
  )
}

/** The Pages Function handler: passes the page through with its preview tags filled in. */
export async function servePreview({
  request,
  next,
  env,
}: {
  request: Request
  next: () => Promise<Response>
  env?: PreviewEnv
}) {
  const response = await next()
  if (response.status !== 200 || !response.headers.get('content-type')?.includes('text/html')) return response

  const { pathname, origin } = new URL(request.url)
  // A preview is never worth failing the page for.
  const stored = await storedPreview(pathname, origin, env).catch(() => null)
  const html = withPreview(await response.text(), stored ?? previewFor(pathname, origin))
  // The body changed, so the stored file's length and version tag no longer describe it.
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  headers.delete('etag')
  return new Response(html, { status: 200, headers })
}
