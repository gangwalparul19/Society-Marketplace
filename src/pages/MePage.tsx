import {
  ChevronRight,
  FileText,
  Heart,
  Mail,
  MessageCircle,
  Monitor,
  Moon,
  Scale,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  Store,
  Sun,
  type LucideIcon,
} from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { AffiliationNote, Credit } from '../components/About'
import { AccountCard } from '../components/AccountCard'
import { useAuth } from '../components/auth-context'
import { appConfig } from '../config'
import { myShop } from '../data/repository'
import { useFollows } from '../lib/follows'
import { useDocumentTitle } from '../lib/hooks'
import { getThemeChoice, saveThemeChoice, type ThemeChoice } from '../lib/theme'

const themes: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: 'system', label: 'Auto', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

function RowContent({ icon: Icon, title, detail }: { icon: LucideIcon; title: string; detail: string }) {
  return (
    <>
      <span className="bg-brand-soft text-brand-ink grid size-10 shrink-0 place-items-center rounded-xl">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold">{title}</span>
        <span className="text-muted block text-xs break-words">{detail}</span>
      </span>
      <ChevronRight className="text-muted size-4 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
    </>
  )
}

const row = 'group flex min-h-16 items-center gap-3 px-3.5 py-2.5'
const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties

export function MePage() {
  useDocumentTitle('Me')
  const [theme, setTheme] = useState(getThemeChoice)
  const follows = useFollows()
  const whatsappNumber = appConfig.support.whatsapp.replace(/\D/g, '')
  const { status, profile } = useAuth()
  const signedIn = status === 'signedIn'
  const shop = myShop.use(signedIn)
  const selling = signedIn && shop.data?.status === 'approved'

  return (
    <div className="mx-auto max-w-md space-y-4 pt-2 md:pt-6">
      <h1 className="display enter text-[1.9rem] sm:text-4xl">Me</h1>

      <AccountCard />

      <div className="card divide-line enter divide-y overflow-hidden" style={delay(120)}>
        <Link to="/following" viewTransition className={row}>
          <RowContent
            icon={Heart}
            title="Following"
            detail={follows.length === 1 ? '1 shop' : `${follows.length} shops`}
          />
        </Link>
        {signedIn && (
          <Link to="/orders" viewTransition className={row}>
            <RowContent icon={ShoppingBag} title="My orders" detail="What you have ordered from neighbours" />
          </Link>
        )}
        <Link to={selling ? '/dashboard' : '/post'} viewTransition className={row}>
          <RowContent
            icon={Store}
            title={selling ? 'Seller dashboard' : 'Open your shop'}
            detail={selling ? 'Orders, sales and your listings' : 'Sell to the whole society'}
          />
        </Link>
        {signedIn && profile?.admin && (
          <Link to="/admin" viewTransition className={row}>
            <RowContent icon={UserCheck} title="Approve sellers" detail="For the admin" />
          </Link>
        )}
      </div>

      <fieldset className="card enter p-3.5" style={delay(180)}>
        <legend className="sr-only">Appearance</legend>
        <p className="mb-2.5 text-sm font-extrabold" aria-hidden="true">
          Appearance
        </p>
        <div className="bg-raised relative grid grid-cols-3 rounded-2xl p-1">
          <span
            aria-hidden="true"
            className="slider bg-surface absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-xl shadow-[var(--shadow-md)]"
            style={{ transform: `translateX(${themes.findIndex((option) => option.value === theme) * 100}%)` }}
          />
          {themes.map(({ value, label, icon: Icon }) => (
            <label
              key={value}
              className={`relative flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-sm font-bold has-focus-visible:outline-2 ${
                theme === value ? 'text-ink' : 'text-muted'
              }`}
            >
              <input
                type="radio"
                name="theme"
                value={value}
                checked={theme === value}
                onChange={() => {
                  saveThemeChoice(value)
                  setTheme(value)
                }}
                className="sr-only"
              />
              <Icon className={`size-4 ${theme === value ? 'pop text-brand' : ''}`} aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <section className="card divide-line enter divide-y overflow-hidden" style={delay(240)}>
        <h2 className="px-3.5 py-3 text-sm font-extrabold">Help and support</h2>
        <a href={`mailto:${appConfig.support.email}`} className={row}>
          <RowContent icon={Mail} title="Email us" detail={appConfig.support.email} />
        </a>
        <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer" className={row}>
          <RowContent icon={MessageCircle} title="WhatsApp us" detail={appConfig.support.whatsapp} />
        </a>
        <a href={`mailto:${appConfig.grievanceOfficer.email}?subject=Complaint`} className={row}>
          <RowContent icon={Scale} title="Grievance officer" detail={`${appConfig.grievanceOfficer.name}, for complaints`} />
        </a>
        <Link to="/terms" viewTransition className={row}>
          <RowContent icon={FileText} title="Terms of use" detail="What is allowed, and who does what" />
        </Link>
        <Link to="/privacy" viewTransition className={row}>
          <RowContent icon={ShieldCheck} title="Privacy policy" detail="What we keep and why" />
        </Link>
      </section>

      <AffiliationNote />
      <Credit />
    </div>
  )
}
