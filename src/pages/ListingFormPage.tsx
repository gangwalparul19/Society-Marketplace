import { PackageX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { useAuth } from '../components/auth-context'
import { DietMark } from '../components/DietMark'
import { EmptyState } from '../components/EmptyState'
import { Choice, Field, FormError, inputClass } from '../components/Field'
import { PhotoPicker } from '../components/PhotoPicker'
import { useToast } from '../components/toast-context'
import { categories } from '../data/categories'
import { dietLabels, handoverLabels } from '../data/labels'
import { market, myShop, refresh, useCatalogue } from '../data/repository'
import type { Diet, DraftImage, Handover, Listing, ListingDraft, ListingType, PriceKind, Shop } from '../data/types'
import { signInPath } from '../lib/auth/next'
import { useDocumentTitle } from '../lib/hooks'
import { listingProblem } from '../lib/validate'

/** Posting a new listing, or editing one. Only approved sellers get the form. */
export function ListingFormPage() {
  const { id } = useParams()
  useDocumentTitle(id ? 'Edit listing' : 'New listing')
  const { status } = useAuth()
  const shop = myShop.use(status === 'signedIn')
  const { listings } = useCatalogue()

  if (status === 'signedOut' || status === 'needsProfile') return <Navigate to={signInPath('/post')} replace />
  if (shop.data === undefined || (id && !listings)) {
    return <div className="skeleton mx-auto mt-4 h-96 max-w-lg rounded-[1.75rem]" role="status" aria-label="Loading" />
  }
  if (shop.data?.status !== 'approved') return <Navigate to="/post" replace />

  const existing = listings?.find((listing) => listing.id === id && listing.sellerId === shop.data!.id)
  if (id && !existing) {
    return (
      <div className="pt-4">
        <EmptyState icon={PackageX} title="Not one of your listings" text="It may have been deleted.">
          <Link to="/dashboard" viewTransition className="btn btn-primary">
            Back to your shop
          </Link>
        </EmptyState>
      </div>
    )
  }

  return <ListingForm key={id ?? 'new'} shop={shop.data} existing={existing} />
}

/** An ISO time as the value of a date-and-time box, in the phone's own time. */
function toLocalInput(iso: string | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

const units: Record<ListingType, string> = {
  food: 'per plate',
  product: 'per piece',
  service: 'per month',
  secondhand: 'for the set',
}

function ListingForm({ shop, existing }: { shop: Shop; existing?: Listing }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [type, setType] = useState<ListingType>(existing?.type ?? 'food')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [priceKind, setPriceKind] = useState<PriceKind>(existing?.priceKind ?? 'fixed')
  const [price, setPrice] = useState(existing?.price?.toString() ?? '')
  const [unit, setUnit] = useState(existing?.unit ?? '')
  const [diet, setDiet] = useState<Diet | undefined>(existing?.diet)
  const [handover, setHandover] = useState<Handover | undefined>(existing?.handover)
  const [condition, setCondition] = useState(existing?.condition ?? '')
  const [closesAt, setClosesAt] = useState(() => toLocalInput(existing?.closesAt))
  const [quantity, setQuantity] = useState(existing?.quantityLeft?.toString() ?? '')
  const [photos, setPhotos] = useState<DraftImage[]>(() =>
    (existing?.images ?? []).map((image) => ({ kind: 'saved', image })),
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const goods = type !== 'service'
  const timed = type === 'food' || type === 'product'

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const draft: ListingDraft = {
      type,
      title: title.trim(),
      description: description.trim(),
      priceKind,
      price: priceKind === 'ask' ? undefined : Number(price),
      unit: priceKind === 'ask' ? undefined : unit.trim() || undefined,
      diet: type === 'food' ? diet : undefined,
      handover: goods ? handover : undefined,
      condition: type === 'secondhand' ? condition.trim() || undefined : undefined,
      closesAt: timed && closesAt ? new Date(closesAt).toISOString() : undefined,
      // One of a kind unless the seller says otherwise.
      quantityLeft: !goods ? undefined : quantity !== '' ? Number(quantity) : type === 'secondhand' ? 1 : undefined,
    }
    const problem = listingProblem(draft, photos.length, new Date())
    if (problem) return setError(problem)
    setError('')
    setBusy(true)
    try {
      const id = await (await market()).saveListing(shop.id, draft, photos, existing?.id)
      await refresh()
      toast(existing ? 'Changes saved' : 'Your listing is live')
      navigate(`/listing/${id}`, { replace: true, viewTransition: true })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn't save. Try again.")
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 pt-2 md:pt-6 lg:max-w-5xl lg:space-y-5 lg:pt-8">
      <h1 className="display enter text-[1.65rem] sm:text-3xl">{existing ? 'Edit listing' : 'New listing'}</h1>
      {/* Laptops: photos stay in view on the left while the details are filled in on the right. */}
      <form
        onSubmit={save}
        noValidate
        className="card enter space-y-4 p-4 sm:p-6 lg:grid lg:grid-cols-[21rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0 lg:p-8"
      >
        <div className="lg:sticky lg:top-24">
          <PhotoPicker photos={photos} onChange={setPhotos} />
        </div>
        <div className="space-y-4">
          <Choice
            label="What is it?"
            value={type}
            onChange={setType}
            options={categories.map((category) => ({ value: category.id, label: category.label }))}
          />
          <Field label="Name" maxLength={80} placeholder="Veg thali lunch" value={title} onChange={(event) => setTitle(event.target.value)} />
          <label className="block">
            <span className="mb-1.5 block text-sm font-extrabold">Description</span>
            <textarea rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} className={`${inputClass} py-3`} />
          </label>

          {type === 'food' && (
            <Choice
              label="Veg or not"
              value={diet}
              onChange={setDiet}
              options={(['veg', 'egg', 'nonveg'] as const).map((value) => ({
                value,
                label: (
                  <>
                    <DietMark diet={value} decorative />
                    {dietLabels[value]}
                  </>
                ),
              }))}
            />
          )}

          <Choice
            label="Price"
            value={priceKind}
            onChange={setPriceKind}
            options={[
              { value: 'fixed', label: 'Fixed' },
              { value: 'from', label: 'Starts from' },
              { value: 'ask', label: 'Ask me' },
            ]}
          />
          {priceKind !== 'ask' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rupees" inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} />
              <Field label="For (optional)" maxLength={30} placeholder={units[type]} value={unit} onChange={(event) => setUnit(event.target.value)} />
            </div>
          )}
          {goods && priceKind !== 'fixed' && (
            <p className="text-muted text-xs">Buyers order in the app only when the price is fixed. Others message you.</p>
          )}

          {goods && (
            <Choice
              label="How do buyers get it?"
              value={handover}
              onChange={setHandover}
              options={(['pickup', 'delivery', 'both'] as const).map((value) => ({ value, label: handoverLabels[value] }))}
            />
          )}
          {type === 'secondhand' && (
            <Field label="Condition" maxLength={40} placeholder="Used for 1 year" value={condition} onChange={(event) => setCondition(event.target.value)} />
          )}
          {goods && (
            <Field
              label="How many do you have? (optional)"
              inputMode="numeric"
              hint={type === 'secondhand' ? 'Left empty, this counts as one.' : 'Left empty, there is no limit.'}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          )}
          {timed && (
            <Field
              label="Stop taking orders at (optional)"
              type="datetime-local"
              value={closesAt}
              onChange={(event) => setClosesAt(event.target.value)}
            />
          )}

          <FormError>{error}</FormError>
          <button type="submit" className="btn btn-primary min-h-13 w-full cursor-pointer text-base" disabled={busy}>
            {busy ? 'Saving…' : existing ? 'Save changes' : 'Post listing'}
          </button>
          <Link to="/dashboard" viewTransition className="btn btn-outline w-full">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
