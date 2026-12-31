import { ShoppingBag } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { useAuth } from '../components/auth-context'
import { EmptyState } from '../components/EmptyState'
import { OrderSummary, StatusPill } from '../components/OrderStatus'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { market, myOrders, refresh, sellerById, useCatalogue } from '../data/repository'
import type { Order } from '../data/types'
import { signInPath } from '../lib/auth/next'
import { useDocumentTitle } from '../lib/hooks'

/** The orders this person has placed. */
export function OrdersPage() {
  useDocumentTitle('My orders')
  const { status } = useAuth()
  const toast = useToast()
  const orders = myOrders.use(status === 'signedIn')
  const { loaded } = useCatalogue()
  const [cancelling, setCancelling] = useState<Order | null>(null)

  // A seller's answer arrives without telling the app, so ask again on each visit.
  useEffect(() => {
    if (status === 'signedIn') void refresh()
  }, [status])

  if (status === 'signedOut' || status === 'needsProfile') return <Navigate to={signInPath('/orders')} replace />

  const cancel = async () => {
    const order = cancelling!
    setCancelling(null)
    try {
      await (await market()).updateOrder(order.id, 'cancel')
      await refresh()
      toast('Order cancelled')
    } catch (error) {
      toast(error instanceof Error ? error.message : "Couldn't cancel. Try again.", 'error')
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 pt-2 md:pt-6 lg:max-w-5xl lg:space-y-5 lg:pt-8">
      <h1 className="display enter text-[1.65rem] sm:text-3xl">My orders</h1>

      {orders.data === undefined || !loaded ? (
        orders.failed ? (
          <div role="alert" className="card space-y-3 p-4 text-center">
            <p className="text-sm font-bold">Couldn't load your orders.</p>
            <button type="button" className="btn btn-primary cursor-pointer" onClick={() => void myOrders.reload()}>
              Try again
            </button>
          </div>
        ) : (
          <div className="skeleton h-40 rounded-2xl" role="status" aria-label="Loading your orders" />
        )
      ) : orders.data.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No orders yet" text="Order something from a neighbour and follow it here.">
          <Link to="/" viewTransition className="btn btn-primary">
            See what's available
          </Link>
        </EmptyState>
      ) : (
        <ul className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0" aria-label="Orders">
          {orders.data.map((order) => {
            const seller = sellerById(order.sellerId)
            return (
              <li key={order.id} className="card enter p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <Link to={`/shop/${order.sellerId}`} viewTransition className="min-w-0 truncate py-1 text-sm font-bold underline underline-offset-2">
                    {seller.shopName}
                  </Link>
                  <StatusPill order={order} />
                </div>
                <OrderSummary order={order} />
                <div className="mt-3 flex gap-2">
                  {order.listingId && (
                    <Link to={`/listing/${order.listingId}`} viewTransition className="btn btn-soft flex-1">
                      View item
                    </Link>
                  )}
                  {order.status === 'requested' && (
                    <button type="button" className="btn btn-outline cursor-pointer" onClick={() => setCancelling(order)}>
                      Cancel order
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Sheet open={cancelling !== null} onClose={() => setCancelling(null)} title="Cancel this order?">
        <p className="text-muted mb-4 text-sm">The seller has not answered yet. You can order again later.</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-outline cursor-pointer" onClick={() => setCancelling(null)}>
            Keep it
          </button>
          <button type="button" className="btn btn-primary cursor-pointer" onClick={cancel}>
            Yes, cancel
          </button>
        </div>
      </Sheet>
    </div>
  )
}
