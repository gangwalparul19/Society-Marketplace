// @vitest-environment node
// The service worker's part of phone notifications.
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'

const code = readFileSync(new URL('../public/push-sw.js', import.meta.url), 'utf8')
const origin = 'https://app.test'

function start(windows: object[] = []) {
  const listeners: Record<string, (event: object) => void> = {}
  const self = {
    location: { origin },
    registration: { showNotification: vi.fn(async () => {}) },
    clients: { matchAll: vi.fn(async () => windows), openWindow: vi.fn(async () => {}) },
    addEventListener: (type: string, listener: (event: object) => void) => (listeners[type] = listener),
  }
  new Function('self', code)(self)
  const fire = async (type: string, event: object) => {
    let work: Promise<unknown> | undefined
    listeners[type]({ ...event, waitUntil: (promise: Promise<unknown>) => (work = promise) })
    await work
  }
  return { self, fire }
}

const tap = (link: string) => ({ notification: { close: vi.fn(), data: { link } } })

describe('a pushed message', () => {
  it('is shown as a notification that remembers where it leads', async () => {
    const { self, fire } = start()
    await fire('push', { data: { json: () => ({ id: 7, title: 'New order from Bina', body: '2 × Thali', link: '/dashboard' }) } })
    expect(self.registration.showNotification).toHaveBeenCalledWith(
      'New order from Bina',
      expect.objectContaining({ body: '2 × Thali', tag: 'news-7', data: { link: '/dashboard' } }),
    )
  })

  it('still shows something if the message cannot be read', async () => {
    const { self, fire } = start()
    await fire('push', {
      data: {
        json: () => {
          throw new SyntaxError()
        },
      },
    })
    expect(self.registration.showNotification).toHaveBeenCalledWith('Something new', expect.anything())
  })

  it('opens the app at the right page when tapped, and never another site', async () => {
    const { self, fire } = start()
    const event = tap('/orders')
    await fire('notificationclick', event)
    expect(event.notification.close).toHaveBeenCalled()
    expect(self.clients.openWindow).toHaveBeenCalledWith(`${origin}/orders`)

    await fire('notificationclick', tap('https://evil.example/x'))
    expect(self.clients.openWindow).toHaveBeenLastCalledWith(origin)
  })

  it('uses the app’s open window if there is one', async () => {
    const window = { focus: vi.fn(async () => {}), navigate: vi.fn(async () => {}) }
    const { self, fire } = start([window])
    await fire('notificationclick', tap('/orders'))
    expect(window.focus).toHaveBeenCalled()
    expect(window.navigate).toHaveBeenCalledWith(`${origin}/orders`)
    expect(self.clients.openWindow).not.toHaveBeenCalled()
  })
})
