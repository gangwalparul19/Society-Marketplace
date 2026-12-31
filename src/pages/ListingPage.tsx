import {
  ArrowLeft,
  BadgeCheck,
  Copy,
  Flame,
  Handshake,
  MapPin,
  MessageCircle,
  PackageX,
  Share2,
} from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { SampleNotice } from '../components/About'
import { useAuth } from '../components/auth-context'
import { Countdown } from '../components/Countdown'
import { DietMark } from '../components/DietMark'
import { EmptyState } from '../components/EmptyState'
import { ListingCard } from '../components/ListingCard'
import { Photo } from '../components/Photo'
import { Reveal } from '../components/Reveal'
import { SellerRow } from '../components/SellerRow'
import { ShareSheet } from '../components/ShareSheet'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { categoryById } from '../data/categories'
import { dietLabels, handoverLabels } from '../data/labels'
import { sellerById, useListings } from '../data/repository'
import type { Listing } from '../data/types'
import { signInPath } from '../lib/auth/next'
import { useNow } from '../lib/clock'
import { useDocumentTitle } from '../lib/hooks'
import { formatPrice, isOpen } from '../lib/listings'
import { listingShare } from '../lib/share'

export function ListingPage() {
  const { id } = useParams()
  const listings = useListings()
  const listing = listings?.find((item) => item.id === id)
  useDocumentTitle(listing?.title)

  if (!listings) {
    return (
      <div className="mx-auto max-w-2xl space-y-3 pt-4" role="status" aria-label="Loading listing">
        <div className="skeleton aspect-square rounded-3xl sm:aspect-[4/3]" />
        <div className="skeleton h-6 w-3/4 rounded" />
        <div className="skeleton h-5 w-1/3 rounded" />
      </div>
    )
  }

  if (!listing) {
    return (
      <div className="pt-4">
        <EmptyState icon={PackageX} title="This listing is gone" text="The seller may have removed it.">
          <Link to="/" viewTransition className="btn btn-primary">
            See what's available
          </Link>
        </EmptyState>
      </div>
    )
  }

  const more = listings.filter((item) => item.sellerId === listing.sellerId && item.id !== listing.id)
  // The key resets the sheet and scroll state when moving between listings.
  return <ListingDetail key={listing.id} listing={listing} more={more} />
}

const overlayButton =
  'btn absolute top-[calc(0.75rem+env(safe-area-inset-top))] size-11 cursor-pointer rounded-full bg-white p-0 text-stone-900 shadow-lg'

const steps = [
  { title: 'Message on WhatsApp', text: 'The item name is filled in for you.' },
  { title: 'The seller confirms', text: 'Agree on the quantity and the time.' },
  { title: 'Collect and pay', text: 'Pay the seller directly, by UPI or cash.' },
]

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties

function ListingDetail({ listing, more }: { listing: Listing; more: Listing[] }) {
  const seller = sellerById(listing.sellerId)
  const category = categoryById(listing.type)
  // The other cards from this shop are on screen too, so their cut-offs count.
  const now = useNow([listing, ...more])
  const navigate = useNavigate()
  const { key, state } = useLocation()
  const toast = useToast()
  const { status } = useAuth()
  const [sheet, setSheet] = useState<'order' | 'share' | null>(null)
  const closeSheet = () => setSheet(null)
  const open = isOpen(listing, now)
  const signedIn = status === 'signedIn'
  const price = listing.priceKind === 'ask' ? '' : ` (${[formatPrice(listing), listing.unit].filter(Boolean).join(' ')})`
  const message = `Hi ${seller.shopName}, I'm interested in ${listing.title}${price}. Is it available?`

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message)
      toast('Message copied')
      closeSheet()
    } catch {
      toast("Couldn't copy the message", 'error')
    }
  }

  const trust = [
    { icon: BadgeCheck, label: 'Approved resident' },
    { icon: Handshake, label: 'Pay the seller directly' },
    { icon: MapPin, label: `In ${seller.tower}` },
  ]

  return (
    <article className="mx-auto max-w-2xl md:pt-6 lg:grid lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-10">
      <div className="relative -mx-4 md:mx-0 lg:sticky lg:top-24">
        <div className="overflow-hidden md:rounded-[1.75rem]">
          <Photo
            kind={listing.art}
            eager
            alt={listing.title}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className={`parallax aspect-square w-full [view-transition-name:listing-photo] sm:aspect-[4/3] lg:aspect-square ${
              open ? '' : 'opacity-55 grayscale'
            }`}
          />
        </div>
        <button
          type="button"
          aria-label="Back"
          // Go home when there is nothing useful behind: a shared link, or just back from sign-in.
          onClick={() =>
            key === 'default' || state?.fromSignIn ? navigate('/', { viewTransition: true }) : navigate(-1)
          }
          className={`${overlayButton} left-3`}
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Share" onClick={() => setSheet('share')} className={`${overlayButton} right-3`}>
          <Share2 className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div className="relative min-w-0 space-y-5">
        <div className="bg-page enter relative -mx-4 -mt-7 rounded-t-[1.75rem] px-4 pt-5 md:mx-0 md:mt-5 md:px-0 md:pt-0 lg:mt-0">
          <SampleNotice />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold ${category.tint}`}>
              <category.icon className="size-3.5" aria-hidden="true" />
              {category.label}
            </p>
            {listing.diet && (
              <p className="bg-raised inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold">
                <DietMark diet={listing.diet} decorative />
                {dietLabels[listing.diet]}
              </p>
            )}
            {listing.handover && (
              <p className="bg-raised rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold">{handoverLabels[listing.handover]}</p>
            )}
            {listing.condition && (
              <p className="bg-raised rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold">{listing.condition}</p>
            )}
            {listing.soldOut && <p className="bg-ink text-page rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold">Sold out</p>}
          </div>
          <h1 className="display mt-3 text-[2rem] sm:text-4xl">{listing.title}</h1>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight">{formatPrice(listing)}</span>
            {listing.unit && <span className="text-muted text-sm font-semibold">{listing.unit}</span>}
          </p>
          <p className="text-muted mt-3 text-[15px] leading-relaxed">{listing.description}</p>
        </div>

        {open && (listing.closesAt || listing.quantityLeft !== undefined) && (
          <div className="night enter flex items-center justify-between gap-3 rounded-2xl p-4" style={delay(100)}>
            {listing.closesAt && (
              <div>
                <p className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-white/65 uppercase">
                  <span className="live-dot" />
                  Time left to order
                </p>
                <Countdown closesAt={listing.closesAt} className="mt-1 block text-2xl font-extrabold tracking-tight" />
              </div>
            )}
            {listing.quantityLeft !== undefined && (
              <p className="flex shrink-0 items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-sm font-extrabold">
                <Flame className="size-4" aria-hidden="true" />
                {listing.quantityLeft} left
              </p>
            )}
          </div>
        )}

        <div className="enter" style={delay(160)}>
          <SellerRow seller={seller} detail={`${seller.tower} · ${seller.about}`} />
        </div>

        <ul className="grid grid-cols-3 gap-2">
          {trust.map(({ icon: Icon, label }, index) => (
            <Reveal as="li" key={label} delay={index * 80}>
              <div className="card flex h-full flex-col items-center gap-1.5 px-2 py-3.5 text-center">
                <span className="bg-brand-soft text-brand-ink grid size-9 place-items-center rounded-xl">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="text-[11px] leading-tight font-bold">{label}</span>
              </div>
            </Reveal>
          ))}
        </ul>

        <Reveal>
          <section className="card p-4">
            <h2 className="display mb-3 text-lg">How ordering works</h2>
            <ol>
              {steps.map((step, index) => (
                <li key={step.title} className="relative flex gap-3 pb-4 last:pb-0">
                  {index < steps.length - 1 && <span aria-hidden="true" className="bg-line absolute top-8 bottom-0 left-[15px] w-0.5" />}
                  <span aria-hidden="true" className="bg-ink text-page grid size-8 shrink-0 place-items-center rounded-full text-xs font-extrabold">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold">{step.title}</p>
                    <p className="text-muted text-xs">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </Reveal>

        <div className="bg-surface border-line fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 rounded-t-[1.5rem] border-t p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-lg)] md:static md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none">
          <p className="shrink-0 pl-1 leading-tight md:hidden">
            <span className="block text-lg font-extrabold">{formatPrice(listing)}</span>
            <span className="text-muted block text-[11px]">{listing.unit ?? category.label}</span>
          </p>
          <button
            type="button"
            className="btn btn-primary min-h-14 flex-1 cursor-pointer text-base"
            disabled={!open}
            onClick={() => setSheet('order')}
          >
            <MessageCircle className="size-5" aria-hidden="true" />
            {open ? 'Order on WhatsApp' : 'Not taking orders'}
          </button>
        </div>

        {more.length > 0 && (
          <Reveal>
            <section>
              <h2 className="display mb-3 text-lg">More from {seller.shopName}</h2>
              <ul className="rail" data-scroll-x>
                {more.map((item) => (
                  <li key={item.id} className="w-44">
                    <ListingCard listing={item} now={now} showSeller={false} />
                  </li>
                ))}
              </ul>
            </section>
          </Reveal>
        )}
      </div>

      <Sheet
        open={sheet === 'order'}
        onClose={closeSheet}
        title={signedIn ? `Message ${seller.shopName}` : 'Sign in to contact the seller'}
      >
        {signedIn ? (
          <>
            <p className="bg-raised rounded-2xl rounded-tl-md p-3 text-sm leading-relaxed">{message}</p>
            <p className="text-muted my-3 text-xs">
              This is a sample listing, so there is no seller number to open yet. Real numbers come with seller sign-up.
            </p>
            <button type="button" className="btn btn-primary w-full cursor-pointer" onClick={copyMessage}>
              <Copy className="size-4" aria-hidden="true" />
              Copy message
            </button>
          </>
        ) : (
          <>
            <p className="text-muted mb-4 text-sm">
              Sellers' numbers are shown only to signed-in people, which keeps them away from spam.
            </p>
            <Link to={signInPath(`/listing/${listing.id}`)} viewTransition className="btn btn-primary w-full">
              {status === 'needsProfile' ? 'Finish signing up' : 'Sign in'}
            </Link>
          </>
        )}
      </Sheet>

      <ShareSheet
        open={sheet === 'share'}
        onClose={closeSheet}
        content={listingShare(listing, seller)}
        art={listing.art}
      />
    </article>
  )
}
