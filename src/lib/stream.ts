/*
 * Server-Sent Events read over fetch, which, unlike EventSource, can send the sign-in token
 * in a header. Reconnects by itself and rests while the page is hidden.
 */

/** Passes on each event's data until the stream ends. */
export async function readEvents(body: ReadableStream<Uint8Array>, onData: (data: string) => void) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return
    // A blank line ends an event. The last piece may be only part of one.
    const events = (buffer + decoder.decode(value, { stream: true })).split('\n\n')
    buffer = events.pop()!
    for (const event of events) {
      const data = event
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim())
        .join('\n')
      if (data) onData(data)
    }
  }
}

/** Keeps a stream open for as long as the page is visible. Returns a function that ends it. */
export function listen(
  open: (signal: AbortSignal) => Promise<ReadableStream<Uint8Array>>,
  onData: (data: string) => void,
  { retryMs = 2000, maxRetryMs = 60_000 } = {},
): () => void {
  let current: AbortController | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let misses = 0

  const close = () => {
    clearTimeout(timer)
    current?.abort()
    current = null
  }

  async function connect() {
    close()
    if (document.visibilityState === 'hidden') return
    const mine = (current = new AbortController())
    let heard = false
    try {
      await readEvents(await open(mine.signal), (data) => {
        heard = true
        onData(data)
      })
    } catch {
      // Offline, signed out or not deployed: try again, less often each time.
    }
    // Closed on purpose, or replaced by a newer connection.
    if (current !== mine) return
    current = null
    misses = heard ? 0 : misses + 1
    timer = setTimeout(connect, Math.min(retryMs * 2 ** misses, maxRetryMs))
  }

  const follow = () => (document.visibilityState === 'hidden' ? close() : void connect())
  document.addEventListener('visibilitychange', follow)
  void connect()
  return () => {
    document.removeEventListener('visibilitychange', follow)
    close()
  }
}
