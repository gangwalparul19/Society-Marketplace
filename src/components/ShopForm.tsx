/* The application to sell, and what a seller sees while it waits. */
import { Clock, MessageCircle, Sparkles, Store } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { appConfig } from '../config'
import { market, refresh } from '../data/repository'
import type { Shop, ShopApplication } from '../data/types'
import { applicationProblem } from '../lib/validate'
import { Field, FormError } from './Field'
import { useToast } from './toast-context'

const message = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback)

export function ShopForm({ shop, onSent }: { shop: Shop | null; onSent?: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState<ShopApplication>({
    shopName: shop?.shopName ?? '',
    tower: shop?.tower ?? '',
    flat: shop?.flat ?? '',
    whatsapp: shop?.whatsapp.replace('+91', '') ?? '',
    about: shop?.about ?? '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const bind = (key: keyof ShopApplication) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value }),
  })

  const send = async (event: FormEvent) => {
    event.preventDefault()
    const problem = applicationProblem(form)
    if (problem) return setError(problem)
    setError('')
    setBusy(true)
    try {
      await (await market()).applyForShop(form)
      await refresh()
      toast('Sent for approval')
      onSent?.()
    } catch (failure) {
      setError(message(failure, "Couldn't send your application. Try again."))
    }
    setBusy(false)
  }

  return (
    <form onSubmit={send} noValidate className="card space-y-3 p-4 sm:p-6">
      <h2 className="display text-[1.35rem]">{shop ? 'Your shop details' : 'Apply to open your shop'}</h2>
      <Field label="Shop name" maxLength={40} {...bind('shopName')} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tower" maxLength={20} placeholder="Tower B" {...bind('tower')} />
        <Field label="Flat number" maxLength={20} {...bind('flat')} />
      </div>
      <Field label="WhatsApp number" type="tel" inputMode="tel" autoComplete="tel" {...bind('whatsapp')} />
      <Field label="What do you sell?" maxLength={140} placeholder="Home-style lunch and weekend specials" {...bind('about')} />
      <p className="text-muted text-xs">
        Your flat number is seen only by the admin. Your WhatsApp number is shown to signed-in people who want to contact you.
      </p>
      <FormError>{error}</FormError>
      <button type="submit" className="btn btn-primary min-h-13 w-full cursor-pointer text-base" disabled={busy}>
        {busy ? 'Sending…' : 'Send for approval'}
      </button>
    </form>
  )
}

export function PendingShop({ shop, preview }: { shop: Shop; preview: boolean }) {
  const [editing, setEditing] = useState(false)
  if (editing) return <ShopForm shop={shop} onSent={() => setEditing(false)} />

  const text = `Seller verification ${shop.code}: ${shop.shopName}, ${shop.tower}`
  const support = appConfig.support.whatsapp.replace(/\D/g, '')

  return (
    <section className="card enter space-y-3 p-5 text-center">
      <span className="logo float mx-auto grid size-14 place-items-center rounded-2xl">
        <Clock className="size-7" aria-hidden="true" />
      </span>
      <h2 className="display text-[1.35rem]">{shop.shopName} is waiting for approval</h2>
      <p className="text-muted text-sm">
        Send your code <strong className="text-ink">{shop.code}</strong> from your WhatsApp, so the admin knows the number is yours.
      </p>
      <a href={`https://wa.me/${support}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">
        <MessageCircle className="size-5" aria-hidden="true" />
        Verify on WhatsApp
      </a>
      {preview && (
        <Link to="/admin" viewTransition className="btn btn-soft w-full">
          Preview: approve it yourself
        </Link>
      )}
      <button type="button" className="btn btn-outline w-full cursor-pointer" onClick={() => setEditing(true)}>
        Change details
      </button>
    </section>
  )
}

export function DemoShopButton() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const open = async () => {
    setBusy(true)
    try {
      await (await market()).demo?.()
      await refresh()
      toast('Demo shop is ready')
    } catch (failure) {
      toast(message(failure, "Couldn't open the demo shop"), 'error')
      setBusy(false)
    }
  }

  return (
    <section className="card enter flex flex-col items-center gap-2 p-4 text-center sm:flex-row sm:text-left">
      <span className="bg-brand-soft text-brand-ink grid size-11 shrink-0 place-items-center rounded-2xl">
        <Sparkles className="size-5" aria-hidden="true" />
      </span>
      <p className="flex-1 text-sm">
        <span className="block font-extrabold">Just looking around?</span>
        <span className="text-muted">Open a demo shop with made-up orders and see the dashboard.</span>
      </p>
      <button type="button" className="btn btn-soft w-full cursor-pointer sm:w-auto" disabled={busy} onClick={open}>
        <Store className="size-4" aria-hidden="true" />
        {busy ? 'Opening…' : 'Try a demo shop'}
      </button>
    </section>
  )
}
