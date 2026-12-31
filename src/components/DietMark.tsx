import { dietLabels } from '../data/labels'
import type { Diet } from '../data/types'

const looks: Record<Diet, { frame: string; shape: string }> = {
  veg: { frame: 'border-green-700', shape: 'rounded-full bg-green-700' },
  egg: { frame: 'border-amber-500', shape: 'rounded-full bg-amber-500' },
  nonveg: { frame: 'border-amber-900', shape: 'bg-amber-900 [clip-path:polygon(50%_0,100%_100%,0_100%)]' },
}

/** The square mark used on Indian food: a green dot for veg, a brown triangle for non-veg. */
export function DietMark({ diet, decorative = false }: { diet: Diet; decorative?: boolean }) {
  const { frame, shape } = looks[diet]
  // Decorative when the words are written beside it.
  const name = decorative
    ? { 'aria-hidden': true }
    : { role: 'img', 'aria-label': dietLabels[diet], title: dietLabels[diet] }

  return (
    <span {...name} className={`grid size-3.5 shrink-0 place-items-center rounded-[3px] border-[1.5px] bg-white ${frame}`}>
      <span className={`size-1.5 ${shape}`} />
    </span>
  )
}
