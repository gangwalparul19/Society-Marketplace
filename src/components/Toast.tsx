import { Check, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ToastContext, type ToastTone } from './toast-context'

interface Message {
  id: number
  text: string
  tone: ToastTone
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null)
  const show = useCallback(
    (text: string, tone: ToastTone = 'success') => setMessage({ id: Date.now(), text, tone }),
    [],
  )

  /*
   * An open sheet covers everything outside itself, so a message raised while one stays open
   * has to be shown inside it. This runs after the sheets' own effects, so a sheet that is
   * closing no longer counts as open.
   */
  const [dialog, setDialog] = useState<Element | null>(null)

  useEffect(() => {
    if (!message) return
    const open = document.querySelector('dialog[open]')
    setDialog(open)
    const leave = () => setDialog(null)
    open?.addEventListener('close', leave)
    const timer = setTimeout(() => setMessage(null), 3500)
    return () => {
      clearTimeout(timer)
      open?.removeEventListener('close', leave)
    }
  }, [message])

  const bubble = message && (
    <p
      key={message.id}
      className="toast-enter bg-ink text-page flex items-center gap-2.5 rounded-2xl py-2.5 pr-4 pl-2.5 text-sm font-bold shadow-[var(--shadow-lg)]"
    >
      <span
        aria-hidden="true"
        className={`grid size-7 shrink-0 place-items-center rounded-full ${
          message.tone === 'error' ? 'bg-red-600 text-white' : 'logo'
        }`}
      >
        {message.tone === 'error' ? <TriangleAlert className="size-4" /> : <Check className="size-4" />}
      </span>
      {message.text}
    </p>
  )
  const layer = 'pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4'

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" className={`${layer} bottom-[calc(6.25rem+env(safe-area-inset-bottom))] lg:bottom-6`}>
        {!dialog && bubble}
      </div>
      {/* At the top, so it does not cover the sheet it is talking about. */}
      {dialog &&
        bubble &&
        createPortal(
          <div role="alert" className={`${layer} top-[calc(1rem+env(safe-area-inset-top))]`}>
            {bubble}
          </div>,
          dialog,
        )}
    </ToastContext.Provider>
  )
}
