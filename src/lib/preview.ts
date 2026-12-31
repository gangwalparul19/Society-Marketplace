/*
 * Link previews. WhatsApp and similar apps read the meta tags of the HTML they fetch and
 * run no scripts, so the server (functions/) writes the tags for the page being shared.
 * Task 4 swaps the sample data for the database.
 */
import { appConfig } from '../config'
import { sampleListings, sampleSellers } from '../data/sample'
import type { ArtKind } from '../data/types'
import { listingShare, shopShare } from './share'

export interface Preview {
  title: string
  description: string
  url: string
  /** Absolute address of a JPEG under 300 KB (made by scripts/make-og.mjs). */
  image: string
}

export function previewFor(pathname: string, origin: string): Preview {
  const preview = (title: string, description: string, path: string, art: ArtKind): Preview => ({
    title,
    description,
    url: origin + path,
    image: `${origin}/og/${art}.jpg`,
  })
  const [, section, id] = pathname.split('/')
  const listings = sampleListings(new Date())

  // First, because chat apps cut long descriptions short.
  const sample = 'Sample, not a real offer.'

  if (section === 'listing') {
    const listing = listings.find((item) => item.id === id)
    const seller = listing && sampleSellers.find((item) => item.id === listing.sellerId)
    if (listing && seller) {
      const share = listingShare(listing, seller)
      return preview(share.title, `${sample} ${share.text}. ${listing.description}`, share.path, listing.art)
    }
  }

  if (section === 'shop') {
    const seller = sampleSellers.find((item) => item.id === id)
    if (seller) {
      const share = shopShare(seller)
      const art = listings.find((item) => item.sellerId === seller.id)?.art ?? 'thali'
      return preview(share.title, `${sample} ${share.text}`, share.path, art)
    }
  }

  return preview(
    appConfig.appName,
    `${appConfig.tagline}. For residents of ${appConfig.societyName}, ${appConfig.societyArea}.`,
    '/',
    'thali',
  )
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
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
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
export async function servePreview({ request, next }: { request: Request; next: () => Promise<Response> }) {
  const response = await next()
  if (response.status !== 200 || !response.headers.get('content-type')?.includes('text/html')) return response

  const { pathname, origin } = new URL(request.url)
  const html = withPreview(await response.text(), previewFor(pathname, origin))
  // The body changed, so the stored file's length and version tag no longer describe it.
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  headers.delete('etag')
  return new Response(html, { status: 200, headers })
}
