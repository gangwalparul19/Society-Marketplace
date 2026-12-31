/*
 * Sends one notification to a person's phones and computers, so it arrives with the app closed.
 * A database webhook calls this each time a row is added to public.notifications.
 */

export interface Device {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

/** A message encrypted and signed for one device, ready to post to its push service. */
export interface Sealed {
  endpoint: string
  method: string
  headers: object
  body: unknown
}

export interface Options {
  /** The Supabase project's address. */
  url: string
  serviceKey: string
  /** Shared with the webhook, so nobody else can set off a send. */
  secret: string
  seal: (device: Device, message: string) => Sealed
  fetch?: typeof fetch
}

export async function deliver(
  request: Request,
  { url, serviceKey, secret, seal, fetch: send = fetch }: Options,
): Promise<Response> {
  if (!secret || request.headers.get('x-push-secret') !== secret) return new Response(null, { status: 401 })
  const id = Number((await request.json().catch(() => null))?.record?.id)
  if (!Number.isSafeInteger(id) || id < 1) return new Response(null, { status: 400 })

  // The new secret keys are not tokens, and go only in apikey.
  const auth: Record<string, string> = { apikey: serviceKey }
  if (serviceKey.startsWith('eyJ')) auth.authorization = `Bearer ${serviceKey}`
  async function database(path: string, method = 'GET') {
    const reply = await send(`${url}/rest/v1/${path}`, { method, headers: auth })
    if (!reply.ok) throw new Error(`The database answered ${reply.status}`)
    return reply
  }

  // Read from the database, so the caller chooses only which one, never what it says or to whom.
  const [news] = await (await database(`notifications?id=eq.${id}&select=user_id,title,body,link`)).json()
  if (!news) return Response.json({ sent: 0, devices: 0 })
  const devices: { endpoint: string; p256dh: string; auth: string }[] = await (
    await database(`push_subscriptions?user_id=eq.${news.user_id}&select=endpoint,p256dh,auth`)
  ).json()
  const message = JSON.stringify({ id, title: news.title, body: news.body, link: news.link })

  const results = await Promise.all(
    devices.map(async ({ endpoint, p256dh, auth: key }) => {
      try {
        const sealed = seal({ endpoint, keys: { p256dh, auth: key } }, message)
        const headers = new Headers(sealed.headers as Record<string, string>)
        // fetch works this out itself.
        headers.delete('content-length')
        const reply = await send(sealed.endpoint, { method: sealed.method, headers, body: sealed.body as BodyInit })
        // The browser has given this address up.
        if (reply.status === 404 || reply.status === 410) {
          await database(`push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`, 'DELETE')
        } else if (!reply.ok) {
          console.error(`Push service answered ${reply.status}: ${await reply.text()}`)
        }
        return reply.ok
      } catch (error) {
        console.error(error)
        return false
      }
    }),
  )
  return Response.json({ sent: results.filter(Boolean).length, devices: devices.length })
}
