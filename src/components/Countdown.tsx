import { useSecond } from '../lib/clock'
import { closingLabel, countdown } from '../lib/listings'

/** Ticks every second while less than a day is left. Screen readers get the calm wording. */
export function Countdown({
  closesAt,
  prefix,
  className = '',
}: {
  closesAt: string
  /** Words before the ticking time, such as "Closes in". Left out when a date is shown instead. */
  prefix?: string
  className?: string
}) {
  useSecond()
  const now = new Date()
  const left = countdown(closesAt, now)
  const label = closingLabel(closesAt, now)

  return (
    <span className={className}>
      <span aria-hidden="true" className="tabular-nums">
        {left ? (
          <>
            {prefix && `${prefix} `}
            {left.slice(0, -3)}
            {/* The key replays the little roll animation on every second. */}
            <span key={left} className="tick">
              {left.slice(-3)}
            </span>
          </>
        ) : (
          label
        )}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  )
}
