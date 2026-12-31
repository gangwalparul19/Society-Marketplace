// What a first-time visitor sees: demo shops called demos, the three steps, clear buttons,
// and where a new seller is in the sign-up.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { App, routes } from '../App'
import { appConfig } from '../config'
import type { AuthBackend } from '../lib/auth/backend'
import { createPreviewBackend } from '../lib/auth/previewBackend'

const renderAt = (path: string, loadAuth?: () => Promise<AuthBackend>) =>
  render(<App router={createMemoryRouter(routes, { initialEntries: [path] })} loadAuth={loadAuth} />)

/** The live site: the sample shops then stand for the demo shops in the database. */
const live = async () => Object.assign(createPreviewBackend(), { preview: false })

describe('a first visit', () => {
  it('says the shops are demos, and marks each one', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { name: 'Veg thali lunch' })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(/looking at demo shops/i)
    const card = screen.getByRole('heading', { name: 'Mango pickle, 500 g jar' }).closest('a')!
    expect(within(card).getByText('Demo')).toBeInTheDocument()
  })

  it('explains how the app works until it is closed', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { name: `How ${appConfig.appName} works` })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Hide how it works' }))
    expect(screen.queryByRole('heading', { name: `How ${appConfig.appName} works` })).not.toBeInTheDocument()
    expect(localStorage.getItem('how-it-works-hidden')).toBe('yes')
  })

  it('shows the "+" circle to sellers only', async () => {
    renderAt('/')
    await screen.findByRole('heading', { name: 'Veg thali lunch' })
    const shops = screen.getByRole('list', { name: 'Shops near you' })
    expect(within(shops).queryByRole('link')).not.toBeInTheDocument()
  })
})

describe('a demo listing on the live site', () => {
  it('says ordering is off instead of showing the order form', async () => {
    renderAt('/listing/veg-thali', live)
    await userEvent.click(await screen.findByRole('button', { name: 'Order now' }))
    expect(await screen.findByRole('heading', { name: 'This is a demo shop' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Place order' })).not.toBeInTheDocument()
    // The trust tiles do not call a made-up shop an approved resident.
    expect(screen.getByText('Demo shop')).toBeInTheDocument()
    expect(screen.queryByText('Approved resident')).not.toBeInTheDocument()
  })

  it('labels the WhatsApp button and lets anyone see the message', async () => {
    renderAt('/listing/veg-thali', live)
    const whatsapp = await screen.findByRole('button', { name: 'Message on WhatsApp' })
    expect(whatsapp).toHaveTextContent('WhatsApp')
    await userEvent.click(whatsapp)
    expect(await screen.findByRole('button', { name: 'Copy message' })).toBeInTheDocument()
  })
})

describe('applying to sell', () => {
  it('shows which step the applicant is on', async () => {
    localStorage.setItem('preview-signed-in', 'yes')
    localStorage.setItem('preview-profile', JSON.stringify({ displayName: 'Preview Neighbour' }))
    renderAt('/post')
    const steps = await screen.findByRole('list', { name: 'Steps to open your shop' })
    expect(within(steps).getByText('Apply').closest('li')).toHaveAttribute('aria-current', 'step')

    await userEvent.type(screen.getByLabelText('Shop name'), 'Asha Kitchen')
    await userEvent.type(screen.getByLabelText('Tower'), 'Tower B')
    await userEvent.type(screen.getByLabelText('Flat number'), '1204')
    await userEvent.type(screen.getByLabelText('WhatsApp number'), '98765 43210')
    await userEvent.type(screen.getByLabelText('What do you sell?'), 'Home food')
    await userEvent.click(screen.getByRole('button', { name: 'Send for approval' }))

    expect(await screen.findByRole('heading', { name: 'Asha Kitchen is waiting for approval' })).toBeInTheDocument()
    const after = screen.getByRole('list', { name: 'Steps to open your shop' })
    expect(within(after).getByText('Verify on WhatsApp').closest('li')).toHaveAttribute('aria-current', 'step')
  })
})
