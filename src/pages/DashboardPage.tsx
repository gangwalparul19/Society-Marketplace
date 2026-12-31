import {
  Banknote,
  Check,
  Eye,
  IndianRupee,
  MessageCircle,
  PackageCheck,
  PackageOpen,
  PackageX,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link, Navigate } from 'react-router'
import { useAuth } from '../components/auth-context'
import { DietMark } from '../components/DietMark'
import { EmptyState } from '../components/EmptyState'
import { OrderSummary, StatusPill } from '../components/OrderStatus'
import { Photo } from '../components/Photo'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { enquiries, market, myShop, refresh, shopOrders, useCatalogue } from '../data/repository'
import type { Listing, Order, OrderAction, Shop } from '../data/types'
import { signInPath } from '../lib/auth/next'
import { useNow } from '../lib/clock'
import { useDocumentTitle } from '../lib/hooks'
import { formatPrice, formatRupees, isOpen } from '../lib/listings'
import { salesSummary, type SalesSummary } from '../lib/orders'

export function DashboardPage() {
  useDocumentTitle('My shop')
  const { status } = useAuth()
  const shop = myShop.use(status === 'signedIn')

  if (status === 'signedOut' || status === 'needsProfile') return <Navigate to={signInPath('/dashboard')} replace />
  if (shop.data === undefined) {
    return <div className="skeleton mt-4 h-96 rounded-[1.75rem]" role="status" aria-label="Loading your shop" />
  }
  if (shop.data?.status !== 'approved') return <Navigate to="/post" replace />

  return <Dashboard shop={shop.data} />
}

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties

function Stat({ icon: Icon, label, value, index }: { icon: LucideIcon; label: string; value: string; index: number }) {
  return (
    <li className="card enter p-3.5" style={delay(index * 60)}>
      <span className="bg-brand-soft text-brand-ink grid size-9 place-items-center rounded-xl">
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <p className="mt-2 text-xl font-extrabold tracking-tight">{value}</p>
      <p className="text-muted text-[11px] font-bold">{label}</p>
    </li>
  )
}

const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short' })

function SalesChart({ summary }: { summary: SalesSummary }) {
  const most = Math.max(...summary.days.map((day) => day.total), 1)
  return (
    <section className="card p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="display text-lg">Sales, last 7 days</h2>
        <p className="text-muted text-xs font-bold">30 days: {formatRupees(summary.month)}</p>
      </div>
      <ol className="flex h-36 items-end gap-1.5">
        {summary.days.map((day, index) => (
          <li key={day.date.toISOString()} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="text-muted text-[10px] font-bold">{day.total ? formatRupees(day.total) : ''}</span>
            <span
              aria-hidden="true"
              className="bar w-full rounded-t-lg"
              style={{ height: `${Math.max((day.total / most) * 100, 3)}%`, ...delay(index * 60) }}
            />
            <span className="text-muted text-[10px] font-bold">{index === 6 ? 'Today' : weekday.format(day.date)}</span>
            <span className="sr-only">{formatRupees(day.total)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

const filters = [
  { id: 'new', label: 'New', match: (order: Order) => order.status === 'requested' },
  { id: 'accepted', label: 'Accepted', match: (order: Order) => order.status === 'accepted' },
  { id: 'done', label: 'Done', match: (order: Order) => order.status === 'completed' },
  { id: 'all', label: 'All', match: () => true },
] as const

const done: Record<OrderAction, string> = {
  accept: 'Order accepted',
  decline: 'Order declined',
  complete: 'Marked as done',
  cancel: 'Order cancelled',
  paid: 'Marked as paid',
  unpaid: 'Marked as not paid',
}

function OrderCard({ order, onDecline }: { order: Order; onDecline: () => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const sale = order.status === 'accepted' || order.status === 'completed'
  const hello = `Hi ${order.buyerName}, about your order of ${order.quantity} × ${order.title}.`

  const act = async (action: OrderAction) => {
    setBusy(true)
    try {
      await (await market()).updateOrder(order.id, action)
      await refresh()
      toast(done[action])
    } catch (error) {
      toast(error instanceof Error ? error.message : "Couldn't update the order", 'error')
    }
    setBusy(false)
  }

  return (
    <li className="card enter p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-bold">{order.buyerName}</p>
        <StatusPill order={order} />
      </div>
      <OrderSummary order={order} />
      <div className="mt-3 flex flex-wrap gap-2">
        {order.status === 'requested' && (
          <>
            <button type="button" className="btn btn-primary flex-1 cursor-pointer" disabled={busy} onClick={() => act('accept')}>
              <Check className="size-4" aria-hidden="true" />
              Accept
            </button>
            <button type="button" className="btn btn-outline cursor-pointer" disabled={busy} onClick={onDecline}>
              Decline
            </button>
          </>
        )}
        {order.status === 'accepted' && (
          <>
            <button type="button" className="btn btn-primary flex-1 cursor-pointer" disabled={busy} onClick={() => act('complete')}>
              <PackageCheck className="size-4" aria-hidden="true" />
              Mark done
            </button>
            <button type="button" className="btn btn-outline cursor-pointer" disabled={busy} onClick={onDecline}>
              Cancel order
            </button>
          </>
        )}
        {sale && (
          <button type="button" className="btn btn-soft cursor-pointer" disabled={busy} onClick={() => act(order.paid ? 'unpaid' : 'paid')}>
            <Banknote className="size-4" aria-hidden="true" />
            {order.paid ? 'Mark not paid' : 'Mark paid'}
          </button>
        )}
        <a
          href={`https://wa.me/${order.buyerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(hello)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`WhatsApp ${order.buyerName}`}
          className="btn btn-outline size-11 p-0"
        >
          <MessageCircle className="size-5" aria-hidden="true" />
        </a>
      </div>
    </li>
  )
}

function ListingRow({ listing, now, onDelete }: { listing: Listing; now: Date; onDelete: () => void }) {
  const toast = useToast()
  const open = isOpen(listing, now)
  const [busy, setBusy] = useState(false)
  const stock = listing.soldOut
    ? 'Sold out'
    : !open
      ? 'Orders closed'
      : listing.quantityLeft !== undefined
        ? `${listing.quantityLeft} left`
        : 'Available'

  const toggle = async () => {
    setBusy(true)
    try {
      await (await market()).setSoldOut(listing.id, !listing.soldOut)
      await refresh()
      toast(listing.soldOut ? 'Available again' : 'Marked sold out')
    } catch (error) {
      toast(error instanceof Error ? error.message : "Couldn't change it", 'error')
    }
    setBusy(false)
  }
  // With nothing left, or past the cut-off, only new numbers or a new time can reopen it.
  const needsEdit = listing.quantityLeft === 0 || (!listing.soldOut && !open)

  return (
    <li className="card enter p-3">
      <Link to={`/listing/${listing.id}`} viewTransition className="flex items-center gap-3">
        <Photo image={listing.images[0]} sizes="64px" className={`size-16 shrink-0 rounded-xl ${open ? '' : 'opacity-55 grayscale'}`} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            {listing.diet && <DietMark diet={listing.diet} />}
            <span className="truncate text-sm font-extrabold">{listing.title}</span>
          </span>
          <span className="text-muted block text-xs">
            {formatPrice(listing)} · {listing.images.length} {listing.images.length === 1 ? 'photo' : 'photos'}
          </span>
          <span className={`block text-xs font-bold ${open ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
            {stock}
          </span>
        </span>
        <Eye className="text-muted size-4 shrink-0" aria-hidden="true" />
      </Link>
      <div className="mt-2.5 flex gap-2">
        {needsEdit ? (
          <Link to={`/post/${listing.id}`} viewTransition className="btn btn-soft flex-1">
            <RefreshCw className="size-4" aria-hidden="true" />
            Restock
          </Link>
        ) : (
          <button type="button" className="btn btn-soft flex-1 cursor-pointer" disabled={busy} onClick={toggle}>
            {listing.soldOut ? <PackageOpen className="size-4" aria-hidden="true" /> : <PackageX className="size-4" aria-hidden="true" />}
            {listing.soldOut ? 'Available again' : 'Sold out'}
          </button>
        )}
        <Link to={`/post/${listing.id}`} viewTransition className="btn btn-outline" aria-label={`Edit ${listing.title}`}>
          <Pencil className="size-4" aria-hidden="true" />
          Edit
        </Link>
        <button type="button" className="btn btn-outline size-11 cursor-pointer p-0" aria-label={`Delete ${listing.title}`} onClick={onDelete}>
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}

/** Orders placed by others arrive without telling the app, so ask again on each look. */
function useFreshOrders() {
  useEffect(() => {
    const reload = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    reload()
    document.addEventListener('visibilitychange', reload)
    return () => document.removeEventListener('visibilitychange', reload)
  }, [])
}

function Dashboard({ shop }: { shop: Shop }) {
  const toast = useToast()
  const orders = shopOrders.use()
  const asked = enquiries.use()
  const { listings } = useCatalogue()
  const now = useNow(listings)
  const [tab, setTab] = useState<'orders' | 'listings'>('orders')
  const [chosen, setChosen] = useState<(typeof filters)[number]['id'] | null>(null)
  const [confirm, setConfirm] = useState<{ order: Order } | { listing: Listing } | null>(null)
  useFreshOrders()

  const all = orders.data ?? []
  const summary = salesSummary(all, now)
  const mine = listings?.filter((listing) => listing.sellerId === shop.id) ?? []
  const waiting = all.filter(filters[0].match).length
  // Start on new orders when there are any, otherwise show everything.
  const filter = chosen ?? (waiting > 0 ? 'new' : 'all')
  const shown = all.filter(filters.find((item) => item.id === filter)!.match)

  const carryOut = async () => {
    const target = confirm!
    setConfirm(null)
    try {
      if ('order' in target) await (await market()).updateOrder(target.order.id, 'decline')
      else await (await market()).removeListing(target.listing.id)
      await refresh()
      toast('order' in target ? 'Order declined' : 'Listing deleted')
    } catch (error) {
      toast(error instanceof Error ? error.message : "Couldn't do that. Try again.", 'error')
    }
  }

  const tabButton = (id: typeof tab, label: string) => (
    <button
      type="button"
      aria-pressed={tab === id}
      onClick={() => setTab(id)}
      className={`btn flex-1 cursor-pointer ${tab === id ? 'bg-surface shadow-[var(--shadow-md)]' : 'text-muted'}`}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-5 pt-2 md:pt-6">
      <header className="tint-panel enter rounded-3xl p-5 sm:p-7">
        <p className="eyebrow">Your shop</p>
        <h1 className="display mt-1 text-[1.65rem] sm:text-3xl">{shop.shopName}</h1>
        <p className="text-muted mt-1 text-sm">
          {waiting === 0 ? 'No orders waiting for you.' : `${waiting} ${waiting === 1 ? 'order is' : 'orders are'} waiting for your answer.`}
        </p>
        {shop.sample && <p className="text-brand-ink mt-1 text-xs font-bold">Demo shop: these orders are made up.</p>}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
          <Link to="/post/new" viewTransition className="btn btn-primary">
            <Plus className="size-4" aria-hidden="true" />
            New listing
          </Link>
          <Link to={`/shop/${shop.id}`} viewTransition className="btn btn-outline">
            <Eye className="size-4" aria-hidden="true" />
            View shop
          </Link>
        </div>
      </header>

      {orders.failed && (
        <div role="alert" className="card flex items-center justify-between gap-3 p-3.5">
          <p className="text-sm font-bold">Couldn't load your orders.</p>
          <button type="button" className="btn btn-primary cursor-pointer" onClick={() => void shopOrders.reload()}>
            Try again
          </button>
        </div>
      )}

      {orders.data === undefined ? (
        <div className="skeleton h-64 rounded-[1.75rem]" role="status" aria-label="Loading orders" />
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Sales at a glance">
            <Stat index={0} icon={IndianRupee} label="Sales today" value={formatRupees(summary.today)} />
            <Stat index={1} icon={TrendingUp} label="Sales, 7 days" value={formatRupees(summary.week)} />
            <Stat index={2} icon={Wallet} label="To collect" value={formatRupees(summary.unpaid)} />
            <Stat index={3} icon={Users} label="Enquiries, 7 days" value={String(asked.data ?? 0)} />
          </ul>

          <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
            {/* On phones the orders come first, so a waiting one is answered without scrolling past charts. */}
            <div className="order-2 min-w-0 space-y-5 lg:order-1">
              <SalesChart summary={summary} />
              {summary.top.length > 0 && (
                <section className="card p-4">
                  <h2 className="display mb-2 text-lg">Best sellers, 30 days</h2>
                  <ol className="divide-line divide-y">
                    {summary.top.map((item) => (
                      <li key={item.title} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <span className="min-w-0 truncate font-bold">{item.title}</span>
                        <span className="text-muted shrink-0 text-xs font-bold">
                          {item.quantity} sold · {formatRupees(item.total)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>

            <div className="order-1 min-w-0 space-y-3 lg:order-2">
              <div className="bg-raised flex gap-1 rounded-2xl p-1">
                {tabButton('orders', `Orders${waiting ? ` (${waiting} new)` : ''}`)}
                {tabButton('listings', listings ? `My listings (${mine.length})` : 'My listings')}
              </div>

              {tab === 'orders' ? (
                <>
                  <ul className="flex gap-2 overflow-x-auto" data-scroll-x aria-label="Show orders">
                    {filters.map((item) => (
                      <li key={item.id} className="shrink-0">
                        <button
                          type="button"
                          aria-pressed={filter === item.id}
                          onClick={() => setChosen(item.id)}
                          className={`btn cursor-pointer px-3.5 text-[13px] ${filter === item.id ? 'btn-selected' : 'btn-outline'}`}
                        >
                          {item.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {shown.length === 0 ? (
                    <EmptyState
                      icon={PackageOpen}
                      title={all.length === 0 ? 'No orders yet' : 'Nothing here'}
                      text={all.length === 0 ? 'Share your shop with neighbours to get the first one.' : 'Pick another filter.'}
                    />
                  ) : (
                    <ul className="space-y-3" aria-label="Orders">
                      {shown.map((order) => (
                        <OrderCard key={order.id} order={order} onDecline={() => setConfirm({ order })} />
                      ))}
                    </ul>
                  )}
                </>
              ) : !listings ? (
                <div className="skeleton h-32 rounded-2xl" role="status" aria-label="Loading your listings" />
              ) : mine.length === 0 ? (
                <EmptyState icon={PackageOpen} title="Nothing listed yet" text="Post your first item with a few photos.">
                  <Link to="/post/new" viewTransition className="btn btn-primary">
                    New listing
                  </Link>
                </EmptyState>
              ) : (
                <ul className="space-y-3" aria-label="My listings">
                  {mine.map((listing) => (
                    <ListingRow key={listing.id} listing={listing} now={now} onDelete={() => setConfirm({ listing })} />
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}

      <Sheet
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm && 'listing' in confirm ? 'Delete this listing?' : 'Decline this order?'}
      >
        <p className="text-muted mb-4 text-sm">
          {confirm && 'listing' in confirm
            ? `${confirm.listing.title} and its photos are removed. Past orders are kept.`
            : confirm && `${confirm.order.buyerName} will see it as declined.`}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-outline cursor-pointer" onClick={() => setConfirm(null)}>
            Keep it
          </button>
          <button type="button" className="btn btn-primary cursor-pointer" onClick={carryOut}>
            {confirm && 'listing' in confirm ? 'Yes, delete' : 'Yes, decline'}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
