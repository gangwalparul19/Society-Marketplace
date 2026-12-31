import { Handshake, MessageCircle, Search, X } from 'lucide-react'
import { useState } from 'react'
import { appConfig } from '../config'

const KEY = 'how-it-works-hidden'

const steps = [
  { icon: Search, title: 'Find it', text: 'Food, crafts, services and second-hand things from your society.' },
  { icon: MessageCircle, title: 'Order or chat', text: 'Order in the app, or message the seller on WhatsApp.' },
  { icon: Handshake, title: 'Collect and pay', text: 'Pick it up or have it delivered. Pay the seller by UPI or cash.' },
]

const remembered = () => {
  try {
    return localStorage.getItem(KEY) === 'yes'
  } catch {
    return false
  }
}

/** The three steps, for people new to the app, until they close it. */
export function HowItWorks() {
  const [hidden, setHidden] = useState(remembered)
  if (hidden) return null

  const hide = () => {
    setHidden(true)
    try {
      localStorage.setItem(KEY, 'yes')
    } catch {
      // Private browsing: it simply comes back next visit.
    }
  }

  return (
    <section aria-labelledby="how-it-works" className="card enter relative p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="how-it-works" className="display text-lg">
            How {appConfig.appName} works
          </h2>
          <p className="text-muted text-xs">Free to browse. No sign-in needed to look around.</p>
        </div>
        <button
          type="button"
          onClick={hide}
          aria-label="Hide how it works"
          className="btn btn-outline -mt-1 -mr-1 size-10 shrink-0 cursor-pointer p-0"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3 sm:gap-4">
        {steps.map(({ icon: Icon, title, text }, index) => (
          <li key={title} className="flex items-start gap-3">
            <span className="logo relative grid size-10 shrink-0 place-items-center rounded-xl">
              <Icon className="size-[18px]" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="bg-ink text-page absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full text-[10px] font-extrabold"
              >
                {index + 1}
              </span>
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold">{title}</p>
              <p className="text-muted text-xs leading-relaxed">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
