// The home page before anyone has posted, as on the live site once the demo shops are removed.
import { render, screen } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App, routes } from '../App'

vi.mock('../data/previewMarket', async (importOriginal) => {
  const real = await importOriginal<typeof import('../data/previewMarket')>()
  return {
    ...real,
    createPreviewMarket: () => ({ ...real.createPreviewMarket(), catalogue: async () => ({ sellers: [], listings: [] }) }),
  }
})

describe('an empty marketplace', () => {
  it('says shops are opening soon and offers the two ways to help, without a demo banner', async () => {
    render(<App router={createMemoryRouter(routes, { initialEntries: ['/'] })} />)
    expect(await screen.findByRole('heading', { name: 'Shops are opening soon' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open your shop' })).toHaveAttribute('href', '/post')
    expect(screen.getByRole('button', { name: 'Share the app' })).toBeInTheDocument()
    expect(screen.queryByText(/looking at demo shops/i)).not.toBeInTheDocument()
  })
})
