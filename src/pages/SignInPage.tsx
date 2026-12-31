import { Heart, LogIn, MessageCircle, RefreshCw, Store } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { AffiliationNote, Credit } from '../components/About'
import { useAuth } from '../components/auth-context'
import { ConsentForm } from '../components/ConsentForm'
import { Photo } from '../components/Photo'
import { useToast } from '../components/toast-context'
import { appConfig } from '../config'
import type { ArtKind } from '../data/types'
import { safeNext } from '../lib/auth/next'
import { useDocumentTitle } from '../lib/hooks'
import { usePauseOffscreen } from '../lib/motion'

const benefits = [
  { icon: MessageCircle, text: 'Order from neighbours on WhatsApp' },
  { icon: Heart, text: 'Follow the sellers you like' },
  { icon: Store, text: 'Open your own shop' },
]

const columns: ArtKind[][] = [
  ['biryani', 'kurta', 'bicycle', 'modak'],
  ['cake', 'mandala', 'thali', 'candles'],
  ['stitching', 'jar', 'desk', 'flatbread'],
]

/** Columns of pictures drifting past. Each list is doubled so the loop has no seam. */
function Mosaic() {
  const frame = usePauseOffscreen<HTMLDivElement>()
  return (
    <div
      ref={frame}
      aria-hidden="true"
      // Short on phones, so the sign-in button stays above the tab bar.
      className="grid h-40 grid-cols-3 gap-2.5 overflow-hidden rounded-[1.75rem] [mask-image:linear-gradient(transparent,black_18%,black_82%,transparent)] sm:h-56 lg:h-[34rem]"
    >
      {columns.map((kinds, column) => (
        <div
          key={column}
          className="marquee-y flex flex-col"
          style={{ '--duration': `${26 + column * 6}s`, animationDirection: column === 1 ? 'reverse' : 'normal' } as CSSProperties}
        >
          {[...kinds, ...kinds].map((kind, index) => (
            <div key={index} className="pb-2.5">
              <Photo kind={kind} sizes="(min-width: 1024px) 160px, 33vw" className="aspect-[3/4] w-full rounded-2xl" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function SignInPage() {
  useDocumentTitle('Sign in')
  const toast = useToast()
  const { status, preview, signIn, retry } = useAuth()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  // Google reports a cancelled or refused sign-in in the address.
  const refused = params.has('error')

  // The flag stops "Back" on the next page from returning to sign-in or Google's pages.
  if (status === 'signedIn') return <Navigate to={next} replace state={{ fromSignIn: true }} />

  const start = async () => {
    try {
      await signIn(next)
    } catch {
      toast("Couldn't reach Google sign-in. Try again.", 'error')
    }
  }

  return (
    <div className="mx-auto max-w-sm space-y-5 pt-2 text-center md:pt-6 lg:grid lg:max-w-4xl lg:grid-cols-2 lg:items-center lg:gap-12 lg:space-y-0">
      {/* On phones the pictures give way to the form. */}
      <div className={status === 'needsProfile' ? 'max-lg:hidden' : ''}>
        <Mosaic />
      </div>
      <div className="space-y-4">
        {preview && (
          <p className="bg-brand-soft text-brand-ink rounded-2xl px-3 py-2 text-xs font-bold">
            Preview mode: no real Google account is used, and nothing leaves this device.
          </p>
        )}
        {status === 'needsProfile' ? (
          <ConsentForm />
        ) : (
          <>
            <div className="enter">
              <h1 className="display text-[1.65rem] sm:text-3xl">Sign in to {appConfig.appName}</h1>
              <p className="text-muted mt-1.5 text-sm">{appConfig.tagline}.</p>
            </div>
            <ul className="space-y-2 text-left">
              {benefits.map(({ icon: Icon, text }, index) => (
                <li
                  key={text}
                  className="card enter flex items-center gap-3 px-3 py-2.5 text-sm font-bold"
                  style={{ '--delay': `${120 + index * 90}ms` } as CSSProperties}
                >
                  <span className="bg-brand-soft text-brand-ink grid size-9 shrink-0 place-items-center rounded-xl">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
            {refused && (
              <p role="alert" className="text-sm font-bold text-red-700 dark:text-red-400">
                Sign-in didn't finish. Please try again.
              </p>
            )}
            {status === 'unavailable' ? (
              <div role="alert" className="card space-y-3 p-4">
                <p className="text-sm font-bold">Sign-in isn't reachable right now. You can keep browsing.</p>
                <button type="button" className="btn btn-primary w-full cursor-pointer" onClick={retry}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Try again
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-primary min-h-14 w-full cursor-pointer text-base"
                disabled={status === 'loading'}
                onClick={start}
              >
                <LogIn className="size-5" aria-hidden="true" />
                Continue with Google
              </button>
            )}
            <p className="text-muted text-xs">
              For people aged 18 or over. You'll be asked to accept the{' '}
              <Link to="/terms" viewTransition className="underline underline-offset-2">
                terms
              </Link>{' '}
              and{' '}
              <Link to="/privacy" viewTransition className="underline underline-offset-2">
                privacy policy
              </Link>
              .
            </p>
            <Link to="/" viewTransition className="btn btn-outline w-full">
              Keep browsing
            </Link>
          </>
        )}
        <div className="space-y-4 lg:hidden">
          <AffiliationNote />
          <Credit />
        </div>
      </div>
    </div>
  )
}
