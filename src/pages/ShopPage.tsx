import { Share2, Store } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router'
import { SampleNotice } from '../components/About'
import { EmptyState } from '../components/EmptyState'
import { ListingGrid, ListingGridSkeleton } from '../components/ListingCard'
import { SellerAvatar } from '../components/SellerAvatar'
import { FollowButton } from '../components/SellerRow'
import { ShareSheet } from '../components/ShareSheet'
import { useCatalogue } from '../data/repository'
import type { Listing, Seller } from '../data/types'
import { useNow } from '../lib/clock'
import { useDocumentTitle } from '../lib/hooks'
import { isOpen } from '../lib/listings'
import { shopShare } from '../lib/share'

export function ShopPage() {
  const { id } = useParams()
  const { listings, sellers, loaded, failed, retry } = useCatalogue()
  const seller = sellers.find((item) => item.id === id)
  useDocumentTitle(seller?.shopName)

  if (!loaded && !failed) {
    return (
      <div className="space-y-6 pt-2 md:pt-6">
        <div className="skeleton h-44 rounded-[1.25rem]" />
        <ListingGridSkeleton />
      </div>
    )
  }

  if (!seller) {
    return (
      <div className="pt-4">
        <EmptyState
          icon={Store}
          title={failed ? "Couldn't load this shop" : "This shop isn't here"}
          text={failed ? 'Check your connection and try again.' : 'It may have closed, or the link is incomplete.'}
        >
          {failed ? (
            <button type="button" className="btn btn-primary cursor-pointer" onClick={retry}>
              Try again
            </button>
          ) : (
            <Link to="/" viewTransition className="btn btn-primary">
              See what's available
            </Link>
          )}
        </EmptyState>
      </div>
    )
  }

  return <Shop key={seller.id} seller={seller} listings={listings!.filter((listing) => listing.sellerId === seller.id)} />
}

function Shop({ seller, listings }: { seller: Seller; listings: Listing[] }) {
  const now = useNow(listings)
  const [sharing, setSharing] = useState(false)
  const theirs = [...listings].sort((a, b) => Number(isOpen(b, now)) - Number(isOpen(a, now)))

  return (
    <div className="space-y-6 pt-2 md:pt-6">
      {seller.sample && <SampleNotice />}
      <header className="card enter flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <SellerAvatar seller={seller} size="lg" />
          <div className="min-w-0">
            <h1 className="display text-[1.6rem] break-words sm:text-4xl">{seller.shopName}</h1>
            <p className="text-brand-ink mt-1 text-xs font-extrabold">{seller.tower}</p>
            <p className="text-muted mt-1 text-sm break-words">{seller.about}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <FollowButton seller={seller} />
          <button type="button" className="btn btn-outline cursor-pointer" onClick={() => setSharing(true)}>
            <Share2 className="size-4" aria-hidden="true" />
            Share shop
          </button>
        </div>
      </header>

      <section className="enter" style={{ '--delay': '80ms' } as CSSProperties}>
        <h2 className="display mb-3 text-[1.35rem]">From this shop</h2>
        {theirs.length > 0 ? (
          <ListingGrid listings={theirs} now={now} />
        ) : (
          <p className="card text-muted p-4 text-sm">Nothing listed right now.</p>
        )}
      </section>

      <ShareSheet open={sharing} onClose={() => setSharing(false)} content={shopShare(seller)} image={theirs[0]?.images[0]} />
    </div>
  )
}
