/* The top card of the Me page: who you are, or how to sign in. */
import { LogOut, Pencil, UserRound } from 'lucide-react'
import { useState, type CSSProperties, type FormEvent } from 'react'
import { Link } from 'react-router'
import { NAME_LENGTH } from '../data/legal'
import { signInPath } from '../lib/auth/next'
import { useAuth } from './auth-context'
import { Sheet } from './Sheet'
import { useToast } from './toast-context'

const card = 'night enter rounded-[1.75rem] p-5'
const delay = { '--delay': '60ms' } as CSSProperties

export function AccountCard() {
  const { status, account, profile, preview, signOut, rename, retry } = useAuth()
  const toast = useToast()
  const [sheet, setSheet] = useState<'name' | 'signOut' | null>(null)
  const [name, setName] = useState('')
  const close = () => setSheet(null)

  if (status === 'loading') {
    return <div className="skeleton h-36 rounded-[1.75rem]" role="status" aria-label="Loading your account" />
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await rename(name)
      toast('Name saved')
      close()
    } catch {
      toast("Couldn't save your name. Try again.", 'error')
    }
  }

  const leave = async () => {
    close()
    try {
      await signOut()
      toast('Signed out')
    } catch {
      toast("Couldn't sign out. Try again.", 'error')
    }
  }

  const signedIn = status === 'signedIn' && profile
  const [heading, detail] = signedIn
    ? [profile.displayName, account?.email ?? '']
    : status === 'needsProfile'
      ? ['Almost done', 'Confirm your details to finish signing up.']
      : status === 'unavailable'
        ? ["Can't reach sign-in", 'Check your connection. You can keep browsing.']
        : ["You're browsing as a guest", 'Sign in to contact sellers or to sell.']

  return (
    <section className={card} style={delay}>
      <div className="flex items-center gap-3">
        <span className="logo grid size-14 shrink-0 place-items-center rounded-2xl text-xl font-extrabold">
          {signedIn ? [...profile.displayName][0].toUpperCase() : <UserRound className="size-7" aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-extrabold break-words">{heading}</p>
          <p className="text-xs break-words text-white/70">{detail}</p>
          {signedIn && preview && <p className="mt-0.5 text-xs font-bold text-amber-300">Preview account</p>}
        </div>
      </div>

      {signedIn ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn btn-light cursor-pointer"
            onClick={() => {
              setName(profile.displayName)
              setSheet('name')
            }}
          >
            <Pencil className="size-4" aria-hidden="true" />
            Edit name
          </button>
          <button type="button" className="btn cursor-pointer bg-white/15 text-white" onClick={() => setSheet('signOut')}>
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      ) : status === 'unavailable' ? (
        <button type="button" className="btn btn-light mt-4 w-full cursor-pointer" onClick={retry}>
          Try again
        </button>
      ) : (
        <Link to={signInPath('/me')} viewTransition className="btn btn-light mt-4 w-full">
          {status === 'needsProfile' ? 'Finish signing up' : 'Sign in'}
        </Link>
      )}

      <Sheet open={sheet === 'name'} onClose={close} title="Edit your name">
        <form onSubmit={save} className="space-y-3">
          <input
            type="text"
            aria-label="Your name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={NAME_LENGTH.max}
            className="bg-surface border-line min-h-12 w-full rounded-2xl border px-4 text-base"
          />
          <button type="submit" className="btn btn-primary w-full cursor-pointer" disabled={name.trim().length < NAME_LENGTH.min}>
            Save
          </button>
        </form>
      </Sheet>

      <Sheet open={sheet === 'signOut'} onClose={close} title="Sign out?">
        <p className="text-muted mb-4 text-sm">You can still browse. Sign in again to contact sellers.</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-outline cursor-pointer" onClick={close}>
            Stay signed in
          </button>
          <button type="button" className="btn btn-dark cursor-pointer" onClick={leave}>
            Yes, sign out
          </button>
        </div>
      </Sheet>
    </section>
  )
}
