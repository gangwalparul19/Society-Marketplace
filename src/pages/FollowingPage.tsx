import { Heart } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '../components/auth-context'
import { EmptyState } from '../components/EmptyState'
import { ListingGrid, ListingGridSkeleton } from '../components/ListingCard'
import { Photo } from '../components/Photo'
import { Reveal } from '../components/Reveal'
import { SellerRow } from '../components/SellerRow'
import { useCatalogue } from '../data/repository'
import type { Seller } from '../data/types'
import { useFollows } from '../lib/follows'
import { useNow } from '../lib/clock'
import { useDocumentTitle } from '../lib/hooks'
import { markPhoto } from '../lib/transition'

export function FollowingPage() {
  useDocumentTitle('Following')
  const signedIn = useAuth().status === 'signedIn'
  const follows = useFollows()
  const { listings, sellers } = useCatalogue()
  const now = useNow(listings)
  const followed = sellers.filter((seller) => follows.includes(seller.id))
  const others = sellers.filter((seller) => !follows.includes(seller.id))
  const theirListings = listings?.filter((listing) => follows.includes(listing.sellerId))

  const rows = (list: Seller[]) => (
    // grid-cols-1 lets the column shrink, so long text truncates instead of widening the page.
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((seller, index) => (
        <Reveal as="li" key={seller.id} delay={(index % 3) * 80}>
          <SellerRow seller={seller} detail={`${seller.tower} · ${seller.about}`}>
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {/* Placeholders keep the card from jumping when the pictures arrive. */}
              {!listings && [0, 1, 2].map((slot) => <li key={slot} className="skeleton aspect-square rounded-xl" />)}
              {listings
                ?.filter((listing) => listing.sellerId === seller.id)
                .slice(0, 3)
                .map((listing) => (
                  <li key={listing.id}>
                    <Link
                      to={`/listing/${listing.id}`}
                      viewTransition
                      onClick={(event) => markPhoto(event.currentTarget)}
                      aria-label={listing.title}
                      className="group block overflow-hidden rounded-xl transition-transform active:scale-95"
                    >
                      <Photo image={listing.images[0]} sizes="120px" className="aspect-square w-full" />
                    </Link>
                  </li>
                ))}
            </ul>
          </SellerRow>
        </Reveal>
      ))}
    </ul>
  )

  return (
    <div className="space-y-6 pt-2 md:pt-6">
      <header className="enter">
        <h1 className="display text-[1.65rem] sm:text-3xl">Following</h1>
        <p className="text-muted mt-1 text-sm">
          Their posts in one place. {signedIn ? 'You are told when they post something new.' : 'Sign in to be told of new ones.'}
        </p>
      </header>

      {follows.length > 0 && !listings ? (
        <ListingGridSkeleton />
      ) : followed.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="You don't follow anyone yet"
          text="Follow the sellers you like and their posts show up here."
        />
      ) : (
        <>
          {rows(followed)}
          <section>
            <h2 className="display mb-3 text-[1.2rem]">Their listings</h2>
            {theirListings ? <ListingGrid listings={theirListings} now={now} /> : <ListingGridSkeleton />}
          </section>
        </>
      )}

      {others.length > 0 && (
        <section>
          <h2 className="display mb-3 text-[1.2rem]">Sellers to follow</h2>
          {rows(others)}
        </section>
      )}
    </div>
  )
}
