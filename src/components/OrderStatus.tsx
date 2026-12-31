import type { Order, OrderStatus } from '../data/types'
import { formatRupees } from '../lib/listings'
import { orderTotal } from '../lib/orders'

const looks: Record<OrderStatus, { label: string; tint: string }> = {
  requested: { label: 'Waiting', tint: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  accepted: { label: 'Accepted', tint: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' },
  completed: { label: 'Done', tint: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  declined: { label: 'Declined', tint: 'bg-raised text-muted' },
  cancelled: { label: 'Cancelled', tint: 'bg-raised text-muted' },
}

const pill = 'shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] leading-none font-extrabold'

const when = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export function StatusPill({ order }: { order: Order }) {
  const { label, tint } = looks[order.status]
  const sale = order.status === 'accepted' || order.status === 'completed'
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {sale && (
        <span className={`${pill} ${order.paid ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
          {order.paid ? 'Paid' : 'Not paid'}
        </span>
      )}
      <span className={`${pill} ${tint}`}>{label}</span>
    </span>
  )
}

/** What was ordered, how much it comes to and how it changes hands. */
export function OrderSummary({ order }: { order: Order }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-sm leading-snug font-extrabold">
          {order.quantity} × {order.title}
        </h3>
        <p className="shrink-0 text-base font-extrabold">{formatRupees(orderTotal(order))}</p>
      </div>
      <p className="text-muted mt-1 text-xs">
        {order.handover === 'delivery' ? `Deliver to ${order.deliverTo}` : 'Pickup'} · {when.format(new Date(order.createdAt))}
      </p>
      {order.note && <p className="bg-raised mt-2 rounded-xl px-3 py-2 text-xs">“{order.note}”</p>}
    </>
  )
}
