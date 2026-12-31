import type { Seller } from '../data/types'

const gradients = [
  'from-fuchsia-500 to-purple-700',
  'from-indigo-400 to-indigo-700',
  'from-rose-400 to-pink-700',
  'from-sky-500 to-blue-700',
  'from-violet-500 to-violet-800',
  'from-emerald-500 to-teal-700',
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
