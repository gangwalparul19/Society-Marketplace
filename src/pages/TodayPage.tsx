import { ArrowRight, Search, Share2, Store } from 'lucide-react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AffiliationNote, DemoBanner } from '../components/About'
import { EmptyState } from '../components/EmptyState'
import { HowItWorks } from '../components/HowItWorks'
import { ListingGrid, ListingGridSkeleton } from '../components/ListingCard'
import { ShareSheet } from '../components/ShareSheet'
import { Photo } from '../components/Photo'
import { Reveal } from '../components/Reveal'
import { Spotlight } from '../components/Spotlight'
import { StoryRail } from '../components/Stories'
import { appConfig } from '../config'
import { categories } from '../data/categories'
import { useCatalogue } from '../data/repository'
import { useNow } from '../lib/clock'
import { useDocumentTitle } from '../lib/hooks'
import { isClosingSoon, isOpen } from '../lib/listings'
import { usePauseOffscreen, useReducedMotion } from '../lib/motion'
import { appShare } from '../lib/share'

function greeting(now: Date) {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  return hour < 17 ? 'Good afternoon' : 'Good evening'
}

const wants = ['biryani', 'maths tuition', 'a birthday cake', 'mehendi', 'a study table']

/** Cycles through things people look for, so the search box suggests itself. */
function RotatingWant() {
  const reduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (reduced) return
    const timer = setInterval(() => setIndex((current) => (current + 1) % wants.length), 2400)
    return () => clearInterval(timer)
  }, [reduced])
  return (
    <span key={index} className="word-in text-ink font-semibold">
      {wants[index]}
    </span>
  )
}

function SectionTitle({ title, note, live, children }: { title: string; note: string; live?: boolean; children?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="display flex items-center gap-2.5 text-[1.2rem] lg:text-[1.35rem]">
          {live && <span className="live-dot" aria-hidden="true" />}
          {title}
        </h2>
        <p className="text-muted mt-0.5 text-xs">{note}</p>
      </div>
      {children}
    </div>
  )
}

export function TodayPage() {
  useDocumentTitle()
  const { listings, sellers, failed, retry } = useCatalogue()
  const now = useNow(listings)

  const open = listings?.filter((listing) => isOpen(listing, now)) ?? []
  const closingSoon = open
    .filter((listing) => isClosingSoon(listing, now))
    .sort((a, b) => a.closesAt!.localeCompare(b.closesAt!))
  const rest = open.filter((listing) => !isClosingSoon(listing, now))
  // Once loaded with nothing closing, the banner takes the whole width on laptops.
  const spotlight = !listings || closingSoon.length > 0
  const demo = sellers.some((seller) => seller.sample)

  return (
    <div className="space-y-10 pt-3 lg:space-y-12 lg:pt-8">
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:gap-8">
        <section
          className={`enter lg:tint-panel lg:order-1 lg:flex lg:flex-col lg:justify-center lg:rounded-3xl lg:p-10 ${
            spotlight ? 'lg:col-span-5' : 'lg:col-span-12'
          }`}
        >
          <p className="eyebrow">{greeting(now)}, neighbour</p>
          <h1 className="display mt-2 text-[1.9rem] sm:text-4xl lg:text-[2.75rem]">
            Buy from your{' '}
            <span className="from-brand to-accent dark:from-brand-ink dark:to-brand-ink bg-linear-to-r bg-clip-text text-transparent">
              neighbours
            </span>
          </h1>
          <p className="text-muted mt-2 max-w-md text-sm leading-relaxed lg:mt-3 lg:text-base">
            Home food, crafts, services and second-hand finds from {appConfig.societyName}.
          </p>
          <Link
            to="/search"
            viewTransition
            className="card card-link mt-4 flex min-h-14 max-w-md items-center gap-3 py-1 pr-1.5 pl-4 lg:hidden"
          >
            <Search className="text-brand size-5 shrink-0" aria-hidden="true" />
            <span className="text-muted flex-1 truncate text-[15px]">
              Search <RotatingWant />
            </span>
            <span aria-hidden="true" className="btn btn-primary size-11 shrink-0 p-0">
              <ArrowRight className="size-5" />
            </span>
          </Link>
          {/* Laptops search from the header, so the banner offers the two ways in. */}
          <div className="mt-6 hidden gap-3 lg:flex">
            <Link to="/search" viewTransition className="btn btn-primary min-h-12 px-5">
              Browse all listings
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link to="/post" viewTransition className="btn btn-outline min-h-12 px-5">
              Sell something
            </Link>
          </div>
          {demo && <DemoBanner className="mt-4 max-w-md lg:mt-6" />}
        </section>

        <div className="min-w-0 lg:order-4 lg:col-span-12">
          <div className="hidden lg:block">
            <SectionTitle title="Shops open today" note="Tap a shop to flip through what it has" />
          </div>
          {listings ? (
            <StoryRail listings={listings} now={now} />
          ) : (
            <div className="flex gap-3.5 overflow-hidden pt-1 pb-4" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((slot) => (
                <span key={slot} className="skeleton size-[4.75rem] shrink-0 rounded-full" />
              ))}
            </div>
          )}
        </div>

        {spotlight && (
          <section className="min-w-0 lg:order-2 lg:col-span-7">
            {!listings ? (
              <div className="skeleton aspect-[4/3] rounded-3xl sm:aspect-[16/9] lg:aspect-[16/10]" />
            ) : (
              <div className="enter" style={{ '--delay': '120ms' } as CSSProperties}>
                <SectionTitle title="Closing soon" note="Order before the kitchen closes" live />
                <Spotlight listings={closingSoon} />
              </div>
            )}
          </section>
        )}

        <nav aria-label="Categories" className="lg:order-3 lg:col-span-12">
          <ul className="grid grid-cols-4 gap-2.5 lg:gap-4">
            {categories.map(({ id, label, photo }, index) => (
              <Reveal as="li" key={id} delay={index * 70}>
                <Link
                  to={`/search?type=${id}`}
                  viewTransition
                  className="group lg:border-line lg:bg-surface lg:hover:border-brand block text-center transition-[transform,border-color] active:scale-95 lg:flex lg:items-center lg:gap-4 lg:rounded-2xl lg:border lg:p-3 lg:text-left"
                >
                  <span className="relative block overflow-hidden rounded-2xl lg:size-20 lg:shrink-0 lg:rounded-xl">
                    <Photo kind={photo} sizes="(min-width: 1024px) 80px, 25vw" className="aspect-square w-full" />
                  </span>
                  <span className="mt-2 block min-w-0 lg:mt-0">
                    <span className="block text-xs leading-tight font-bold whitespace-nowrap lg:text-base">{label}</span>
                    <span className="text-muted block text-[10.5px] lg:text-sm">
                      {listings ? `${open.filter((listing) => listing.type === id).length} open` : '…'}
                    </span>
                  </span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </nav>
      </div>

      <HowItWorks />

      <section>
        <SectionTitle title="Available now" note="Fresh from your neighbours">
          <Link to="/search" viewTransition className="btn btn-soft min-h-10 shrink-0 px-3.5 text-[13px]">
            See all
          </Link>
        </SectionTitle>
        {failed ? (
          <div role="alert" className="card space-y-3 p-4 text-center">
            <p className="text-sm font-bold">Couldn't load listings. Check your connection.</p>
            <button type="button" className="btn btn-primary cursor-pointer" onClick={retry}>
              Try again
            </button>
          </div>
        ) : !listings ? (
          <ListingGridSkeleton />
        ) : listings.length === 0 ? (
          <OpeningSoon />
        ) : (
          <ListingGrid listings={rest} now={now} />
        )}
      </section>

      <SellBanner />

      <div className="lg:hidden">
        <AffiliationNote />
      </div>
    </div>
  )
}

/** Before the first seller posts: what is coming, and the two ways to help it along. */
function OpeningSoon() {
  const [sharing, setSharing] = useState(false)
  return (
    <>
      <EmptyState
        icon={Store}
        title="Shops are opening soon"
        text={`Neighbours in ${appConfig.societyName} are setting up their shops. Open yours, or tell your society group about the app.`}
      >
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/post" viewTransition className="btn btn-primary">
            <Store className="size-4" aria-hidden="true" />
            Open your shop
          </Link>
          <button type="button" className="btn btn-outline cursor-pointer" onClick={() => setSharing(true)}>
            <Share2 className="size-4" aria-hidden="true" />
            Share the app
          </button>
        </div>
      </EmptyState>
      <ShareSheet open={sharing} onClose={() => setSharing(false)} content={appShare()} />
    </>
  )
}

function SellBanner() {
  const art = usePauseOffscreen<HTMLDivElement>()
  return (
    <Reveal>
      <section className="tint-panel relative overflow-hidden rounded-3xl p-6 sm:p-10">
        <div ref={art} aria-hidden="true" className="pointer-events-none absolute top-0 right-0 bottom-0 hidden w-1/2 sm:block">
          <Photo kind="cake" sizes="220px" className="float absolute top-6 right-44 size-32 -rotate-6 rounded-3xl shadow-xl" />
          <span className="float absolute top-20 right-6 block" style={{ '--delay': '-2s' } as CSSProperties}>
            <Photo kind="biryani" sizes="220px" className="size-36 rotate-6 rounded-3xl shadow-xl" />
          </span>
        </div>
        <p className="eyebrow">For home sellers</p>
        <h2 className="display mt-2 max-w-xs text-2xl sm:max-w-sm sm:text-3xl">Cook, bake or teach?</h2>
        <p className="text-muted mt-2 max-w-xs text-sm">Open your shop for the whole society. Buyers pay you directly.</p>
        <Link to="/post" viewTransition className="btn btn-primary mt-5">
          Start selling
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </section>
    </Reveal>
  )
}
