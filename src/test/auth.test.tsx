import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App, routes } from '../App'
import type { AuthBackend } from '../lib/auth/backend'
import { safeNext } from '../lib/auth/next'
import { createPreviewBackend } from '../lib/auth/previewBackend'

const renderAt = (path: string, loadAuth?: () => Promise<AuthBackend>) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<App router={router} loadAuth={loadAuth} />)
  return router
}

const click = async (name: string | RegExp, role: 'button' | 'link' | 'checkbox' = 'button') =>
  userEvent.click(await screen.findByRole(role, { name }))

async function signUp() {
  await click('Continue with Google')
  await click('I am 18 or older', 'checkbox')
  await click(/I accept the/, 'checkbox')
  await click('Create account')
}

describe('signing in', () => {
  it('needs both consents before an account is created', async () => {
    renderAt('/sign-in')
    await click('Continue with Google')

    const create = await screen.findByRole('button', { name: 'Create account' })
    expect(create).toBeDisabled()
    await click('I am 18 or older', 'checkbox')
    expect(create).toBeDisabled()
    await click(/I accept the/, 'checkbox')
    expect(create).toBeEnabled()
    expect(localStorage.getItem('preview-profile')).toBeNull()
  })

  it('returns to the listing you came from and then offers the message', async () => {
    const router = renderAt('/listing/veg-thali')
    await screen.findByRole('heading', { name: 'Veg thali lunch' })
    await click('Message on WhatsApp')
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Sign in to contact the seller' })).getByRole('link', { name: 'Sign in' }),
    )

    await signUp()

    await screen.findByRole('heading', { name: 'Veg thali lunch' })
    expect(router.state.location.pathname).toBe('/listing/veg-thali')
    await click('Message on WhatsApp')
    const sheet = screen.getByRole('dialog', { name: 'Message Sunday Tiffin Kitchen' })
    expect(sheet).toHaveTextContent("I'm interested in Veg thali lunch (₹120 per plate)")

    // Back goes home, not to sign-in or to the same listing again.
    await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
    await click('Back')
    expect(router.state.location.pathname).toBe('/')
  })

  it('shows the account on the Me page, renames it and signs out', async () => {
    renderAt('/sign-in?next=%2Fme')
    await signUp()

    expect(await screen.findByText('Preview Neighbour')).toBeInTheDocument()
    await click('Edit name')
    const field = screen.getByRole('textbox', { name: 'Your name' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Asha')
    await click('Save')
    expect(await screen.findByText('Asha')).toBeInTheDocument()

    await click('Sign out')
    await click('Yes, sign out')
    expect(await screen.findByText("You're browsing as a guest")).toBeInTheDocument()

    // Signing in again does not ask for consent a second time.
    await click('Sign in', 'link')
    await click('Continue with Google')
    expect(await screen.findByText('Asha')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create account' })).not.toBeInTheDocument()
  })

  it('does not treat someone who has not consented as signed in', async () => {
    localStorage.setItem('preview-signed-in', 'yes')
    renderAt('/listing/veg-thali')
    await screen.findByRole('heading', { name: 'Veg thali lunch' })
    await screen.findByRole('link', { name: 'Finish sign-up' })
    await click('Message on WhatsApp')
    const sheet = screen.getByRole('dialog', { name: 'Sign in to contact the seller' })
    expect(within(sheet).getByRole('link', { name: 'Finish signing up' })).toBeInTheDocument()
  })

  it('keeps browsing possible and offers a retry when the server is down', async () => {
    localStorage.setItem('preview-signed-in', 'yes')
    const loadProfile = vi.fn().mockRejectedValueOnce(new Error('paused')).mockResolvedValue({ displayName: 'Asha' })
    const backend: AuthBackend = { ...createPreviewBackend(), loadProfile }
    const load = () => Promise.resolve(backend)
    renderAt('/me', load)

    expect(await screen.findByText("Can't reach sign-in")).toBeInTheDocument()
    await click('Try again')
    expect(await screen.findByText('Asha')).toBeInTheDocument()
  })

  it('comes back to a filtered search, filters and all', async () => {
    renderAt('/search?q=cake&type=food')
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/sign-in?next=%2Fsearch%3Fq%3Dcake%26type%3Dfood',
    )
  })

  it('offers a way out when a screen crashes, and keeps the tabs', async () => {
    localStorage.setItem('preview-signed-in', 'yes')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    // A profile with no name breaks the account card.
    const backend: AuthBackend = { ...createPreviewBackend(), loadProfile: async () => ({}) as never }
    renderAt('/me', () => Promise.resolve(backend))

    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getAllByRole('navigation', { name: 'Main' }).length).toBeGreaterThan(0)
    vi.restoreAllMocks()
  })

  it('says when Google did not finish', async () => {
    renderAt('/sign-in?error=access_denied')
    expect(await screen.findByRole('alert')).toHaveTextContent("Sign-in didn't finish")
  })

  it('only ever returns to a page inside the app', () => {
    expect(safeNext('/listing/veg-thali')).toBe('/listing/veg-thali')
    for (const hostile of ['https://evil.example', '//evil.example', '/\\evil.example', '/.//evil.example', 'javascript:alert(1)', '/sign-in', null]) {
      expect(safeNext(hostile), String(hostile)).toBe('/')
    }
  })
})
