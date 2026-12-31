// @vitest-environment node
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import worker from '../worker/index'
import { securityHeaders } from '../worker/headers'

const read = (file: string) => readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), 'utf8')
const page = '<html><head><title>x</title><meta property="og:title" content="Old" /></head><body></body></html>'

/** Stands in for the built files, as Cloudflare serves them to the Worker. */
const assets = (body: string, type: string) => ({
  fetch: async () => new Response(body, { headers: { 'content-type': type } }),
})

describe('the Worker', () => {
  it('sends the same security headers as public/_headers', () => {
    const fromFile = read('public/_headers')
      .split('\n')
      .filter((line) => /^\s+[\w-]+: /.test(line))
      .map((line) => line.trim().split(/: (.*)/s).slice(0, 2))
    expect(securityHeaders).toEqual(fromFile)
  })

  it('writes the link preview into a shared page and keeps the headers on it', async () => {
    const request = new Request('https://example.test/listing/veg-thali')
    const response = await worker.fetch(request, { ASSETS: assets(page, 'text/html; charset=utf-8') })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('<meta property="og:title" content="Veg thali lunch · ₹120 per plate" />')
    expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    expect(response.headers.get('x-frame-options')).toBe('DENY')
  })

  it('passes other files through unchanged', async () => {
    const request = new Request('https://example.test/')
    const response = await worker.fetch(request, { ASSETS: assets('let a', 'text/javascript') })
    expect(await response.text()).toBe('let a')
    expect(response.headers.get('content-type')).toBe('text/javascript')
  })
})
