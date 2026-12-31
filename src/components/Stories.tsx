import { ArrowRight, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { myShop, useCatalogue } from '../data/repository'
import type { Listing, Seller } from '../data/types'
import { formatPrice, isOpen } from '../lib/listings'
import { usePauseOffscreen, useReducedMotion } from '../lib/motion'
import { markSeen, useSeen } from '../lib/seen'
import { DemoTag } from './About'
import { useAuth } from './auth-context'
import { Countdown } from './Countdown'
import { DietMark } from './DietMark'
import { Photo } from './Photo'
import { SellerAvatar } from './SellerAvatar'

interface Story {
  seller: Seller
  items: Listing[]
}

/** One circle per shop with something on sale. Tap to flip through today's items full screen. */
export function StoryRail({ listings, now }: { listings: Listing[]; now: Date }) {
  const seen = useSeen()
  const { sellers } = useCatalogue()
  const { status } = useAuth()
  const shop = myShop.use(status === 'signedIn')
  const selling = status === 'signedIn' && shop.data?.status === 'approved'
  const rail = usePauseOffscreen<HTMLUListElement>()
  // The queue is fixed while the viewer is open, so rings don't reshuffle under the viewer.
  const [viewing, setViewing] = useState<{ queue: Story[]; start: number } | null>(null)

  const isFresh = (story: Story) => story.items.some((item) => !seen.includes(item.id))
  const stories: Story[] = sellers
    .map((seller) => ({
      seller,
      items: listings.filter((listing) => listing.sellerId === seller.id && isOpen(listing, now)),
    }))
    .filter((story) => story.items.length > 0)
    .sort((a, b) => Number(isFresh(b)) - Number(isFresh(a)))

  return (
    <>
      <ul ref={rail} className="rail" data-scroll-x aria-label="Shops near you">
        {/* Only for sellers: buyers took a "+" circle to be theirs to tap. */}
        {selling && (
          <li className="w-[4.75rem]">
            <Link to="/post/new" viewTransition className="flex flex-col items-center gap-1.5 text-center transition-transform active:scale-90">
              <span className="border-brand text-brand-ink bg-brand-soft grid size-[4.75rem] place-items-center rounded-full border-2 border-dashed">
                <Plus className="size-7" aria-hidden="true" />
              </span>
              <span className="text-[11px] leading-tight font-bold">New post</span>
            </Link>
          </li>
        )}
        {stories.map((story, index) => (
          <li key={story.seller.id} className="enter w-[4.75rem]" style={{ '--delay': `${index * 60}ms` } as CSSProperties}>
            <button
              type="button"
              aria-label={`See what ${story.seller.shopName} has today`}
              onClick={() => setViewing({ queue: stories, start: index })}
              className="group flex w-full cursor-pointer flex-col items-center gap-1.5 text-center transition-transform active:scale-90"
            >
              <span className={`ring ${isFresh(story) ? 'ring-new' : ''}`}>
                <span className="bg-page block rounded-full p-[3px]">
                  <Photo image={story.items[0].images[0]} sizes="70px" className="size-16 rounded-full" />
                </span>
              </span>
              <span className="line-clamp-2 text-[11px] leading-tight font-semibold">{story.seller.shopName}</span>
            </button>
          </li>
        ))}
      </ul>
      {viewing && <StoryViewer stories={viewing.queue} start={viewing.start} onClose={() => setViewing(null)} />}
    </>
  )
}

function StoryViewer({ stories, start, onClose }: { stories: Story[]; start: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const press = useRef({ x: 0, y: 0, at: 0 })
  const [[shop, step], setPosition] = useState<[number, number]>([start, 0])
  const [held, setHeld] = useState(false)
  const reduced = useReducedMotion()
  const { seller, items } = stories[shop]
  const item = items[step]

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])
  useEffect(() => markSeen(item.id), [item.id])

  const next = () => {
    if (step + 1 < items.length) setPosition([shop, step + 1])
    else if (shop + 1 < stories.length) setPosition([shop + 1, 0])
    else onClose()
  }
  const back = () => {
    if (step > 0) setPosition([shop, step - 1])
    else if (shop > 0) setPosition([shop - 1, 0])
  }

  const release = (event: PointerEvent<HTMLDivElement>) => {
    setHeld(false)
    const { x, y, at } = press.current
    if (event.clientY - y > 90) return onClose()
    // A quick tap moves on; a longer press only paused the story.
    if (Date.now() - at > 250 || Math.abs(event.clientX - x) > 30) return
    const box = event.currentTarget.getBoundingClientRect()
    if (event.clientX - box.left < box.width * 0.33) back()
    else next()
  }

  return (
    <dialog
      ref={dialog}
      className="stories"
      aria-label={`Today at ${seller.shopName}`}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') next()
        if (event.key === 'ArrowLeft') back()
      }}
    >
      <div className="flex h-full flex-col gap-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] select-none">
        <div className="flex gap-1 px-3" aria-hidden="true">
          {items.map((other, index) => (
            <span key={other.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
              {index < step && <span className="block h-full bg-white" />}
              {index === step && (
                <span
                  key={item.id}
                  className={`block h-full bg-white ${reduced ? '' : 'progress-fill'}`}
                  style={{ animationPlayState: held ? 'paused' : 'running' }}
                  onAnimationEnd={next}
                />
              )}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2.5 px-3">
          <SellerAvatar seller={seller} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-extrabold">{seller.shopName}</p>
            <p className="flex items-center gap-1.5 text-xs text-white/70">
              {seller.tower}
              {seller.sample && <DemoTag />}
            </p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="btn size-11 bg-white/15 p-0 text-white">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div
          className="flex min-h-0 flex-1 cursor-pointer touch-none items-center px-3"
          onPointerDown={(event) => {
            press.current = { x: event.clientX, y: event.clientY, at: Date.now() }
            setHeld(true)
          }}
          onPointerUp={release}
          onPointerCancel={() => setHeld(false)}
        >
          <div key={item.id} className="enter h-full max-h-[34rem] w-full">
            <Photo
              image={item.images[0]}
              eager
              sizes="(min-width: 640px) 26rem, 100vw"
              alt={item.title}
              className={`h-full w-full rounded-3xl ${reduced ? '' : 'kenburns'}`}
            />
          </div>
        </div>
        <button type="button" className="sr-only" onClick={back}>
          Previous
        </button>
        <button type="button" className="sr-only" onClick={next}>
          Next
        </button>

        <div key={item.id} className="enter space-y-3 px-4">
          {item.closesAt && (
            <p className="flex items-center gap-2 text-xs font-bold text-violet-300">
              <span className="live-dot" />
              <Countdown closesAt={item.closesAt} prefix="Order closes in" />
            </p>
          )}
          <div className="flex items-end justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              {item.diet && <DietMark diet={item.diet} />}
              <p className="display text-2xl">{item.title}</p>
            </div>
            <p className="shrink-0 text-right">
              <span className="block text-xl font-extrabold">{formatPrice(item)}</span>
              <span className="block text-xs text-white/70">{item.unit}</span>
            </p>
          </div>
          <Link to={`/listing/${item.id}`} viewTransition className="btn btn-primary min-h-13 w-full text-base">
            View and order
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </dialog>
  )
}
