import { Sparkles } from 'lucide-react'
import { appConfig } from '../config'

export function Credit() {
  return (
    <p className="text-muted text-center text-xs">
      Designed and developed by{' '}
      <a
        href={appConfig.developer.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-brand-ink inline-block py-2 font-bold underline underline-offset-2"
      >
        {appConfig.developer.name}
      </a>
    </p>
  )
}

/** For pages reached from a shared link, so made-up sellers are not taken for real ones. */
export function SampleNotice() {
  return (
    <p className="bg-brand-soft text-brand-ink rounded-2xl px-3 py-2 text-center text-xs font-bold">
      Demo shop. It is made up to show how the app works, so orders and messages go nowhere.
    </p>
  )
}

/** On the home page while demo shops are listed, so nobody waits for an answer from one. */
export function DemoBanner({ className = '' }: { className?: string }) {
  return (
    <div role="note" className={`bg-brand-soft text-brand-ink flex items-start gap-2.5 rounded-2xl p-3 ${className}`}>
      <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="text-xs leading-relaxed">
        <strong className="font-extrabold">You're looking at demo shops.</strong> They show how {appConfig.appName} works,
        so orders and messages to them go nowhere. Real neighbours' shops are coming soon.
      </p>
    </div>
  )
}

/** The small "Demo" mark beside a demo shop's name. */
export function DemoTag() {
  return (
    <span className="bg-brand-soft text-brand-ink shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] leading-none font-extrabold tracking-wide uppercase">
      Demo
    </span>
  )
}

export function AffiliationNote() {
  return (
    <p className="text-muted text-center text-xs leading-relaxed">
      An independent app for residents of {appConfig.societyName}. It is not run by the builder or the society
      association.
    </p>
  )
}
