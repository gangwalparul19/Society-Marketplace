import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App, routes } from '../App'
import { market } from '../data/repository'

const KEY = 'BElm8Z0o4T3Jc2h0c2VjcmV0LXRlc3Qta2V5' // shape only; the fake browser does not check it
const endpoint = 'https://fcm.googleapis.com/fcm/send/this-phone'

const renderAt = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<App router={router} />)
  return router
}

/** A browser that can receive pushes. */
function browser() {
  let subscription: object | null = null
  const unsubscribe = vi.fn(async () => (subscription = null) === null)
  const subscribe = vi.fn(async ({ applicationServerKey }: PushSubscriptionOptionsInit) => {
    subscription = {
      endpoint,
      options: { applicationServerKey: (applicationServerKey as Uint8Array).buffer },
      toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } }),
      unsubscribe,
    }
    return subscription
  })
  const registration = { pushManager: { getSubscription: async () => subscription, subscribe } }
  const permission = { permission: 'default' as NotificationPermission, requestPermission: vi.fn() }
  permission.requestPermission.mockImplementation(async () => (permission.permission = 'granted'))
  vi.stubGlobal('Notification', permission)
  vi.stubGlobal('PushManager', class {})
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve(registration) } })
  return { subscribe, unsubscribe, permission }
}

/** A marketplace with a server behind it, as far as push is concerned. */
async function server() {
  const backend = await market()
  backend.preview = false
  return {
    save: vi.spyOn(backend, 'savePushSubscription'),
    remove: vi.spyOn(backend, 'removePushSubscription'),
  }
}

beforeEach(() => {
  vi.stubEnv('VITE_VAPID_PUBLIC_KEY', KEY)
  localStorage.setItem('preview-signed-in', 'yes')
  localStorage.setItem('preview-profile', JSON.stringify({ displayName: 'Asha' }))
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('phone notifications', () => {
  it('are offered, turned on with a tap, and can be turned off', async () => {
    const phone = browser()
    const { save, remove } = await server()
    const router = renderAt('/')

    await screen.findByText('Get notified on your phone')
    // Never asked for without a tap.
    expect(phone.permission.requestPermission).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Turn on' }))

    expect(await screen.findByText('Notifications are on for this device')).toBeInTheDocument()
    expect(save).toHaveBeenCalledWith({ endpoint, keys: { p256dh: 'p', auth: 'a' } })
    expect(phone.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }))
    expect(screen.queryByText('Get notified on your phone')).not.toBeInTheDocument()

    await router.navigate('/notifications')
    expect(await screen.findByText(/On for this device/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Turn off' }))
    expect(await screen.findByText('Off for this device.')).toBeInTheDocument()
    expect(remove).toHaveBeenCalledWith(endpoint)
    expect(phone.unsubscribe).toHaveBeenCalled()
  })

  it('stop on signing out and resume when the same person returns', async () => {
    const phone = browser()
    const { save } = await server()
    const router = renderAt('/notifications')
    await userEvent.click(await screen.findByRole('button', { name: 'Turn on' }))
    await screen.findByText(/On for this device/)

    await router.navigate('/me')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, sign out' }))
    await waitFor(() => expect(phone.unsubscribe).toHaveBeenCalled())

    save.mockClear()
    await userEvent.click(await screen.findByRole('link', { name: /sign in/i }))
    await userEvent.click(await screen.findByRole('button', { name: /Continue/ }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
  })

  it('stay put off once declined', async () => {
    browser()
    await server()
    renderAt('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Not now' }))
    expect(screen.queryByText('Get notified on your phone')).not.toBeInTheDocument()
    expect(localStorage.getItem('push-later')).toBe('yes')
  })

  it('explain how to unblock them', async () => {
    const phone = browser()
    phone.permission.permission = 'denied'
    await server()
    renderAt('/notifications')
    expect(await screen.findByText(/Blocked/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Turn on' })).not.toBeInTheDocument()
  })

  it('are not offered without a server', async () => {
    browser()
    renderAt('/notifications')
    await screen.findByRole('checkbox', { name: 'Updates on your orders' })
    expect(screen.queryByText('Phone notifications')).not.toBeInTheDocument()
  })
})
