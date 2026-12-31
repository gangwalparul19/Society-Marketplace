import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App, routes } from '../App'
import { market, notifications } from '../data/repository'
import type { AppNotification, NotificationSignal } from '../data/types'

const renderAt = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<App router={router} />)
  return router
}

const signIn = () => {
  localStorage.setItem('preview-signed-in', 'yes')
  localStorage.setItem('preview-profile', JSON.stringify({ displayName: 'Asha' }))
}

const stored = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null')

const news = (id: number, over: Partial<AppNotification> = {}): AppNotification => ({
  id,
  kind: 'shop_order',
  title: 'New order from Bina',
  body: '2 × Veg thali',
  link: '/dashboard',
  createdAt: new Date().toISOString(),
  read: false,
  ...over,
})

/** Stands in for the server's stream: returns the way to send what it would. */
async function connection() {
  let send: (signal: NotificationSignal) => void = () => {}
  const stop = vi.fn()
  const watch = vi.spyOn(await market(), 'watchNotifications').mockImplementation((onSignal) => {
    send = onSignal
    return stop
  })
  return { watch, stop, send: (signal: NotificationSignal) => act(() => send(signal)) }
}

const bell = (name = 'Notifications') => screen.findByRole('link', { name })

describe('notifications', () => {
  it('are only for people who have signed in', async () => {
    const { watch } = await connection()
    const router = renderAt('/notifications')
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
    expect(screen.queryByRole('link', { name: /^Notifications/ })).not.toBeInTheDocument()
    expect(watch).not.toHaveBeenCalled()
  })

  it('announce what arrives while the app is open, and count it on the bell', async () => {
    signIn()
    localStorage.setItem('preview-notifications', JSON.stringify([news(1, { title: 'Old news' })]))
    const live = await connection()
    renderAt('/')

    await bell('Notifications, 1 unread')
    await waitFor(() => expect(live.watch).toHaveBeenCalledTimes(1))
    // What was already waiting is not announced again.
    expect(screen.queryByText('Old news')).not.toBeInTheDocument()

    localStorage.setItem('preview-notifications', JSON.stringify([news(2), news(1, { title: 'Old news' })]))
    await live.send({ latest: 2, unread: 2 })
    expect(await screen.findByText('New order from Bina')).toBeInTheDocument()
    await bell('Notifications, 2 unread')

    // Read on another phone.
    localStorage.setItem('preview-notifications', JSON.stringify([news(2, { read: true }), news(1, { read: true })]))
    await live.send({ latest: 2, unread: 0 })
    await bell()
  })

  it('put a new order on the open dashboard without a reload', async () => {
    signIn()
    const live = await connection()
    renderAt('/post')
    await userEvent.click(await screen.findByRole('button', { name: 'Try a demo shop' }))
    await screen.findByText(/2 orders are waiting/)
    await waitFor(() => expect(notifications.peek()).toEqual([]))

    const orders = stored('preview-orders') as { id: string; status: string }[]
    localStorage.setItem('preview-orders', JSON.stringify([{ ...orders[0], id: 'mine-new', status: 'requested' }, ...orders]))
    localStorage.setItem('preview-notifications', JSON.stringify([news(1)]))
    await live.send({ latest: 1, unread: 1 })

    expect(await screen.findByText(/3 orders are waiting/)).toBeInTheDocument()
  }, 20_000)

  it('are listed, marked as read once seen, and lead to what they are about', async () => {
    signIn()
    localStorage.setItem('preview-notifications', JSON.stringify([news(1, { link: '/orders', title: 'Kitchen accepted your order' })]))
    const router = renderAt('/notifications')

    const list = await screen.findByRole('list', { name: 'Notifications' })
    expect(within(list).getByText('2 × Veg thali')).toBeInTheDocument()
    await waitFor(() => expect(stored('preview-notifications')).toMatchObject([{ read: true }]))
    await bell()
    // Still picked out for this visit.
    expect(within(list).getByText('New:')).toBeInTheDocument()

    await userEvent.click(within(list).getByRole('link', { name: /Kitchen accepted your order/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/orders'))
  })

  it('follow what the person chooses to hear about', async () => {
    signIn()
    renderAt('/notifications')

    const posts = await screen.findByRole('checkbox', { name: 'New posts from shops you follow' })
    expect(posts).toBeChecked()
    // Only sellers are asked about orders for a shop.
    expect(screen.queryByRole('checkbox', { name: 'Orders for your shop' })).not.toBeInTheDocument()
    await userEvent.click(posts)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Updates on your orders' }))

    await waitFor(() =>
      expect(stored('preview-notification-preferences')).toEqual({ newPosts: false, myOrders: false, shopOrders: true }),
    )
    expect(posts).not.toBeChecked()
  })

  it('are told of the admin’s decision', async () => {
    signIn()
    localStorage.setItem(
      'preview-shop',
      JSON.stringify({ id: 'my-shop', shopName: 'Asha', tower: 'C', about: 'Food', flat: '1', whatsapp: '+919876543210', status: 'pending', code: 'A' }),
    )
    renderAt('/admin')
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }))
    await bell('Notifications, 1 unread')
    expect(stored('preview-notifications')).toMatchObject([{ title: 'Your shop is approved', link: '/dashboard' }])
  })
})

describe('follows and the account', () => {
  it('adds what was followed before signing in, keeps the account’s list, and clears it on sign-out', async () => {
    localStorage.setItem('follows', JSON.stringify(['numbers']))
    signIn()
    const router = renderAt('/following')
    await waitFor(() => expect(stored('preview-follows')).toEqual(['numbers']))

    await userEvent.click(await screen.findByRole('button', { name: 'Follow Little Oven Bakes' }))
    await waitFor(() => expect(stored('preview-follows')).toHaveLength(2))
    await userEvent.click(screen.getByRole('button', { name: 'Follow Little Oven Bakes' }))
    await waitFor(() => expect(stored('preview-follows')).toEqual(['numbers']))

    await act(() => router.navigate('/me'))
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, sign out' }))
    await waitFor(() => expect(stored('follows')).toEqual([]))
    // The account still has it for next time.
    expect(stored('preview-follows')).toEqual(['numbers'])
  })

  it('takes the account’s list on a phone that was already in step', async () => {
    signIn()
    localStorage.setItem('follows-owned', JSON.stringify(['yes']))
    // Unfollowed on another phone since this one last looked.
    localStorage.setItem('follows', JSON.stringify(['numbers']))
    renderAt('/following')
    await waitFor(() => expect(stored('follows')).toEqual([]))
    expect(stored('preview-follows')).toBeNull()
  })

  it('leaves a signed-out visitor’s follows on the device', async () => {
    renderAt('/following')
    await userEvent.click(await screen.findByRole('button', { name: 'Follow Little Oven Bakes' }))
    expect(stored('follows')).toHaveLength(1)
    expect(stored('preview-follows')).toBeNull()
  })
})
