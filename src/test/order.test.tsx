import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { App, routes } from '../App'

const renderAt = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<App router={router} />)
  return router
}

const signUp = () => {
  localStorage.setItem('preview-signed-in', 'yes')
  localStorage.setItem('preview-profile', JSON.stringify({ displayName: 'Asha' }))
}

const click = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }))

describe('ordering', () => {
  it('asks a guest to sign in first', async () => {
    renderAt('/listing/veg-thali')
    await click('Order now')
    const sheet = screen.getByRole('dialog', { name: 'Sign in to order' })
    expect(within(sheet).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in?next=%2Flisting%2Fveg-thali')
  })

  it('places an order, takes it from the stock and lets the buyer cancel', async () => {
    signUp()
    const router = renderAt('/listing/veg-thali')
    await screen.findByRole('link', { name: /Your account/ })
    await click('Order now')
    const sheet = screen.getByRole('dialog', { name: 'Place your order' })
    const form = within(sheet)

    await userEvent.click(form.getByRole('button', { name: 'One more' }))
    await userEvent.click(form.getByRole('button', { name: 'Deliver to me' }))
    await userEvent.click(form.getByRole('button', { name: 'Place order' }))
    expect(form.getByRole('alert')).toHaveTextContent('Say where to deliver it')
    await userEvent.type(form.getByRole('textbox', { name: 'Deliver to' }), 'Tower C 301')
    await userEvent.type(form.getByLabelText(/Your WhatsApp number/), '12345')
    await userEvent.click(form.getByRole('button', { name: 'Place order' }))
    expect(form.getByRole('alert')).toHaveTextContent('10-digit mobile number')
    await userEvent.clear(form.getByLabelText(/Your WhatsApp number/))
    await userEvent.type(form.getByLabelText(/Your WhatsApp number/), '98765 43210')
    await userEvent.click(form.getByRole('button', { name: 'Place order' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'My orders' })).toBeInTheDocument()
    expect(await screen.findByText('2 × Veg thali lunch')).toBeInTheDocument()
    expect(screen.getByText('₹240')).toBeInTheDocument()
    expect(screen.getByText('Waiting')).toBeInTheDocument()
    expect(screen.getByText(/Deliver to Tower C 301/)).toBeInTheDocument()

    await router.navigate('/listing/veg-thali')
    expect(await screen.findByText('4 left')).toBeInTheDocument()

    await router.navigate('/orders')
    await click('Cancel order')
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }))
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()

    await router.navigate('/listing/veg-thali')
    expect(await screen.findByText('6 left')).toBeInTheDocument()
  }, 20_000)

  it('keeps things priced by message on WhatsApp', async () => {
    renderAt('/listing/truffle-cake')
    expect(await screen.findByRole('button', { name: 'Message on WhatsApp' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Order now' })).not.toBeInTheDocument()
  })
})
