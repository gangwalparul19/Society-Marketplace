import { LayoutGrid, Search, SearchX, TrendingUp, X, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { DietMark } from '../components/DietMark'
import { EmptyState } from '../components/EmptyState'
import { ListingGrid, ListingGridSkeleton } from '../components/ListingCard'
import { categories } from '../data/categories'
import { useCatalogue } from '../data/repository'
import type { ListingType } from '../data/types'
import { useNow } from '../lib/clock'
import { useDocumentTitle } from '../lib/hooks'
import { searchListings } from '../lib/listings'
import { useReducedMotion } from '../lib/motion'

const suggestions = ['Biryani', 'Cake', 'Tuition', 'Mehendi', 'Repairs', 'Table']
const hints = ['Biryani, tuition, cycle…', 'Try “modak”', 'Try “stitching”', 'Try “study table”']

function useRotatingHint() {
  const reduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (reduced) return
    const timer = setInterval(() => setIndex((current) => (current + 1) % hints.length), 2800)
    return () => clearInterval(timer)
  }, [reduced])
  return hints[index]
}

export function SearchPage() {
  useDocumentTitle('Search')
  const [params, setParams] = useSearchParams()
  const { listings, sellers, failed, retry } = useCatalogue()
  const now = useNow(listings)
  const hint = useRotatingHint()
  const query = params.get('q') ?? ''
  const type = categories.find((category) => category.id === params.get('type'))?.id ?? null
  // Only food can be vegetarian, so the filter is offered for food and for everything.
  const canBeVeg = type === null || type === 'food'
  const vegOnly = canBeVeg && params.get('veg') === '1'
  const results = listings ? searchListings(listings, sellers, { query, type, vegOnly }, now) : null

  const update = (nextQuery: string, nextType: ListingType | null, nextVeg = vegOnly) => {
    const next = new URLSearchParams()
    if (nextQuery) next.set('q', nextQuery)
    if (nextType) next.set('type', nextType)
    if (nextVeg && (nextType === null || nextType === 'food')) next.set('veg', '1')
    // The box shows what is in the address. flushSync updates both at once; without it the
    // address lags a moment and the cursor jumps to the end while editing.
    setParams(next, { replace: true, preventScrollReset: true, flushSync: true })
  }

  const chip = (label: string, value: ListingType | null, Icon: LucideIcon) => (
    <li key={label}>
      <button
        type="button"
        aria-pressed={type === value}
        onClick={() => update(query, value)}
        className={`btn cursor-pointer px-4 text-[13px] whitespace-nowrap ${type === value ? 'btn-dark' : 'btn-outline'}`}
      >
        <Icon className={`size-4 ${type === value ? 'pop' : ''}`} aria-hidden="true" />
        {label}
      </button>
    </li>
  )

  return (
    <div className="space-y-3 pt-2 md:pt-6">
      <h1 className="display enter text-[1.9rem] sm:text-4xl">Search your neighbours</h1>

      <div className="bg-page sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-4 px-4 py-2">
        <div className="card focus-within:border-brand focus-within:ring-brand/20 flex items-center gap-2 rounded-2xl pr-1.5 pl-4 shadow-[var(--shadow-md)] transition-shadow focus-within:ring-4">
          <Search className="text-brand size-5 shrink-0" aria-hidden="true" />
          <input
            type="search"
            enterKeyHint="search"
            aria-label="Search listings"
            placeholder={hint}
            value={query}
            onChange={(event) => update(event.target.value, type)}
            className="min-h-14 w-full min-w-0 bg-transparent text-base font-semibold outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" className="btn pop size-11 shrink-0 p-0" aria-label="Clear search" onClick={() => update('', type)}>
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <ul className="rail gap-2 !pb-1" data-scroll-x aria-label="Filter by category">
        {chip('All', null, LayoutGrid)}
        {categories.map((category) => chip(category.label, category.id, category.icon))}
      </ul>

      {!query && (
        <div className="rail enter items-center gap-2 !pb-1" data-scroll-x>
          <span className="text-muted flex items-center gap-1 text-xs font-bold">
            <TrendingUp className="size-3.5" aria-hidden="true" />
            Popular
          </span>
          {suggestions.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => update(word, type)}
              className="bg-raised hover:bg-brand-soft hover:text-brand-ink min-h-9 cursor-pointer rounded-full px-3.5 text-xs font-bold transition-colors"
            >
              {word}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="text-muted text-xs font-bold" aria-live="polite">
          {results && results.length > 0 && `${results.length} ${results.length === 1 ? 'listing' : 'listings'}`}
        </p>
        {canBeVeg && (
          <button
            type="button"
            aria-pressed={vegOnly}
            onClick={() => update(query, type, !vegOnly)}
            className={`btn cursor-pointer px-3.5 text-[13px] whitespace-nowrap ${vegOnly ? 'btn-dark' : 'btn-outline'}`}
          >
            <DietMark diet="veg" decorative />
            Veg food only
          </button>
        )}
      </div>

      {failed ? (
        <EmptyState icon={SearchX} title="Couldn't load listings" text="Check your connection and try again.">
          <button type="button" className="btn btn-primary cursor-pointer" onClick={retry}>
            Try again
          </button>
        </EmptyState>
      ) : !results ? (
        <ListingGridSkeleton />
      ) : results.length === 0 ? (
        <EmptyState icon={SearchX} title="Nothing found" text="Try a shorter word, or look in all categories.">
          <button type="button" className="btn btn-primary" onClick={() => update('', null, false)}>
            Clear search and filters
          </button>
        </EmptyState>
      ) : (
        // The key replays the entrance when a filter changes.
        <ListingGrid key={`${type ?? 'all'} ${vegOnly}`} listings={results} now={now} />
      )}
    </div>
  )
}
