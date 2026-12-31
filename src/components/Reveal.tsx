import type { CSSProperties, ElementType, ReactNode } from 'react'
import { useSeenOnScreen } from '../lib/motion'

/** Fades and lifts its content in the first time it scrolls into view. */
export function Reveal({
  as: Tag = 'div',
  delay = 0,
  className = '',
  children,
}: {
  as?: ElementType
  delay?: number
  className?: string
  children: ReactNode
}) {
  const [ref, seen] = useSeenOnScreen<HTMLElement>()
  return (
    <Tag ref={ref} className={`reveal ${seen ? 'is-in' : ''} ${className}`} style={{ '--delay': `${delay}ms` } as CSSProperties}>
      {children}
    </Tag>
  )
}
