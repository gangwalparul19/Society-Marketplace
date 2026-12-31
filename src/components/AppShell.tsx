import { Heart, House, MapPin, Plus, Search, Store, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { appConfig } from '../config'
import { myShop } from '../data/repository'
import { signInPath } from '../lib/auth/next'
import { applyTheme, getThemeChoice } from '../lib/theme'
import { useAuth } from './auth-context'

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
        className="logo pop grid size-11 shrink-0 place-items-center rounded-full text-base font-extrabold"
      >
        {[...profile.displayName][0].toUpperCase()}
      </Link>
    )
  }

  return (
    <Link to={signInPath(returnTo)} viewTransition className="btn btn-dark min-h-10 shrink-0 px-4">
      {status === 'needsProfile' ? 'Finish sign-up' : 'Sign in'}
    </Link>
  )
}

export function AppShell() {
  const { pathname, search } = useLocation()
  // Listing pages put the picture at the top and their own action bar at the bottom on phones.
  const isListing = pathname.startsWith('/listing/')
  const { status } = useAuth()
  const shop = myShop.use(status === 'signedIn')
  const tabs = tabsFor(status === 'signedIn' && shop.data?.status === 'approved')
  const activeTab = tabs.findIndex((tab) => tab.to === pathname)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const follow = () => applyTheme(getThemeChoice())
    follow()
    media.addEventListener('change', follow)
    return () => media.removeEventListener('change', follow)
  }, [])

  return (
    <div className="min-h-dvh">
      <ScrollRestoration />
      <header
        className={`bg-page sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)] transition-[border-color,box-shadow] duration-300 [view-transition-name:app-header] ${
          scrolled ? 'border-line shadow-[var(--shadow-md)]' : 'border-transparent'
        } ${isListing ? 'max-md:hidden' : ''}`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/" viewTransition className="group flex min-h-11 min-w-0 items-center gap-2.5">
            <span className="logo grid size-10 shrink-0 place-items-center rounded-[0.9rem] transition-transform duration-500 group-hover:-rotate-12">
              <Store className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[17px] font-extrabold tracking-tight">{appConfig.appName}</span>
              <span className="text-muted flex items-center gap-0.5 text-[11px] font-semibold">
                <MapPin className="text-brand size-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{appConfig.societyName}</span>
              </span>
            </span>
          </Link>

          <nav aria-label="Main" className="bg-surface border-line hidden gap-1 rounded-2xl border p-1 md:flex">
            {tabs.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                viewTransition
                className={({ isActive }) =>
                  `relative flex min-h-10 items-center rounded-xl px-3.5 text-sm font-bold transition-colors ${
                    isActive ? 'text-page' : 'text-muted hover:text-ink hover:bg-raised'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {/* The shared name makes the dark pill slide between links. */}
                    {isActive && <span aria-hidden="true" className="bg-ink absolute inset-0 rounded-xl [view-transition-name:nav-pill]" />}
                    <span className="relative flex items-center gap-1.5">
                      <Icon className="size-4" aria-hidden="true" />
                      {label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Those two screens have their own sign-in button. */}
          {pathname !== '/sign-in' && pathname !== '/me' ? (
            <AccountButton returnTo={pathname + search} />
          ) : (
            <span className="hidden w-[4.75rem] md:block" />
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:pb-16">
        <Outlet />
      </main>

      {!isListing && (
        <nav
          aria-label="Main"
          className="bg-surface border-line fixed inset-x-3 bottom-[calc(0.6rem+env(safe-area-inset-bottom))] z-40 rounded-[1.5rem] border shadow-[var(--shadow-lg)] [view-transition-name:app-dock] md:hidden"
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
                    `relative flex h-[4.25rem] flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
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
                          <Icon className={`size-[21px] ${isActive ? 'pop stroke-[2.6]' : ''}`} aria-hidden="true" />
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
      )}
    </div>
  )
}
