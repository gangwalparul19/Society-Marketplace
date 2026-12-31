import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App, routes } from '../App'
import { appConfig } from '../config'

const renderAt = (path: string) => render(<App router={createMemoryRouter(routes, { initialEntries: [path] })} />)

const heading = (name: string) => screen.findByRole('heading', { name })

describe('Today', () => {
  // Must stay first: listings are cached after the first load.
  it('shows a loading state and then the sample listings', async () => {
    renderAt('/')
    expect(screen.getByRole('status', { name: 'Loading listings' })).toBeInTheDocument()

    expect(await heading('Veg thali lunch')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Closing soon' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Available now' })).toBeInTheDocument()
    expect(screen.getByText(/sample listings/i)).toBeInTheDocument()
    expect(screen.getByText(/not run by the builder or the society/i)).toBeInTheDocument()
  })

  it('leaves sold-out items out', async () => {
    renderAt('/')
    await heading('Veg thali lunch')
    expect(screen.queryByRole('heading', { name: 'Puran poli, pack of 4' })).not.toBeInTheDocument()
  })

  it('opens a category from its tile', async () => {
    renderAt('/')
    await heading('Veg thali lunch')
    const tiles = screen.getByRole('navigation', { name: 'Categories' })

    await userEvent.click(within(tiles).getByRole('link', { name: /services/i }))

    expect(await heading('Mehendi for functions')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Veg thali lunch' })).not.toBeInTheDocument()
  })
})

describe('Stories', () => {
  it('flips through a shop’s items and links to the one on screen', async () => {
    renderAt('/')
    await userEvent.click(await screen.findByRole('button', { name: 'See what Sunday Tiffin Kitchen has today' }))
    const viewer = screen.getByRole('dialog', { name: 'Today at Sunday Tiffin Kitchen' })
    const link = () => within(viewer).getByRole('link', { name: 'View and order' })
    expect(link()).toHaveAttribute('href', '/listing/veg-thali')
    await userEvent.click(within(viewer).getByRole('button', { name: 'Next' }))
    expect(link()).toHaveAttribute('href', '/listing/chicken-biryani')
    await userEvent.click(within(viewer).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'Today at Sunday Tiffin Kitchen' })).not.toBeInTheDocument()
    expect(localStorage.getItem('seen-stories')).toContain('chicken-biryani')
  })
})

describe('Search', () => {
  it('filters as you type and can be cleared', async () => {
    renderAt('/search')
    await heading('Veg thali lunch')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search listings' }), 'biryani')
    expect(screen.getByRole('heading', { name: 'Chicken dum biryani' })).toBeInTheDocument()
    expect(screen.getByText('1 listing')).toBeInTheDocument()

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search listings' }), ' zzz')
    expect(screen.getByRole('heading', { name: 'Nothing found' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }))
    expect(screen.getByRole('heading', { name: 'Veg thali lunch' })).toBeInTheDocument()
  })

  it('can show vegetarian food only', async () => {
    renderAt('/search')
    await heading('Chicken dum biryani')

    await userEvent.click(screen.getByRole('button', { name: 'Veg food only' }))
    expect(screen.getByRole('heading', { name: 'Veg thali lunch' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Chicken dum biryani' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'City bicycle with basket' })).not.toBeInTheDocument()

    // Nothing but food can be vegetarian, so another category drops the filter.
    const filters = screen.getByRole('list', { name: 'Filter by category' })
    await userEvent.click(within(filters).getByRole('button', { name: 'Services' }))
    expect(screen.queryByRole('button', { name: 'Veg food only' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mehendi for functions' })).toBeInTheDocument()
  })
})

describe('Listing', () => {
  it('asks a guest to sign in before showing any number', async () => {
    const { container } = renderAt('/listing/veg-thali')
    await heading('Veg thali lunch')
    // Shown beside the title and again on the order bar.
    expect(screen.getAllByText('₹120')).toHaveLength(2)
    expect(screen.getByText('Sunday Tiffin Kitchen')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Order on WhatsApp' }))

    const sheet = screen.getByRole('dialog', { name: 'Sign in to contact the seller' })
    expect(within(sheet).getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/sign-in?next=%2Flisting%2Fveg-thali',
    )
    expect(container.textContent).not.toMatch(/\d{5}\s?\d{5}/)
  })

  it('shares a listing to WhatsApp or by copying its link', async () => {
    const user = userEvent.setup()
    renderAt('/listing/veg-thali')
    await heading('Veg thali lunch')

    await user.click(screen.getByRole('button', { name: 'Share' }))
    const sheet = screen.getByRole('dialog', { name: 'Share' })
    const link = `${location.origin}/listing/veg-thali`
    const whatsapp = within(sheet).getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href')!
    expect(whatsapp.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(whatsapp)).toContain(
      `Veg thali lunch, ₹120 per plate, from Sunday Tiffin Kitchen (Tower B)\n${link}`,
    )

    await user.click(within(sheet).getByRole('button', { name: 'Copy link' }))
    expect(await navigator.clipboard.readText()).toBe(link)
    expect(screen.getByText('Link copied')).toBeInTheDocument()
  })

  it('keeps an error in sight while the sheet stays open', async () => {
    const user = userEvent.setup()
    renderAt('/listing/veg-thali')
    await heading('Veg thali lunch')
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('blocked'))

    await user.click(screen.getByRole('button', { name: 'Share' }))
    const sheet = screen.getByRole('dialog', { name: 'Share' })
    await user.click(within(sheet).getByRole('button', { name: 'Copy link' }))

    expect(await within(sheet).findByRole('alert')).toHaveTextContent("Couldn't copy")
  })

  it('says whether food is veg and how it reaches you', async () => {
    renderAt('/listing/chicken-biryani')
    await heading('Chicken dum biryani')
    expect(screen.getByText('Non-veg')).toBeInTheDocument()
    expect(screen.getByText('Pickup or delivery')).toBeInTheDocument()
  })

  it.each(['/listing/veg-thali', '/shop/tiffin'])('says the data is made up on %s', async (path) => {
    renderAt(path)
    expect(await screen.findByText(/these sellers and prices are made up/i)).toBeInTheDocument()
  })

  it('does not take orders when sold out', async () => {
    renderAt('/listing/puran-poli')
    await heading('Puran poli, pack of 4')
    expect(screen.getByRole('button', { name: 'Not taking orders' })).toBeDisabled()
  })

  it('explains when a listing does not exist', async () => {
    renderAt('/listing/nope')
    expect(await heading('This listing is gone')).toBeInTheDocument()
  })
})

describe('Following', () => {
  it('lists the posts of sellers you follow', async () => {
    renderAt('/following')
    expect(screen.getByRole('heading', { name: "You don't follow anyone yet" })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Follow Little Oven Bakes' }))

    expect(screen.getByText('Following Little Oven Bakes')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Follow Little Oven Bakes' })).toHaveAttribute('aria-pressed', 'true')
    expect(await heading('Eggless chocolate truffle cake')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Veg thali lunch' })).not.toBeInTheDocument()
  })
})

describe('Shop', () => {
  it('shows one seller’s listings and can be shared', async () => {
    renderAt('/shop/oven')
    expect(screen.getByRole('heading', { level: 1, name: 'Little Oven Bakes' })).toBeInTheDocument()
    expect(await heading('Eggless chocolate truffle cake')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Veg thali lunch' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Share shop' }))
    const sheet = screen.getByRole('dialog', { name: 'Share' })
    expect(sheet).toHaveTextContent(`${location.origin}/shop/oven`)
  })

  it('is reached from a listing', async () => {
    renderAt('/listing/veg-thali')
    await heading('Veg thali lunch')
    expect(screen.getByRole('link', { name: /Sunday Tiffin Kitchen/ })).toHaveAttribute('href', '/shop/tiffin')
  })

  it('explains when a shop does not exist', () => {
    renderAt('/shop/nope')
    expect(screen.getByRole('heading', { name: "This shop isn't here" })).toBeInTheDocument()
  })
})

describe('Me and sign-in', () => {
  it('links to support by email and WhatsApp', () => {
    renderAt('/me')
    expect(screen.getByRole('link', { name: /email us/i })).toHaveAttribute('href', `mailto:${appConfig.support.email}`)
    expect(screen.getByRole('link', { name: /whatsapp us/i })).toHaveAttribute(
      'href',
      `https://wa.me/${appConfig.support.whatsapp.replace(/\D/g, '')}`,
    )
  })

  it.each(['/me', '/sign-in'])('credits the developer on %s', (path) => {
    renderAt(path)
    expect(screen.getByText(/designed and developed by/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: appConfig.developer.name })).toHaveAttribute(
      'href',
      appConfig.developer.url,
    )
  })

  it('names the grievance officer and how to write to them', () => {
    const { name, email } = appConfig.grievanceOfficer
    renderAt('/me')
    const link = screen.getByRole('link', { name: /grievance officer/i })
    expect(link).toHaveTextContent(name)
    expect(link).toHaveAttribute('href', `mailto:${email}?subject=Complaint`)
  })

  it.each(['/terms', '/privacy'])('names the grievance officer on %s', (path) => {
    renderAt(path)
    expect(screen.getByText(new RegExp(`grievance officer.*${appConfig.grievanceOfficer.name}`, 'i'))).toBeInTheDocument()
  })

  it('switches to the dark theme', async () => {
    renderAt('/me')
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
  })
})
