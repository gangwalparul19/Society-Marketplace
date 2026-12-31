import { Heart, House, MapPin, Plus, Search, ShoppingBag, Store, UserRound } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { appConfig } from '../config'
import { myShop } from '../data/repository'
import { signInPath } from '../lib/auth/next'
import { useDesktop } from '../lib/hooks'
import { applyTheme, getThemeChoice } from '../lib/theme'
import { useAuth } from './auth-context'
import { LiveNotifications, NotificationBell } from './Notifications'
import { PushPrompt } from './PushControls'
import { SiteFooter } from './SiteFooter'

/** The middle tab is for selling: posting at first, the dashboard once the shop is approved. */
const tabsFor = (selling: boolean) => [
  { to: '/', label: 'Today', icon: House, centre: false },
  { to: '/search', label: 'Search', icon: Search, centre: false },
  selling
    ? { to: '/dashboard', label: 'My shop', icon: Store, centre: true }
    : { to: '/post', label: 'Post', icon: Plus, centre: true },
  { to: '/following', label: 'Following', icon: Heart, centre: false },
  { to: '/me', label: 'Me', icon: UserRound, centre: false },
]

/** The header's right corner: sign in, or your initial once you have. */
function AccountButton({ returnTo }: { returnTo: string }) {
  const { status, profile } = useAuth()

  if (status === 'loading') return <span aria-hidden="true" className="skeleton h-10 w-[4.75rem] shrink-0 rounded-xl" />

  if (profile) {
    return (
      <Link
        to="/me"
        viewTransition
        aria-label={`Your account, ${profile.displayName}`}
        className="logo pop grid size-11 shrink-0 place-items-center rounded-full text-base font-bold"
      >
        {[...profile.displayName][0].toUpperCase()}
      </Link>
    )
  }

  return (
    <Link to={signInPath(returnTo)} viewTransition className="btn btn-outline min-h-10 shrink-0 px-4">
      {status === 'needsProfile' ? 'Finish sign-up' : 'Sign in'}
    </Link>
  )
}

function Brand() {
  return (
    <Link to="/" viewTransition className="group flex min-h-11 min-w-0 items-center gap-2.5">
      <span className="logo grid size-10 shrink-0 place-items-center rounded-xl transition-transform duration-500 group-hover:-rotate-6">
        <Store className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[17px] font-bold tracking-tight">{appConfig.appName}</span>
        <span className="text-muted flex items-center gap-0.5 text-[11px] font-medium">
          <MapPin className="text-brand size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{appConfig.societyName}</span>
        </span>
      </span>
    </Link>
  )
}

/** Laptops search from the header, as on any shopping website. */
function HeaderSearch() {
  const navigate = useNavigate()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = String(new FormData(event.currentTarget).get('q') ?? '').trim()
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search', { viewTransition: true })
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className="bg-raised focus-within:border-brand focus-within:bg-surface focus-within:ring-brand/15 flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-transparent px-3.5 transition-colors focus-within:ring-4"
    >
      <Search className="text-muted size-4 shrink-0" aria-hidden="true" />
      <input
        type="search"
        name="q"
        aria-label="Search the marketplace"
        placeholder="Search home food, tuition, furniture…"
        className="min-h-11 w-full min-w-0 bg-transparent text-sm outline-none"
      />
    </form>
  )
}

function DesktopHeader({ selling, returnTo }: { selling: boolean; returnTo: string }) {
  const { pathname } = useLocation()
  const { status } = useAuth()
  const links = [
    { to: '/', label: 'Today', icon: House },
    { to: '/following', label: 'Following', icon: Heart },
    // Once signed in, the avatar leads to the account and this place goes to orders.
    status === 'signedIn' ? { to: '/orders', label: 'Orders', icon: ShoppingBag } : { to: '/me', label: 'Me', icon: UserRound },
  ]

  return (
    <header className="bg-surface border-line sticky top-0 z-30 border-b [view-transition-name:app-header]">
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center gap-6 px-8">
        <Brand />
        {/* The search and sign-in screens have their own box, or nothing to search for. */}
        <div className="flex min-w-0 flex-1 justify-center">
          {pathname !== '/search' && pathname !== '/sign-in' && (
            <div className="flex w-full max-w-md">
              <HeaderSearch />
            </div>
          )}
        </div>
        <nav aria-label="Main" className="flex shrink-0 gap-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              viewTransition
              className={({ isActive }) =>
                `flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors ${
                  isActive ? 'bg-brand-soft text-brand-ink' : 'text-muted hover:text-ink hover:bg-raised'
                }`
              }
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <Link to={selling ? '/dashboard' : '/post'} viewTransition className="btn btn-primary shrink-0">
          {selling ? <Store className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
          {selling ? 'My shop' : 'Sell'}
        </Link>
        <NotificationBell />
        {/* Those two screens have their own sign-in button. */}
        {pathname !== '/sign-in' && pathname !== '/me' && <AccountButton returnTo={returnTo} />}
      </div>
    </header>
  )
}

/** Phones and tablets: a slim top bar, with the tabs at the bottom under the thumb. */
function MobileHeader({ returnTo }: { returnTo: string }) {
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  return (
    <header
      className={`bg-page sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)] transition-[border-color,box-shadow] duration-300 [view-transition-name:app-header] ${
        scrolled ? 'border-line shadow-[var(--shadow-md)]' : 'border-transparent'
      } ${pathname.startsWith('/listing/') ? 'max-md:hidden' : ''}`}
    >
      <div className="flex h-16 items-center justify-between gap-3 px-4">
        <Brand />
        <div className="flex shrink-0 items-center gap-1">
          <NotificationBell />
          {pathname !== '/sign-in' && pathname !== '/me' && <AccountButton returnTo={returnTo} />}
        </div>
      </div>
    </header>
  )
}

function BottomTabs({ selling }: { selling: boolean }) {
  const { pathname } = useLocation()
  const tabs = tabsFor(selling)
  const activeTab = tabs.findIndex((tab) => tab.to === pathname)

  return (
    <nav
      aria-label="Main"
      className="bg-surface border-line fixed inset-x-3 bottom-[calc(0.6rem+env(safe-area-inset-bottom))] z-40 rounded-[1.5rem] border shadow-[var(--shadow-lg)] [view-transition-name:app-dock] md:mx-auto md:max-w-md"
    >
      <ul className="relative grid grid-cols-5 px-1">
        <li
          aria-hidden="true"
          className="slider pointer-events-none absolute top-2 left-1 flex w-[calc((100%-0.5rem)/5)] justify-center"
          style={{
            transform: `translateX(${Math.max(activeTab, 0) * 100}%)`,
            opacity: activeTab < 0 || tabs[activeTab].centre ? 0 : 1,
          }}
        >
          <span className="bg-brand-soft h-8 w-14 rounded-full" />
        </li>
        {tabs.map(({ to, label, icon: Icon, centre }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              viewTransition
              className={({ isActive }) =>
                `relative flex h-[4.25rem] flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold transition-colors ${
                  isActive ? 'text-brand-ink' : 'text-muted'
                }`
              }
            >
              {({ isActive }) =>
                centre ? (
                  <>
                    <span className="logo ring-page -mt-8 grid size-14 place-items-center rounded-full ring-[5px]">
                      <Icon
                        className={`size-7 transition-transform duration-500 ${isActive && to === '/post' ? 'rotate-90' : ''}`}
                        aria-hidden="true"
                      />
                    </span>
                    {label}
                  </>
                ) : (
                  <>
                    <span className="grid h-8 place-items-center">
                      <Icon className={`size-[21px] ${isActive ? 'pop stroke-[2.4]' : ''}`} aria-hidden="true" />
                    </span>
                    {label}
                  </>
                )
              }
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function AppShell() {
  const { pathname, search } = useLocation()
  const desktop = useDesktop()
  const { status } = useAuth()
  const shop = myShop.use(status === 'signedIn')
  const selling = status === 'signedIn' && shop.data?.status === 'approved'

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const follow = () => applyTheme(getThemeChoice())
    follow()
    media.addEventListener('change', follow)
    return () => media.removeEventListener('change', follow)
  }, [])

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollRestoration />
      <LiveNotifications />
      {desktop ? <DesktopHeader selling={selling} returnTo={pathname + search} /> : <MobileHeader returnTo={pathname + search} />}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:px-8 lg:pb-16">
        <PushPrompt />
        <Outlet />
      </main>

      {desktop && <SiteFooter selling={selling} />}
      {/* Listing pages have their own action bar at the bottom. */}
      {!desktop && !pathname.startsWith('/listing/') && <BottomTabs selling={selling} />}
    </div>
  )
}
