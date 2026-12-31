import { Check, Plus } from 'lucide-react'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Seller } from '../data/types'
import { saveFollow, toggleFollow, useFollows } from '../lib/follows'
import { useAuth } from './auth-context'
import { SellerAvatar } from './SellerAvatar'
import { useToast } from './toast-context'

export function FollowButton({ seller }: { seller: Seller }) {
  const following = useFollows().includes(seller.id)
  const toast = useToast()
  const signedIn = useAuth().status === 'signedIn'
  const [celebration, setCelebration] = useState(0)

  return (
    <button
      type="button"
      className={`btn shrink-0 overflow-visible px-3.5 ${following ? 'btn-outline' : 'btn-soft'}`}
      aria-pressed={following}
      aria-label={`Follow ${seller.shopName}`}
      onClick={() => {
        const added = toggleFollow(seller.id)
        if (added) setCelebration((count) => count + 1)
        toast(added ? `Following ${seller.shopName}` : `Unfollowed ${seller.shopName}`)
        if (!signedIn) return
        saveFollow(seller.id, added).catch((error) => {
          console.error(error)
          toggleFollow(seller.id)
          toast("Couldn't save that. Try again.", 'error')
        })
      }}
    >
      <span key={String(following)} className="pop flex items-center gap-1.5">
        {following ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
        {following ? 'Following' : 'Follow'}
      </span>
      {following && celebration > 0 && (
        <span key={celebration} className="burst" aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => (
            <i key={index} style={{ '--n': index } as CSSProperties} />
          ))}
        </span>
      )}
    </button>
  )
}

export function SellerRow({ seller, detail, children }: { seller: Seller; detail: string; children?: ReactNode }) {
  return (
    <div className="card h-full p-3.5">
      <div className="flex items-center gap-3">
        <Link to={`/shop/${seller.id}`} viewTransition className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
          <SellerAvatar seller={seller} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm leading-snug font-extrabold">{seller.shopName}</span>
            <span className="text-muted line-clamp-2 text-xs leading-snug">{detail}</span>
          </span>
        </Link>
        <FollowButton seller={seller} />
      </div>
      {children}
    </div>
  )
}
