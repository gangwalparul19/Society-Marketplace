import type { Diet, Handover } from './types'

export const dietLabels: Record<Diet, string> = { veg: 'Veg', egg: 'Contains egg', nonveg: 'Non-veg' }

export const handoverLabels: Record<Handover, string> = {
  pickup: 'Pickup',
  delivery: 'Delivery',
  both: 'Pickup or delivery',
}
