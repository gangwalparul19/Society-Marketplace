// @vitest-environment node
// The Edge Function and the app's reader, joined by a real HTTP connection. A small list of
// rows stands in for the database; tests/db checks what goes into the real one.
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { Readable } from 'node:stream'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { listen, readEvents } from '../src/lib/stream'
import { stream, type Options } from '../supabase/functions/notifications/index'

let rows: { id: number; read_at: string | null }[] = []
let databaseStatus = 200
const asked: { url: string; headers: Headers }[] = []

const database: typeof fetch = async (input, init) => {
  asked.push({ url: String(input), headers: new Headers(init?.headers) })
  return databaseStatus === 200 ? Response.json(rows) : new Response(null, { status: databaseStatus })
}

const options: Options = { url: 'https://project.test', pollMs: 20, lifetimeMs: 5000, fetch: database }
const signedIn = { authorization: 'Bearer user-token', apikey: 'sb_publishable_test' }
const call = (init: RequestInit = { headers: signedIn }, over: Partial<Options> = {}) =>
  stream(new Request('https://project.test/functions/v1/notifications', init), { ...options, ...over })

/** Everything a finished stream said. */
const text = async (response: Response) => new Response(response.body).text()

beforeEach(() => {
  rows = []
  databaseStatus = 200
  asked.length = 0
})

describe('the notifications function', () => {
  it('answers the browser’s permission check for the headers the app sends', async () => {
    const reply = await call({ method: 'OPTIONS' })
    expect(reply.status).toBe(204)
    expect(reply.headers.get('access-control-allow-origin')).toBe('*')
    for (const header of ['authorization', 'apikey', 'x-client-info']) {
      expect(reply.headers.get('access-control-allow-headers')).toContain(header)
    }
  })

  it('refuses anyone who has not signed in, and passes on the database’s refusal', async () => {
    expect((await call({})).status).toBe(401)
    expect((await call({ headers: { apikey: 'k' } })).status).toBe(401)
    expect(asked).toHaveLength(0)
    databaseStatus = 401
    expect((await call()).status).toBe(401)
  })

  it('reads only with the caller’s own token', async () => {
    await text(await call(undefined, { lifetimeMs: 0 }))
    expect(asked[0].url).toBe('https://project.test/rest/v1/notifications?select=id,read_at&order=id.desc&limit=30')
    expect(asked[0].headers.get('authorization')).toBe('Bearer user-token')
    expect(asked[0].headers.get('apikey')).toBe('sb_publishable_test')
  })

  it('says where things stand, again only when they change, and closes in time', async () => {
    rows = [{ id: 1, read_at: null }]
    const reply = await call(undefined, { lifetimeMs: 300 })
    expect(reply.headers.get('content-type')).toBe('text/event-stream')

    const heard: unknown[] = []
    setTimeout(() => (rows = [{ id: 2, read_at: null }, ...rows]), 60)
    setTimeout(() => (rows = rows.map((row) => ({ ...row, read_at: 'now' }))), 150)
    // Ends by itself.
    await readEvents(reply.body!, (data) => heard.push(JSON.parse(data)))
    expect(heard).toEqual([
      { latest: 1, unread: 1 },
      { latest: 2, unread: 2 },
      { latest: 2, unread: 0 },
    ])
  })

  it('stops asking the database once the app hangs up', async () => {
    const reply = await call()
    const reader = reply.body!.getReader()
    await reader.read()
    await reader.cancel()
    const before = asked.length
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(asked.length).toBe(before)
  })

  it('ends the stream if the database starts refusing', async () => {
    const reply = await call()
    setTimeout(() => (databaseStatus = 401), 30)
    await expect(text(reply)).resolves.toContain('data: {"latest":0,"unread":0}')
  })
})

describe('the app’s reader', () => {
  it('copes with events split across chunks', async () => {
    const pieces = ['data: {"a', '":1}\n', '\n: waiting\n\ndata: two\n\ndata: half']
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const piece of pieces) controller.enqueue(new TextEncoder().encode(piece))
        controller.close()
      },
    })
    const heard: string[] = []
    await readEvents(body, (data) => heard.push(data))
    expect(heard).toEqual(['{"a":1}', 'two'])
  })
})

describe('listening over HTTP', () => {
  let server: Server
  let address = ''
  let lifetimeMs = 5000
  let connections = 0
  let hungUp = 0
  const page = { visibilityState: 'visible', change: () => {} }

  beforeAll(async () => {
    server = createServer(async (request, response) => {
      connections++
      const reply = await stream(new Request(address, { headers: request.headers as HeadersInit }), { ...options, lifetimeMs })
      response.writeHead(reply.status, Object.fromEntries(reply.headers))
      if (!reply.body) return response.end()
      const body = Readable.fromWeb(reply.body as never)
      response.on('close', () => {
        hungUp++
        body.destroy()
      })
      body.pipe(response)
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  afterAll(() => {
    server.closeAllConnections()
    server.close()
  })

  let stop = () => {}
  const heard: { latest: number; unread: number }[] = []

  beforeEach(() => {
    lifetimeMs = 5000
    connections = 0
    hungUp = 0
    heard.length = 0
    page.visibilityState = 'visible'
    vi.stubGlobal('document', {
      get visibilityState() {
        return page.visibilityState
      },
      addEventListener: (_type: string, listener: () => void) => (page.change = listener),
      removeEventListener: () => (page.change = () => {}),
    })
  })

  afterEach(() => {
    stop()
    vi.unstubAllGlobals()
  })

  const start = () => {
    stop = listen(
      async (signal) => {
        const reply = await fetch(address, { headers: signedIn, signal })
        if (!reply.ok) throw new Error(String(reply.status))
        return reply.body!
      },
      (data) => heard.push(JSON.parse(data)),
      { retryMs: 20, maxRetryMs: 100 },
    )
  }

  it('hears a new notification while connected', async () => {
    start()
    await vi.waitFor(() => expect(heard).toEqual([{ latest: 0, unread: 0 }]))
    rows = [{ id: 7, read_at: null }]
    await vi.waitFor(() => expect(heard.at(-1)).toEqual({ latest: 7, unread: 1 }))
    expect(connections).toBe(1)
  })

  it('connects again when the server closes, and picks up what was missed', async () => {
    lifetimeMs = 40
    start()
    await vi.waitFor(() => expect(connections).toBeGreaterThan(2))
    rows = [{ id: 3, read_at: null }]
    await vi.waitFor(() => expect(heard.at(-1)).toEqual({ latest: 3, unread: 1 }))
  })

  it('keeps trying, less often, while the server refuses', async () => {
    databaseStatus = 404
    start()
    await new Promise((resolve) => setTimeout(resolve, 450))
    // Waits of 40, 80, 100, 100… ms: a handful, not a flood.
    expect(connections).toBeGreaterThan(2)
    expect(connections).toBeLessThan(8)
    databaseStatus = 200
    await vi.waitFor(() => expect(heard).toHaveLength(1))
  })

  it('rests while the page is hidden, and stops for good when asked', async () => {
    start()
    await vi.waitFor(() => expect(heard).toHaveLength(1))

    page.visibilityState = 'hidden'
    page.change()
    await vi.waitFor(() => expect(hungUp).toBe(1))
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(connections).toBe(1)

    page.visibilityState = 'visible'
    page.change()
    await vi.waitFor(() => expect(connections).toBe(2))
    await vi.waitFor(() => expect(heard).toHaveLength(2))

    stop()
    await vi.waitFor(() => expect(hungUp).toBe(2))
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(connections).toBe(2)
  })
})
