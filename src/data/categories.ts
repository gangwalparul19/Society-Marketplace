import { Recycle, ShoppingBag, UtensilsCrossed, Wrench, type LucideIcon } from 'lucide-react'
import type { ArtKind, ListingType } from './types'

export interface Category {
  id: ListingType
  label: string
  examples: string
  icon: LucideIcon
  /** Colours of the icon bubble, in light and dark. */
  tint: string
  photo: ArtKind
}

export const categories: Category[] = [
  {
    id: 'food',
    label: 'Home food',
    examples: 'Tiffin, biryani, cakes, pickles',
    icon: UtensilsCrossed,
    tint: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
    photo: 'biryani',
  },
  {
    id: 'product',
    label: 'Products',
    examples: 'Clothes, crafts, candles, groceries',
    icon: ShoppingBag,
    tint: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
    photo: 'candles',
  },
  {
    id: 'service',
    label: 'Services',
    examples: 'Tuition, mehendi, stitching, repairs',
    icon: Wrench,
    tint: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
    photo: 'stitching',
  },
  {
    id: 'secondhand',
    label: 'Second-hand',
    examples: 'Furniture, books, cycles, appliances',
    icon: Recycle,
    tint: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    photo: 'bicycle',
  },
]

export const categoryById = (id: ListingType) => categories.find((category) => category.id === id)!
