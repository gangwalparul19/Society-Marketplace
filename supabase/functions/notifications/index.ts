/*
 * Tells a signed-in person's open app that something has happened, as Server-Sent Events.
 * It holds no privileges: every read is made with the caller's own token, so row-level
 * security decides what it can see. SETUP.md says how to deploy it.
 *
 * Kept to one file so it can be pasted into the Supabase dashboard.
 */

declare const Deno:
  | { serve(handler: (request: Request) => Promise<Response>): void; env: { get(name: string): string | undefined } }
  | undefined

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
}

export interface Options {
  /** The Supabase project's address. */
  url: string
  /** How often to look for something new. */
  pollMs?: number
  /** Closed before Supabase's 150 second limit; the app then reconnects. */
  lifetimeMs?: number
  fetch?: typeof fetch
}

export async function stream(
  request: Request,
  { url, pollMs = 5000, lifetimeMs = 130_000, fetch: send = fetch }: Options,
): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  const authorization = request.headers.get('authorization')
  const apikey = request.headers.get('apikey')
  if (request.method !== 'GET' || !authorization || !apikey) return new Response(null, { status: 401, headers: CORS })

  /** The newest 30, which is what the app shows: the latest id and how many are unread. */
  async function look(): Promise<string> {
    const reply = await send(`${url}/rest/v1/notifications?select=id,read_at&order=id.desc&limit=30`, {
      headers: { authorization: authorization!, apikey: apikey! },
    })
    if (!reply.ok) throw reply.status
    const rows = (await reply.json()) as { id: number; read_at: string | null }[]
    return JSON.stringify({ latest: rows[0]?.id ?? 0, unread: rows.filter((row) => !row.read_at).length })
  }

  let sent: string
  try {
    sent = await look()
  } catch (status) {
    return new Response(null, { status: typeof status === 'number' ? status : 502, headers: CORS })
  }

  const encoder = new TextEncoder()
  let open = true
  let wake = () => {}
  const pause = () =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, pollMs)
      wake = () => {
        clearTimeout(timer)
        resolve()
      }
    })

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (text: string) => controller.enqueue(encoder.encode(text))
      write(`data: ${sent}\n\n`)
      const until = Date.now() + lifetimeMs
      try {
        while (open && Date.now() < until) {
          await pause()
          if (!open) break
          const now = await look()
          // The reader ignores a line starting with a colon; it only keeps the connection in use.
          if (open) write(now === sent ? ': waiting\n\n' : `data: ${now}\n\n`)
          sent = now
        }
      } catch {
        // The app reconnects, with a fresh token if this one ran out.
      }
      if (open) controller.close()
    },
    cancel() {
      open = false
      wake()
    },
  })

  return new Response(body, { headers: { ...CORS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } })
}

if (typeof Deno !== 'undefined') {
  const url = Deno.env.get('SUPABASE_URL')!
  Deno.serve((request) => stream(request, { url }))
}
