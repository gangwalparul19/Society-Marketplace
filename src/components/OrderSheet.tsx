import { Minus, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { market, refresh } from '../data/repository'
import type { Listing, Seller } from '../data/types'
import { signInPath } from '../lib/auth/next'
import { formatRupees } from '../lib/listings'
import { maxQuantity } from '../lib/orders'
import { normalizePhone } from '../lib/validate'
import { useAuth } from './auth-context'
import { Choice, Field, FormError } from './Field'
import { Sheet } from './Sheet'
import { useToast } from './toast-context'

const step = 'btn btn-outline size-12 cursor-pointer p-0'

export function OrderSheet({
  open,
  onClose,
  listing,
  seller,
}: {
  open: boolean
  onClose: () => void
  listing: Listing
  seller: Seller
}) {
  const { status, preview } = useAuth()

  // The database refuses orders to its demo shops, so say so before anyone fills in the form.
  // The preview keeps its orders on this device, so there the form can be tried.
  if (seller.sample && !preview) {
    return (
      <Sheet open={open} onClose={onClose} title="This is a demo shop">
        <p className="text-muted text-sm leading-relaxed">
          Ordering is switched off here, because no one runs this shop. With a real shop you choose how many and
          pickup or delivery, the seller confirms in the app, and you pay them directly.
        </p>
        <p className="text-muted mt-2 text-sm">Real neighbours' shops are coming soon.</p>
        <button type="button" className="btn btn-primary mt-4 w-full cursor-pointer" onClick={onClose}>
          Got it
        </button>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onClose={onClose} title={status === 'signedIn' ? 'Place your order' : 'Sign in to order'}>
      {status === 'signedIn' ? (
        // Made afresh on each opening, so an old quantity or error does not come back.
        open && <OrderForm listing={listing} seller={seller} onDone={onClose} />
      ) : (
        <>
          <p className="text-muted mb-4 text-sm">The seller needs to know who the order is from.</p>
          <Link to={signInPath(`/listing/${listing.id}`)} viewTransition className="btn btn-primary w-full">
            {status === 'needsProfile' ? 'Finish signing up' : 'Sign in'}
          </Link>
        </>
      )}
    </Sheet>
  )
}

function OrderForm({ listing, seller, onDone }: { listing: Listing; seller: Seller; onDone: () => void }) {
  const toast = useToast()
  const navigate = useNavigate()
  const [quantity, setQuantity] = useState(1)
  const [handover, setHandover] = useState<'pickup' | 'delivery'>(listing.handover === 'delivery' ? 'delivery' : 'pickup')
  const [deliverTo, setDeliverTo] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const most = maxQuantity(listing)

  const place = async (event: FormEvent) => {
    event.preventDefault()
    if (handover === 'delivery' && !deliverTo.trim()) return setError('Say where to deliver it')
    if (!normalizePhone(phone)) return setError('Enter a 10-digit mobile number')
    setError('')
    setBusy(true)
    try {
      await (await market()).placeOrder({ listingId: listing.id, quantity, handover, deliverTo, phone, note })
      await refresh()
      toast(`Order sent to ${seller.shopName}`)
      onDone()
      navigate('/orders', { viewTransition: true })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn't place the order. Try again.")
      setBusy(false)
    }
  }

  return (
    <form onSubmit={place} noValidate className="max-h-[70dvh] space-y-3 overflow-y-auto pb-1">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm font-extrabold">{listing.title}</p>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" aria-label="One less" className={step} disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}>
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <output aria-label="Quantity" className="w-8 text-center text-lg font-extrabold">
            {quantity}
          </output>
          <button type="button" aria-label="One more" className={step} disabled={quantity >= most} onClick={() => setQuantity(quantity + 1)}>
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {listing.handover === 'both' && (
        <Choice
          label="How will you get it?"
          value={handover}
          onChange={setHandover}
          options={[
            { value: 'pickup', label: `Pick up in ${seller.tower}` },
            { value: 'delivery', label: 'Deliver to me' },
          ]}
        />
      )}
      {handover === 'delivery' && (
        <Field label="Deliver to" placeholder="Tower and flat" maxLength={60} value={deliverTo} onChange={(event) => setDeliverTo(event.target.value)} />
      )}
      <Field
        label="Your WhatsApp number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        hint="Only this seller sees it."
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
      />
      <Field label="Note for the seller (optional)" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />

      {seller.sample && <p className="text-muted text-xs">This is a demo shop, so no one will answer.</p>}
      <FormError>{error}</FormError>

      <div className="flex items-center justify-between gap-3 pt-1">
        <p className="leading-tight">
          <span className="block text-xl font-extrabold">{formatRupees(listing.price! * quantity)}</span>
          <span className="text-muted block text-[11px]">Pay the seller directly</span>
        </p>
        <button type="submit" className="btn btn-primary min-h-13 flex-1 cursor-pointer text-base" disabled={busy}>
          {busy ? 'Sending…' : 'Place order'}
        </button>
      </div>
    </form>
  )
}
