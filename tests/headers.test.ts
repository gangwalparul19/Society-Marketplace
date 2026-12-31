// @vitest-environment node
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const read = (file: string) => readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), 'utf8')

describe('security headers', () => {
  it('forbid framing and inline scripts', () => {
    const policy = read('public/_headers').match(/Content-Security-Policy: (.*)/)![1]
    expect(policy).toContain("script-src 'self';")
    expect(policy).toContain("frame-ancestors 'none'")
    // The build embeds small font files in the stylesheet.
    expect(policy).toContain("font-src 'self' data:;")
  })

  // The browser would refuse to run it on the live site, though it works on this PC.
  it('are not broken by an inline script in the page', () => {
    expect(read('index.html')).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/)
  })
})
