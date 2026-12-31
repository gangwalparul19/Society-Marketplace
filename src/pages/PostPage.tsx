import { ArrowRight, BadgeIndianRupee, Camera, ShieldCheck } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link, Navigate } from 'react-router'
import { useAuth } from '../components/auth-context'
import { Photo } from '../components/Photo'
import { Reveal } from '../components/Reveal'
import { DemoShopButton, PendingShop, ShopForm } from '../components/ShopForm'
import { categories } from '../data/categories'
import { myShop } from '../data/repository'
import { signInPath } from '../lib/auth/next'
import { useDocumentTitle } from '../lib/hooks'
import { usePauseOffscreen } from '../lib/motion'

const steps = [
  { icon: ShieldCheck, title: 'Sign in with Google', text: 'Takes a few seconds.' },
  { icon: BadgeIndianRupee, title: 'Confirm you live here', text: 'Send a code on WhatsApp. An admin approves you.' },
  { icon: Camera, title: 'Post in under a minute', text: 'Up to five photos, a price and when you stop taking orders.' },
]

const delay = (value: string) => ({ '--delay': value }) as CSSProperties

/** Where selling starts: the pitch for visitors, then the application, then the dashboard. */
export function PostPage() {
  useDocumentTitle('Sell')
  const { status, preview } = useAuth()
  const shop = myShop.use(status === 'signedIn')

  if (status === 'signedIn') {
    if (shop.data === undefined) {
      return (
        <div className="mx-auto max-w-lg space-y-3 pt-4">
          {shop.failed ? (
            <div role="alert" className="card space-y-3 p-4 text-center">
              <p className="text-sm font-bold">Couldn't load your shop.</p>
              <button type="button" className="btn btn-primary cursor-pointer" onClick={() => void myShop.reload()}>
                Try again
              </button>
            </div>
          ) : (
            <div className="skeleton h-72 rounded-[1.75rem]" role="status" aria-label="Loading your shop" />
          )}
        </div>
      )
    }
    const mine = shop.data
    if (mine?.status === 'approved') return <Navigate to="/dashboard" replace />

    // Laptops: what happens next on the left, the form or status on the right.
    return (
      <div className="mx-auto max-w-lg space-y-4 pt-2 md:pt-6 lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:items-start lg:gap-10 lg:space-y-0 lg:pt-8">
        <div className="space-y-4 lg:sticky lg:top-24">
          <h1 className="display enter text-[1.65rem] sm:text-3xl">Sell to your neighbours</h1>
          <div className="tint-panel enter hidden rounded-2xl p-6 lg:block">
            <Steps list={steps.slice(1)} />
          </div>
        </div>
        <div className="space-y-4">
          {mine?.status === 'pending' && <PendingShop shop={mine} preview={preview} />}
          {mine?.status === 'suspended' && (
            <p className="card p-4 text-sm font-bold">Your shop has been suspended. Write to us from the Me page.</p>
          )}
          {mine?.status === 'rejected' && (
            <p role="alert" className="card p-4 text-sm font-bold">
              Your last application was not approved. Check the details and send it again.
            </p>
          )}
          {(!mine || mine.status === 'rejected') && <ShopForm shop={mine} />}
          {!mine && preview && <DemoShopButton />}
        </div>
      </div>
    )
  }

  return <Pitch signUp={status === 'needsProfile'} />
}

/** The remaining steps, beside the application form on laptops. */
function Steps({ list }: { list: typeof steps }) {
  return (
    <ol className="space-y-4">
      {list.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3">
          <span className="logo grid size-10 shrink-0 place-items-center rounded-xl">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold">{title}</p>
            <p className="text-muted mt-0.5 text-sm">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

function Pitch({ signUp }: { signUp: boolean }) {
  const art = usePauseOffscreen<HTMLDivElement>()

  return (
    <div className="space-y-8 pt-2 md:pt-6">
      <header className="tint-panel enter relative overflow-hidden rounded-3xl p-6 sm:p-10 lg:flex lg:items-center lg:justify-between lg:gap-8">
        <div>
          <p className="eyebrow">Open your shop</p>
          <h1 className="display mt-2 max-w-md text-[1.9rem] sm:text-4xl">Sell to your neighbours</h1>
          <p className="mt-3 max-w-sm text-muted text-sm leading-relaxed">
            For approved residents. Take orders in the app, and buyers pay you directly.
          </p>
          <Link to={signInPath('/post')} viewTransition className="btn btn-primary mt-5 min-h-13 px-6 text-base">
            {signUp ? 'Finish signing up' : 'Sign in to start selling'}
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </div>
        <div ref={art} aria-hidden="true" className="mt-6 grid grid-cols-3 gap-3 lg:mt-0 lg:w-[26rem] lg:shrink-0">
          {(['cake', 'kurta', 'mandala'] as const).map((kind, index) => (
            <span key={kind} className="float block" style={delay(`${index * -2}s`)}>
              <Photo kind={kind} sizes="140px" className={`aspect-[3/4] w-full rounded-2xl shadow-2xl ${index === 1 ? 'mt-4' : ''}`} />
            </span>
          ))}
        </div>
      </header>

      <section>
        <h2 className="display mb-3 text-[1.2rem]">What you can sell</h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {categories.map(({ id, label, examples, icon: Icon, photo }, index) => (
            <Reveal as="li" key={id} delay={index * 80}>
              <div className="group relative overflow-hidden rounded-[1.25rem] text-white shadow-[var(--shadow-md)]">
                <Photo kind={photo} className="aspect-[4/5] w-full" />
                <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/90 via-black/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-white text-stone-900">
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <h3 className="mt-2 text-base font-extrabold">{label}</h3>
                  <p className="text-[11px] leading-snug text-white/80">{examples}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="display mb-3 text-[1.2rem]">Three steps to your first order</h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <Reveal as="li" key={title} delay={index * 110}>
              <div className="card flex h-full items-start gap-3 p-4">
                <span className="logo grid size-11 shrink-0 place-items-center rounded-2xl">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-extrabold">{title}</p>
                  <p className="text-muted mt-0.5 text-xs leading-relaxed">{text}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ol>
      </section>
    </div>
  )
}
