import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

/** A bottom sheet on phones and a centred dialog on wider screens. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // A click whose target is the dialog itself landed on the backdrop.
        if (event.target === ref.current) onClose()
      }}
    >
      <div className="p-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <span aria-hidden="true" className="bg-line mx-auto mb-2 block h-1 w-10 rounded-full sm:hidden" />
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2 id={titleId} className="display pt-2 text-xl">
            {title}
          </h2>
          <button type="button" className="btn btn-outline size-11 shrink-0 cursor-pointer p-0" onClick={onClose} aria-label="Close">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
