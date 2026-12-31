import { BadgeCheck, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../components/auth-context'
import { EmptyState } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { applications, market, refresh } from '../data/repository'
import type { Shop } from '../data/types'
import { useDocumentTitle } from '../lib/hooks'

/** Where the admin approves sellers. The database refuses everyone else, whatever this shows. */
export function AdminPage() {
  useDocumentTitle('Approve sellers')
  const { status, profile, preview } = useAuth()
  const toast = useToast()
  const admin = status === 'signedIn' && profile?.admin === true
  const waiting = applications.use(admin)
  const [rejecting, setRejecting] = useState<Shop | null>(null)

  if (status === 'loading') return <div className="skeleton mt-4 h-40 rounded-2xl" role="status" aria-label="Loading" />
  if (!admin) {
    return (
      <div className="pt-4">
        <EmptyState icon={ShieldAlert} title="Admins only" text="This screen is for the person who approves sellers.">
          <Link to="/" viewTransition className="btn btn-primary">
            Go to Today
          </Link>
        </EmptyState>
      </div>
    )
  }

  const decide = async (shop: Shop, approve: boolean) => {
    setRejecting(null)
    try {
      await (await market()).decide(shop.id, approve)
      await refresh()
      toast(approve ? `${shop.shopName} can now sell` : `${shop.shopName} was not approved`)
    } catch (error) {
      toast(error instanceof Error ? error.message : "Couldn't save that. Try again.", 'error')
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 pt-2 md:pt-6 lg:max-w-5xl lg:pt-8">
      <h1 className="display enter text-[1.65rem] sm:text-3xl">Approve sellers</h1>
      <p className="text-muted text-sm">
        Before approving, check that the code arrived from the number shown, and that the person lives in the society.
        {preview && ' In this preview you are the admin.'}
      </p>

      {waiting.data === undefined ? (
        <div className="skeleton h-40 rounded-2xl" role="status" aria-label="Loading applications" />
      ) : waiting.data.length === 0 ? (
        <EmptyState icon={BadgeCheck} title="No one is waiting" text="New applications show up here." />
      ) : (
        <ul className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
          {waiting.data.map((shop) => (
            <li key={shop.id} className="card enter p-4">
              <h2 className="display text-lg">{shop.shopName}</h2>
              <p className="text-muted text-sm">{shop.about}</p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                {[
                  ['Name', shop.ownerName],
                  ['Flat', `${shop.tower}, ${shop.flat}`],
                  ['WhatsApp', shop.whatsapp],
                  ['Code', shop.code],
                ].map(([term, detail]) => (
                  <div key={term} className="contents">
                    <dt className="text-muted font-semibold">{term}</dt>
                    <dd className="font-bold break-all">{detail}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn btn-primary flex-1 cursor-pointer" onClick={() => decide(shop, true)}>
                  Approve
                </button>
                <button type="button" className="btn btn-outline cursor-pointer" onClick={() => setRejecting(shop)}>
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={rejecting !== null} onClose={() => setRejecting(null)} title="Reject this application?">
        <p className="text-muted mb-4 text-sm">They can correct the details and apply again.</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-outline cursor-pointer" onClick={() => setRejecting(null)}>
            Go back
          </button>
          <button type="button" className="btn btn-primary cursor-pointer" onClick={() => decide(rejecting!, false)}>
            Yes, reject
          </button>
        </div>
      </Sheet>
    </div>
  )
}
