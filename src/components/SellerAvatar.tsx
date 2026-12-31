import type { Seller } from '../data/types'

const gradients = [
  'from-orange-500 to-red-700',
  'from-amber-500 to-orange-700',
  'from-rose-500 to-pink-800',
  'from-sky-600 to-blue-900',
  'from-violet-600 to-indigo-900',
  'from-emerald-600 to-teal-900',
]

const sizes = {
  xs: 'size-5 text-[8px]',
  md: 'size-11 text-sm',
  lg: 'size-16 text-lg',
}

export function initialsOf(shopName: string): string {
  return shopName
    .split(/\s+/)
    .filter((word) => word !== 'and' && word !== '&')
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
}

/** Coloured initials. The colour follows the seller, so it stays the same everywhere. */
export function SellerAvatar({ seller, size = 'md' }: { seller: Seller; size?: keyof typeof sizes }) {
  const hash = [...seller.id].reduce((total, letter) => total + letter.charCodeAt(0), 0)

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-linear-to-br font-extrabold text-white ${gradients[hash % gradients.length]} ${sizes[size]}`}
    >
      {initialsOf(seller.shopName)}
    </span>
  )
}
