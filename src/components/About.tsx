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
    <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-center text-xs font-bold">
      Preview with sample listings. These sellers and prices are made up.
    </p>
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
