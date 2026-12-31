import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyState({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: LucideIcon
  title: string
  text: string
  children?: ReactNode
}) {
  return (
    <div className="card enter flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="float logo grid size-16 place-items-center rounded-[1.35rem]">
        <Icon className="size-8" aria-hidden="true" />
      </span>
      <h2 className="display mt-2 text-xl">{title}</h2>
      <p className="text-muted max-w-xs text-sm">{text}</p>
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}
