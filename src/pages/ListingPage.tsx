import {
  ArrowLeft,
  BadgeCheck,
  Copy,
  Flame,
  Handshake,
  MapPin,
  MessageCircle,
  PackageX,
  Pencil,
  Share2,
  Sparkles,
  Store,
} from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { SampleNotice } from '../components/About'
import { useAuth } from '../components/auth-context'
import { Countdown } from '../components/Countdown'
import { DietMark } from '../components/DietMark'
import { EmptyState } from '../components/EmptyState'
import { Gallery } from '../components/Gallery'
import { ListingCard } from '../components/ListingCard'
import { OrderSheet } from '../components/OrderSheet'
import { Reveal } from '../components/Reveal'
import { SellerRow } from '../components/SellerRow'
import { ShareSheet } from '../components/ShareSheet'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { categoryById } from '../data/categories'
import { dietLabels, handoverLabels } from '../data/labels'
import { market, myShop, sellerById, useCatalogue } from '../data/repository'
import type { Listing, Seller } from '../data/types'
import { signInPath } from '../lib/auth/next'
import { useNow } from '../lib/clock'
import { useDocumentTitle } from '../lib/hooks'
import { formatPrice, isOpen } from '../lib/listings'
import { isOrderable } from '../lib/orders'
import { listingShare } from '../lib/share'

export function ListingPage() {
  const { id } = useParams()
  const { listings, failed, retry } = useCatalogue()
  const listing = listings?.find((item) => item.id === id)
  useDocumentTitle(listing?.title)

  if (failed) {
    return (
      <div className="pt-4">
        <EmptyState icon={PackageX} title="Couldn't load this" text="Check your connection and try again.">
          <button type="button" className="btn btn-primary cursor-pointer" onClick={retry}>
            Try again
          </button>
        </EmptyState>
      </div>
    )
  }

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

const orderSteps = [
  { title: 'Order in the app', text: 'Choose how many, and pickup or delivery.' },
  { title: 'The seller confirms', text: 'See the answer under My orders.' },
  { title: 'Collect and pay', text: 'Pay the seller directly, by UPI or cash.' },
]

const messageSteps = [
  { title: 'Message on WhatsApp', text: 'The item name is filled in for you.' },
  { title: 'The seller confirms', text: 'Agree on the quantity and the time.' },
  { title: 'Collect and pay', text: 'Pay the seller directly, by UPI or cash.' },
]

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties

/** The message to the seller: copy it for a sample one, or open their number for a real one. */
function MessageSheet({ open, onClose, listing, seller }: { open: boolean; onClose: () => void; listing: Listing; seller: Seller }) {
  const toast = useToast()
  const { status, preview } = useAuth()
  const [number, setNumber] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const signedIn = status === 'signedIn'
  // A demo shop on the live site has no number to protect, so nobody is asked to sign in for it.
  const demo = seller.sample && !preview
  const price = listing.priceKind === 'ask' ? '' : ` (${[formatPrice(listing), listing.unit].filter(Boolean).join(' ')})`
  const message = `Hi ${seller.shopName}, I'm interested in ${listing.title}${price}. Is it available?`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
      toast('Message copied')
      onClose()
    } catch {
      toast("Couldn't copy the message", 'error')
    }
  }

  // Two taps: phones block a new window opened after waiting for the server.
  const reveal = async () => {
    setBusy(true)
    try {
      const found = await (await market()).revealNumber(seller.id)
      if (found) setNumber(found)
      else toast("This seller has no number yet", 'error')
    } catch (error) {
      toast(error instanceof Error ? error.message : "Couldn't get the number", 'error')
    }
    setBusy(false)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={signedIn || demo ? `Message ${seller.shopName}` : 'Sign in to contact the seller'}
    >
      {!signedIn && !demo ? (
        <>
          <p className="text-muted mb-4 text-sm">
            Sellers' numbers are shown only to signed-in people, which keeps them away from spam.
          </p>
          <Link to={signInPath(`/listing/${listing.id}`)} viewTransition className="btn btn-primary w-full">
            {status === 'needsProfile' ? 'Finish signing up' : 'Sign in'}
          </Link>
        </>
      ) : (
        <>
          <p className="bg-raised rounded-2xl rounded-tl-md p-3 text-sm leading-relaxed">{message}</p>
          {seller.sample ? (
            <>
              <p className="text-muted my-3 text-xs">This is a demo shop, so there is no seller number to open.</p>
              <button type="button" className="btn btn-primary w-full cursor-pointer" onClick={copy}>
                <Copy className="size-4" aria-hidden="true" />
                Copy message
              </button>
            </>
          ) : number ? (
            <a
              href={`https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="btn btn-primary mt-3 w-full"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Open WhatsApp
            </a>
          ) : (
            <button type="button" className="btn btn-primary mt-3 w-full cursor-pointer" disabled={busy} onClick={reveal}>
              {busy ? 'Getting the number…' : 'Get WhatsApp number'}
            </button>
          )}
        </>
      )}
    </Sheet>
  )
}

function ListingDetail({ listing, more }: { listing: Listing; more: Listing[] }) {
  const seller = sellerById(listing.sellerId)
  const category = categoryById(listing.type)
  // The other cards from this shop are on screen too, so their cut-offs count.
  const now = useNow([listing, ...more])
  const navigate = useNavigate()
  const { key, state } = useLocation()
  const { status } = useAuth()
  const shop = myShop.use(status === 'signedIn')
  const [sheet, setSheet] = useState<'order' | 'message' | 'share' | null>(null)
  const closeSheet = () => setSheet(null)
  const open = isOpen(listing, now)
  const orderable = isOrderable(listing)
  const own = shop.data?.id === listing.sellerId

  const trust = [
    seller.sample ? { icon: Sparkles, label: 'Demo shop' } : { icon: BadgeCheck, label: 'Approved resident' },
    { icon: Handshake, label: 'Pay the seller directly' },
    { icon: MapPin, label: `In ${seller.tower}` },
  ]
  const steps = orderable ? orderSteps : messageSteps
  const chip = 'rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold'

  return (
    <article className="mx-auto max-w-2xl md:pt-6 lg:grid lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-10">
      <div className="relative -mx-4 min-w-0 md:mx-0 lg:sticky lg:top-24">
        <Gallery images={listing.images} alt={listing.title} dim={!open} />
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
          {seller.sample && <SampleNotice />}
          <div className="mt-3 flex flex-wrap items-center gap-2 first:mt-0">
            <p className={`inline-flex items-center gap-1 ${chip} ${category.tint}`}>
              <category.icon className="size-3.5" aria-hidden="true" />
              {category.label}
            </p>
            {listing.diet && (
              <p className={`bg-raised inline-flex items-center gap-1.5 ${chip}`}>
                <DietMark diet={listing.diet} decorative />
                {dietLabels[listing.diet]}
              </p>
            )}
            {listing.handover && <p className={`bg-raised ${chip}`}>{handoverLabels[listing.handover]}</p>}
            {listing.condition && <p className={`bg-raised ${chip}`}>{listing.condition}</p>}
            {listing.soldOut && <p className={`bg-ink text-page ${chip}`}>Sold out</p>}
          </div>
          <h1 className="display mt-3 text-[1.65rem] break-words sm:text-3xl">{listing.title}</h1>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight">{formatPrice(listing)}</span>
            {listing.unit && <span className="text-muted text-sm font-semibold">{listing.unit}</span>}
          </p>
          <p className="text-muted mt-3 text-[15px] leading-relaxed break-words">{listing.description}</p>
        </div>

        {open && (listing.closesAt || listing.quantityLeft !== undefined) && (
          <div className="tint-panel enter flex items-center justify-between gap-3 rounded-2xl p-4" style={delay(100)}>
            {listing.closesAt && (
              <div>
                <p className="flex items-center gap-2 text-[11px] font-bold tracking-widest uppercase opacity-70">
                  <span className="live-dot" />
                  Time left to order
                </p>
                <Countdown closesAt={listing.closesAt} className="mt-1 block text-2xl font-extrabold tracking-tight" />
              </div>
            )}
            {listing.quantityLeft !== undefined && (
              <p className="flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-white text-sm font-extrabold">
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

        <div className="bg-surface border-line fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 rounded-t-[1.5rem] border-t p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-lg)] md:static md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none">
          <p className="shrink-0 pl-1 leading-tight md:hidden">
            <span className="block text-lg font-extrabold">{formatPrice(listing)}</span>
            <span className="text-muted block text-[11px]">{listing.unit ?? category.label}</span>
          </p>
          {own ? (
            <>
              <Link to="/dashboard" viewTransition aria-label="Your shop" className="btn btn-outline size-14 shrink-0 p-0">
                <Store className="size-5" aria-hidden="true" />
              </Link>
              <Link to={`/post/${listing.id}`} viewTransition className="btn btn-primary min-h-14 flex-1 text-base">
                <Pencil className="size-5" aria-hidden="true" />
                Edit listing
              </Link>
            </>
          ) : orderable ? (
            <>
              {open && (
                <button
                  type="button"
                  aria-label="Message on WhatsApp"
                  className="btn btn-outline min-h-14 shrink-0 cursor-pointer gap-1.5 px-3.5"
                  onClick={() => setSheet('message')}
                >
                  <MessageCircle className="size-5" aria-hidden="true" />
                  WhatsApp
                </button>
              )}
              <button type="button" className="btn btn-primary min-h-14 flex-1 cursor-pointer text-base" disabled={!open} onClick={() => setSheet('order')}>
                {open ? 'Order now' : 'Not taking orders'}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary min-h-14 flex-1 cursor-pointer text-base" disabled={!open} onClick={() => setSheet('message')}>
              <MessageCircle className="size-5" aria-hidden="true" />
              {open ? 'Message on WhatsApp' : 'Not taking orders'}
            </button>
          )}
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

      <OrderSheet open={sheet === 'order'} onClose={closeSheet} listing={listing} seller={seller} />
      <MessageSheet open={sheet === 'message'} onClose={closeSheet} listing={listing} seller={seller} />
      <ShareSheet
        open={sheet === 'share'}
        onClose={closeSheet}
        content={listingShare(listing, seller)}
        image={listing.images[0]}
      />
    </article>
  )
}
