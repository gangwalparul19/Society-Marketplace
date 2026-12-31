/* The step after Google: a display name, the age confirmation and consent. */
import { ArrowRight } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { NAME_LENGTH, TERMS_VERSION } from '../data/legal'
import { useAuth } from './auth-context'
import { useToast } from './toast-context'

const check = 'card flex cursor-pointer items-start gap-3 p-3 text-sm font-semibold'
const box = 'mt-0.5 size-5 shrink-0 accent-[var(--brand-strong)]'
const link = 'text-brand-ink font-bold underline underline-offset-2'

export function ConsentForm() {
  const { account, createProfile, signOut } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(() => (account?.suggestedName ?? '').slice(0, NAME_LENGTH.max))
  const [adult, setAdult] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const ready = name.trim().length >= NAME_LENGTH.min && adult && accepted

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      await createProfile({ displayName: name, adultConfirmed: adult, termsVersion: TERMS_VERSION })
      toast(`Welcome, ${name.trim()}`)
    } catch {
      toast("Couldn't create your account. Try again.", 'error')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="enter space-y-3 text-left">
      <div className="text-center">
        <h1 className="display text-[1.9rem] sm:text-4xl">Almost done</h1>
        <p className="text-muted mt-1.5 text-sm">Signed in as {account?.email}</p>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-extrabold">Your name</span>
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          maxLength={NAME_LENGTH.max}
          required
          className="bg-surface border-line min-h-12 w-full rounded-2xl border px-4 text-base"
        />
      </label>
      <label className={check}>
        <input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)} className={box} />
        I am 18 or older
      </label>
      <label className={check}>
        <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} className={box} />
        <span>
          I accept the{' '}
          {/* New tabs, so reading them does not clear the form. */}
          <a href="/terms" target="_blank" className={link}>
            terms
          </a>{' '}
          and the{' '}
          <a href="/privacy" target="_blank" className={link}>
            privacy policy
          </a>
        </span>
      </label>
      <button type="submit" className="btn btn-primary min-h-14 w-full cursor-pointer text-base" disabled={!ready || busy}>
        {busy ? 'Creating your account…' : 'Create account'}
        <ArrowRight className="size-5" aria-hidden="true" />
      </button>
      <button type="button" className="btn btn-outline w-full cursor-pointer" onClick={() => void signOut()}>
        Use a different account
      </button>
    </form>
  )
}
