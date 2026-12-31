import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App, routes } from '../App'

const renderAt = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<App router={router} />)
  return router
}

/** jsdom has no screen size, so say which media queries match. */
const onLaptop = () =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: query === '(min-width: 1024px)',
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  )

afterEach(() => {
  vi.restoreAllMocks()
})

describe('on a laptop', () => {
  it('gets a website header and footer instead of the bottom tabs', async () => {
    onLaptop()
    renderAt('/')
    const header = screen.getByRole('banner')
    expect(within(header).getByRole('searchbox', { name: 'Search the marketplace' })).toBeInTheDocument()
    expect(within(header).getByRole('link', { name: 'Sell' })).toHaveAttribute('href', '/post')
    // The one set of main links is the header's.
    expect(screen.getAllByRole('navigation', { name: 'Main' })).toHaveLength(1)
    expect(within(header).getByRole('navigation', { name: 'Main' })).toBeInTheDocument()

    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: 'Terms of use' })).toHaveAttribute('href', '/terms')
    expect(within(footer).getByRole('link', { name: /grievance officer/i })).toBeInTheDocument()
  })

  it('searches from the header', async () => {
    onLaptop()
    const router = renderAt('/')
    await screen.findByRole('heading', { name: 'Veg thali lunch' })

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search the marketplace' }), 'biryani{Enter}')

    expect(await screen.findByRole('heading', { name: 'Chicken dum biryani' })).toBeInTheDocument()
    expect(router.state.location.pathname + router.state.location.search).toBe('/search?q=biryani')
    // The search screen has its own box, so the header's steps aside.
    expect(screen.getAllByRole('searchbox')).toHaveLength(1)
  })

  it('jumps to a part of the terms from the side list', async () => {
    onLaptop()
    const router = renderAt('/terms')
    const contents = screen.getByRole('navigation', { name: 'On this page' })
    await userEvent.click(within(contents).getByRole('link', { name: 'Orders and payment' }))
    expect(router.state.location.hash).toBe('#orders-and-payment')
    expect(document.getElementById('orders-and-payment')).toBeInTheDocument()
  })
})

describe('on a phone', () => {
  it('keeps the bottom tabs and has no website footer', async () => {
    renderAt('/')
    await screen.findByRole('heading', { name: 'Veg thali lunch' })
    const tabs = screen.getByRole('navigation', { name: 'Main' })
    expect(within(tabs).getByRole('link', { name: 'Post' })).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })
})
