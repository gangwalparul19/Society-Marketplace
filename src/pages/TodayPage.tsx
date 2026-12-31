import { ArrowRight, Info, Search } from 'lucide-react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AffiliationNote } from '../components/About'
import { ListingGrid, ListingGridSkeleton } from '../components/ListingCard'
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
    <span key={index} className="word-in text-ink font-bold">
      {wants[index]}
    </span>
  )
}

function SectionTitle({ title, note, live, children }: { title: string; note: string; live?: boolean; children?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="display flex items-center gap-2.5 text-[1.35rem]">
          {live && <span className="live-dot" aria-hidden="true" />}
          {title}
        </h2>
        <p className="text-muted mt-0.5 text-xs font-medium">{note}</p>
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

  return (
    <div className="space-y-10 pt-3 md:pt-8">
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:content-start lg:gap-x-10 lg:gap-y-6">
        <section className="enter lg:order-1 lg:col-span-5 lg:self-end">
          <p className="eyebrow">{greeting(now)}, neighbour</p>
          <h1 className="display mt-2 text-[2.2rem] sm:text-5xl lg:text-[3.6rem]">
            Buy from your{' '}
            <span className="from-brand to-accent bg-linear-to-r bg-clip-text text-transparent">neighbours</span>
          </h1>
          <p className="text-muted mt-2 max-w-md text-sm leading-relaxed">
            Home food, crafts, services and second-hand finds from {appConfig.societyName}.
          </p>
          <Link
            to="/search"
            viewTransition
            className="card card-link mt-4 flex min-h-14 max-w-md items-center gap-3 py-1 pr-1.5 pl-4 shadow-[var(--shadow-md)]"
          >
            <Search className="text-brand size-5 shrink-0" aria-hidden="true" />
            <span className="text-muted flex-1 truncate text-[15px]">
              Search <RotatingWant />
            </span>
            <span aria-hidden="true" className="btn btn-primary size-11 shrink-0 p-0">
              <ArrowRight className="size-5" />
            </span>
          </Link>
        </section>

        <div className="min-w-0 lg:order-4 lg:col-span-12">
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

        <section className="min-w-0 lg:order-2 lg:col-span-7 lg:row-span-2">
          {!listings ? (
            <div className="skeleton aspect-[4/3] rounded-3xl sm:aspect-[16/9] lg:aspect-[4/3]" />
          ) : closingSoon.length > 0 ? (
            <div className="enter" style={{ '--delay': '120ms' } as CSSProperties}>
              <SectionTitle title="Closing soon" note="Order before the kitchen closes" live />
              <Spotlight listings={closingSoon} />
            </div>
          ) : null}
        </section>

        <nav aria-label="Categories" className="lg:order-3 lg:col-span-5 lg:self-start">
          <ul className="grid grid-cols-4 gap-2.5">
            {categories.map(({ id, label, photo }, index) => (
              <Reveal as="li" key={id} delay={index * 70}>
                <Link to={`/search?type=${id}`} viewTransition className="group block text-center transition-transform active:scale-95">
                  <span className="relative block overflow-hidden rounded-2xl shadow-[var(--shadow-md)]">
                    <Photo kind={photo} sizes="(min-width: 1024px) 120px, 25vw" className="aspect-square w-full" />
                  </span>
                  <span className="mt-2 block text-xs leading-tight font-extrabold whitespace-nowrap">{label}</span>
                  <span className="text-muted block text-[10.5px] font-semibold">
                    {listings ? `${open.filter((listing) => listing.type === id).length} open` : '…'}
                  </span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </nav>
      </div>

      <section>
        <SectionTitle title="Available now" note="Fresh from your neighbours">
          <Link to="/search" viewTransition className="btn btn-soft min-h-10 shrink-0 px-3.5 text-[13px]">
            See all
          </Link>
        </SectionTitle>
        {failed ? (
          <div role="alert" className="card space-y-3 p-4 text-center">
            <p className="text-sm font-bold">Couldn't load listings. Check your connection.</p>
            <button type="button" className="btn btn-dark cursor-pointer" onClick={retry}>
              Try again
            </button>
          </div>
        ) : !listings ? (
          <ListingGridSkeleton />
        ) : listings.length === 0 ? (
          <p className="card text-muted p-4 text-center text-sm">Nothing is listed yet. Be the first to sell.</p>
        ) : (
          <ListingGrid listings={rest} now={now} />
        )}
      </section>

      <SellBanner />

      {sellers.some((seller) => seller.sample) && (
        <p className="text-muted flex items-center justify-center gap-1.5 text-center text-[11px]">
          <Info className="size-3.5 shrink-0" aria-hidden="true" />
          Preview with sample listings. These sellers and prices are made up.
        </p>
      )}
      <AffiliationNote />
    </div>
  )
}

function SellBanner() {
  const art = usePauseOffscreen<HTMLDivElement>()
  return (
    <Reveal>
      <section className="night relative overflow-hidden rounded-[1.75rem] p-6 sm:p-10">
        <div ref={art} aria-hidden="true" className="pointer-events-none absolute top-0 right-0 bottom-0 hidden w-1/2 sm:block">
          <Photo kind="cake" sizes="220px" className="float absolute top-6 right-44 size-32 -rotate-6 rounded-3xl shadow-2xl" />
          <span className="float absolute top-20 right-6 block" style={{ '--delay': '-2s' } as CSSProperties}>
            <Photo kind="biryani" sizes="220px" className="size-36 rotate-6 rounded-3xl shadow-2xl" />
          </span>
        </div>
        <p className="eyebrow !text-amber-300">For home sellers</p>
        <h2 className="display mt-2 max-w-xs text-3xl sm:max-w-sm sm:text-4xl">Cook, bake or teach?</h2>
        <p className="mt-2 max-w-xs text-sm text-white/75">Open your shop for the whole society. Buyers pay you directly.</p>
        <Link to="/post" viewTransition className="btn btn-primary mt-5">
          Start selling
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </section>
    </Reveal>
  )
}
