// @vitest-environment node
// The push function, sealing messages with the real library, and a stand-in phone that opens them.
import { createECDH, randomBytes } from 'node:crypto'
// @ts-expect-error -- comes with web-push and has no types
import ece from 'http_ece'
import webpush from 'web-push'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deliver, type Options } from '../supabase/functions/push/handler'

const vapid = webpush.generateVAPIDKeys()

/** A browser's side of a subscription. */
function phone(name: string) {
  const keys = createECDH('prime256v1')
  keys.generateKeys()
  const auth = randomBytes(16).toString('base64url')
  const endpoint = `https://fcm.googleapis.com/fcm/send/${name}`
  return {
    endpoint,
    row: { endpoint, p256dh: keys.getPublicKey('base64url'), auth },
    open: (body: Uint8Array) =>
      JSON.parse(
        ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: keys, authSecret: auth }).toString(),
      ) as unknown,
  }
}

const news = { user_id: 'U', title: 'Kitchen accepted your order', body: '2 × Veg thali', link: '/orders' }
const mobile = phone('mobile')
const laptop = phone('laptop')

let devices = [mobile.row, laptop.row]
let stored: (typeof news)[] = [news]
/** What the push service says for each address; 201 is its "delivered". */
let replies: Record<string, number> = {}
let calls: { url: string; method: string; headers: Headers; body: Uint8Array }[] = []

const network: typeof fetch = async (input, init) => {
  const url = String(input)
  const method = init?.method ?? 'GET'
  calls.push({ url, method, headers: new Headers(init?.headers), body: init?.body as Uint8Array })
  if (url.includes('/rest/v1/notifications')) return Response.json(stored)
  if (url.includes('/rest/v1/push_subscriptions')) {
    return method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json(devices)
  }
  return new Response(null, { status: replies[url] ?? 201 })
}

const options: Options = {
  url: 'https://project.test',
  serviceKey: 'sb_secret_test',
  secret: 'shared',
  fetch: network,
  seal: (device, message) =>
    webpush.generateRequestDetails(device, message, {
      vapidDetails: { subject: 'mailto:test@example.com', ...vapid },
      TTL: 60,
      urgency: 'high',
    }),
}

const webhook = (secret = 'shared', body: unknown = { type: 'INSERT', record: { id: 7 } }) =>
  new Request('https://project.test/functions/v1/push', {
    method: 'POST',
    headers: { 'x-push-secret': secret, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

const pushed = () => calls.filter((call) => call.url.startsWith('https://fcm.'))
const deleted = () => calls.filter((call) => call.method === 'DELETE').map((call) => call.url)

beforeEach(() => {
  devices = [mobile.row, laptop.row]
  stored = [news]
  replies = {}
  calls = []
})

describe('the push function', () => {
  it('works only for a caller that knows the secret', async () => {
    expect((await deliver(webhook('guess'), options)).status).toBe(401)
    expect((await deliver(webhook(''), { ...options, secret: '' })).status).toBe(401)
    expect((await deliver(webhook('shared', { record: { id: '1; drop' } }), options)).status).toBe(400)
    expect(calls).toEqual([])
  })

  it('sends every device of that person a message only it can read', async () => {
    const reply = await deliver(webhook('shared', { record: { id: 7, title: 'Forged', user_id: 'someone-else' } }), options)
    expect(await reply.json()).toEqual({ sent: 2, devices: 2 })
    expect(calls[0].url).toBe('https://project.test/rest/v1/notifications?id=eq.7&select=user_id,title,body,link')
    expect(calls[1].url).toContain('push_subscriptions?user_id=eq.U&')

    expect(pushed().map((call) => call.url)).toEqual([mobile.endpoint, laptop.endpoint])
    const [first, second] = pushed()
    // What the database says, not what the caller sent.
    const expected = { id: 7, title: news.title, body: news.body, link: news.link }
    expect(mobile.open(first.body)).toEqual(expected)
    expect(laptop.open(second.body)).toEqual(expected)
    expect(Buffer.from(first.body).toString()).not.toContain('Veg thali')
    expect(first.method).toBe('POST')
    expect(first.headers.get('urgency')).toBe('high')
    expect(first.headers.get('ttl')).toBe('60')
    expect(first.headers.get('content-encoding')).toBe('aes128gcm')
    expect(first.headers.get('authorization')).toContain(`k=${vapid.publicKey}`)
  })

  it('forgets addresses the browser has given up, and only those', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const busy = phone('busy')
    devices = [mobile.row, laptop.row, busy.row]
    replies = { [mobile.endpoint]: 410, [busy.endpoint]: 503 }
    expect(await (await deliver(webhook(), options)).json()).toEqual({ sent: 1, devices: 3 })
    expect(deleted()).toEqual([`https://project.test/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(mobile.endpoint)}`])
    quiet.mockRestore()
  })

  it('sends nothing for a notification that is not there', async () => {
    stored = []
    expect(await (await deliver(webhook(), options)).json()).toEqual({ sent: 0, devices: 0 })
    expect(pushed()).toEqual([])
  })

  it('presents each kind of service key the way Supabase expects', async () => {
    await deliver(webhook(), options)
    expect(calls[0].headers.get('apikey')).toBe('sb_secret_test')
    expect(calls[0].headers.has('authorization')).toBe(false)
    calls = []
    await deliver(webhook(), { ...options, serviceKey: 'eyJlegacy' })
    expect(calls[0].headers.get('authorization')).toBe('Bearer eyJlegacy')
    // The key never goes to the push service.
    expect(pushed()[0].headers.get('apikey')).toBeNull()
  })
})
