/*
 * The Cloudflare Worker in front of the app's files. WhatsApp and other chat apps read the
 * preview tags of a shared page without running any script, so for the pages people share
 * (run_worker_first in wrangler.jsonc) this writes the listing's or shop's name, price and
 * photo into the HTML. Every other file is served straight from the build, without it.
 */
import { servePreview, type PreviewEnv } from '../src/lib/preview'
import { securityHeaders } from './headers'

export interface Env extends PreviewEnv {
  /** The built app in dist/, served with the settings in wrangler.jsonc. */
  ASSETS: { fetch(request: Request): Promise<Response> }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const response = await servePreview({ request, next: () => env.ASSETS.fetch(request), env })
    // Cloudflare does not apply public/_headers to what a Worker returns, so they are set here.
    const headers = new Headers(response.headers)
    for (const [name, value] of securityHeaders) headers.set(name, value)
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  },
}
