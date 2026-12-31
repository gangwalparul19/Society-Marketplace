import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App, routes } from '../App'

// jsdom cannot redraw pictures; the real thing is checked in the browser tests.
vi.mock('../lib/photos', async (original) => ({
  ...(await original<typeof import('../lib/photos')>()),
  preparePhoto: async (file: File) => ({
    full: new Blob([`full ${file.name}`], { type: 'image/jpeg' }),
    thumb: new Blob([`thumb ${file.name}`], { type: 'image/jpeg' }),
  }),
}))

const renderAt = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<App router={router} />)
  return router
}

const click = async (name: string | RegExp, role: 'button' | 'link' = 'button') =>
  userEvent.click(await screen.findByRole(role, { name }))

const fill = async (label: string | RegExp, value: string) => {
  const field = await screen.findByLabelText(label)
  await userEvent.clear(field)
  await userEvent.type(field, value)
}

const photo = (name: string) => new File([name], name, { type: 'image/jpeg' })

beforeEach(() => {
  localStorage.setItem('preview-signed-in', 'yes')
  localStorage.setItem('preview-profile', JSON.stringify({ displayName: 'Asha' }))
})

/** A stat tile's figure, such as the one beside "To collect". */
const figure = (label: string) =>
  within(screen.getByRole('list', { name: 'Sales at a glance' })).getByText(label).previousSibling?.textContent

describe('becoming a seller', () => {
  it('applies, is approved and then posts a dish with several photos', async () => {
    const router = renderAt('/post')

    await click('Send for approval')
    expect(screen.getByRole('alert')).toHaveTextContent('Give your shop a name')

    await fill('Shop name', 'Asha’s Kitchen')
    await fill('Tower', 'Tower C')
    await fill('Flat number', '704')
    await fill('WhatsApp number', '98765 43210')
    await fill('What do you sell?', 'Weekend lunches')
    await click('Send for approval')
    expect(await screen.findByRole('heading', { name: /waiting for approval/ })).toBeInTheDocument()

    // The middle tab is still for posting, and posting is not open yet.
    await act(() => router.navigate('/post/new'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/post'))
    expect(await screen.findByRole('heading', { name: /waiting for approval/ })).toBeInTheDocument()

    await click('Preview: approve it yourself', 'link')
    expect(await screen.findByText('704', { exact: false })).toBeInTheDocument()
    await click('Approve')
    expect(await screen.findByRole('heading', { name: 'No one is waiting' })).toBeInTheDocument()
    expect((await screen.findAllByRole('link', { name: 'My shop' })).length).toBeGreaterThan(0)

    await router.navigate('/post')
    expect(await screen.findByRole('heading', { level: 1, name: 'Asha’s Kitchen' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'No orders yet' })).toBeInTheDocument()
    await click('New listing', 'link')

    await click('Post listing')
    expect(screen.getByRole('alert')).toHaveTextContent('Add at least one photo')
    await userEvent.upload(await screen.findByLabelText('Add photos'), [photo('a.jpg'), photo('b.jpg'), photo('c.jpg')])
    expect(await screen.findByRole('img', { name: 'Photo 3' })).toBeInTheDocument()

    // The second photo becomes the cover, and the third is dropped.
    const second = screen.getByRole('img', { name: 'Photo 2' }).getAttribute('src')
    await click('Move photo 2 earlier')
    await click('Remove photo 3')
    expect(screen.getByRole('img', { name: 'Photo 1' })).toHaveAttribute('src', second)

    await fill('Name', 'Paneer paratha')
    await fill('Rupees', '90')
    await click('Post listing')
    expect(screen.getByRole('alert')).toHaveTextContent('veg, egg or non-veg')
    await click('Veg')
    await click('Pickup')
    await click('Post listing')

    expect(await screen.findByRole('heading', { level: 1, name: 'Paneer paratha' })).toBeInTheDocument()
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Paneer paratha, photo 2' })).toBeInTheDocument()
    // Your own listing is edited, not ordered, and is not labelled as made up.
    expect(screen.getByRole('link', { name: 'Edit listing' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Order now' })).not.toBeInTheDocument()
    expect(screen.queryByText(/are made up/)).not.toBeInTheDocument()

    await router.navigate('/')
    expect(await screen.findByRole('heading', { name: 'Paneer paratha' })).toBeInTheDocument()
  }, 20_000)

  it('can allow at most five photos', async () => {
    localStorage.setItem(
      'preview-shop',
      JSON.stringify({ id: 'my-shop', shopName: 'Asha', tower: 'C', about: 'Food', flat: '1', whatsapp: '+919876543210', status: 'approved', code: 'A' }),
    )
    renderAt('/post/new')
    await userEvent.upload(
      await screen.findByLabelText('Add photos'),
      [1, 2, 3, 4, 5, 6].map((number) => photo(`${number}.jpg`)),
    )
    expect(await screen.findByRole('img', { name: 'Photo 5' })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Photo 6' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Add photos')).not.toBeInTheDocument()
  })
})

describe('the dashboard', () => {
  const openDemo = async () => {
    const router = renderAt('/post')
    await click('Try a demo shop')
    await screen.findByRole('heading', { level: 1, name: 'Demo Kitchen' })
    await screen.findByRole('list', { name: 'Sales at a glance' })
    // The listings arrive a moment after the orders.
    await screen.findByRole('button', { name: 'My listings (3)' })
    return router
  }

  it('shows orders and sales, and moves an order along', async () => {
    await openDemo()
    expect(screen.getByText(/2 orders are waiting/)).toBeInTheDocument()
    expect(screen.getByText('Demo shop: these orders are made up.')).toBeInTheDocument()
    expect(figure('Enquiries, 7 days')).toBe('14')
    // Today's accepted order: 3 thalis at ₹150. Requests are not sales yet.
    expect(figure('Sales today')).toBe('₹450')

    const orders = () => within(screen.getByRole('list', { name: 'Orders' }))
    expect(orders().getByText('2 × Special thali')).toBeInTheDocument()
    await userEvent.click(orders().getAllByRole('button', { name: 'Accept' })[0])
    expect(await screen.findByText('Order accepted')).toBeInTheDocument()
    expect(figure('Sales today')).toBe('₹750')

    await click('Accepted')
    const before = figure('To collect')
    await userEvent.click(orders().getAllByRole('button', { name: 'Mark paid' })[0])
    expect(await screen.findByText('Marked as paid')).toBeInTheDocument()
    expect(figure('To collect')).not.toBe(before)

    await userEvent.click(orders().getAllByRole('button', { name: 'Mark done' })[0])
    expect(await screen.findByText('Marked as done')).toBeInTheDocument()
  }, 20_000)

  it('asks before declining an order', async () => {
    await openDemo()
    await userEvent.click(screen.getAllByRole('button', { name: 'Decline' })[0])
    const sheet = screen.getByRole('dialog', { name: 'Decline this order?' })
    await userEvent.click(within(sheet).getByRole('button', { name: 'Yes, decline' }))
    expect(await screen.findByText('Order declined')).toBeInTheDocument()
    expect(screen.getByText(/1 order is waiting/)).toBeInTheDocument()
  }, 20_000)

  it('marks a listing sold out, restocks it and deletes it', async () => {
    const router = await openDemo()
    await click(/My listings/)
    const listings = () => within(screen.getByRole('list', { name: 'My listings' }))

    await userEvent.click(listings().getAllByRole('button', { name: 'Sold out' })[0])
    expect(await screen.findByText('Marked sold out')).toBeInTheDocument()
    await userEvent.click(listings().getByRole('button', { name: 'Available again' }))
    expect(await screen.findByText('Available again', { selector: 'p' })).toBeInTheDocument()

    // Nothing left of this one, so it needs a new count.
    await userEvent.click(listings().getByRole('link', { name: 'Restock' }))
    await fill(/How many do you have/, '5')
    await click('Save changes')
    expect(await screen.findByText('5 left')).toBeInTheDocument()
    expect(screen.queryByText('Sold out')).not.toBeInTheDocument()

    await router.navigate('/dashboard')
    await click(/My listings/)
    await click('Delete Special thali')
    const sheet = screen.getByRole('dialog', { name: 'Delete this listing?' })
    await userEvent.click(within(sheet).getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByText('Listing deleted')).toBeInTheDocument()
    expect(listings().queryByText('Special thali')).not.toBeInTheDocument()
  }, 20_000)

  it('is only for approved sellers', async () => {
    renderAt('/dashboard')
    expect(await screen.findByRole('heading', { name: 'Apply to open your shop' })).toBeInTheDocument()
  })
})
