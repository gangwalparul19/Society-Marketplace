import {
  Bell,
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
        <span className="block text-sm font-bold">{title}</span>
        <span className="text-muted block text-xs break-words">{detail}</span>
      </span>
      <ChevronRight className="text-muted size-4 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
    </>
  )
}

const row = 'group hover:bg-raised flex min-h-16 items-center gap-3 px-3.5 py-2.5 transition-colors'
/** A list row on phones, a tile of its own on laptops. */
const tile = `${row} lg:bg-surface lg:border-line lg:hover:border-brand lg:hover:bg-surface lg:min-h-24 lg:rounded-2xl lg:border lg:px-5`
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

  // Phones: one column. Laptops: the account and appearance down the left, everything else beside
  // them. The two wrappers vanish on phones (`contents`), so `order-*` can interleave their cards.
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 pt-2 md:pt-6 lg:grid lg:max-w-5xl lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-x-8 lg:gap-y-5 lg:pt-8">
      <h1 className="display enter order-1 text-[1.65rem] sm:text-3xl lg:col-span-2">Me</h1>

      <div className="contents lg:order-2 lg:block lg:space-y-4">
        <div className="order-2">
          <AccountCard />
        </div>

        <fieldset className="card enter order-4 p-3.5" style={delay(180)}>
          <legend className="sr-only">Appearance</legend>
          <p className="mb-2.5 text-sm font-bold" aria-hidden="true">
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
                className={`relative flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-sm font-semibold has-focus-visible:outline-2 ${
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
      </div>

      <div className="contents lg:order-2 lg:block lg:space-y-6">
        <div
          className="card divide-line enter order-3 divide-y overflow-hidden lg:grid lg:grid-cols-2 lg:gap-4 lg:divide-y-0 lg:overflow-visible lg:border-0 lg:bg-transparent lg:shadow-none"
          style={delay(120)}
        >
          <Link to="/following" viewTransition className={tile}>
            <RowContent icon={Heart} title="Following" detail={follows.length === 1 ? '1 shop' : `${follows.length} shops`} />
          </Link>
          {signedIn && (
            <Link to="/notifications" viewTransition className={tile}>
              <RowContent icon={Bell} title="Notifications" detail="What has happened, and what to tell you" />
            </Link>
          )}
          {signedIn && (
            <Link to="/orders" viewTransition className={tile}>
              <RowContent icon={ShoppingBag} title="My orders" detail="What you have ordered from neighbours" />
            </Link>
          )}
          <Link to={selling ? '/dashboard' : '/post'} viewTransition className={tile}>
            <RowContent
              icon={Store}
              title={selling ? 'Seller dashboard' : 'Open your shop'}
              detail={selling ? 'Orders, sales and your listings' : 'Sell to the whole society'}
            />
          </Link>
          {signedIn && profile?.admin && (
            <Link to="/admin" viewTransition className={tile}>
              <RowContent icon={UserCheck} title="Approve sellers" detail="For the admin" />
            </Link>
          )}
        </div>

        <section className="card enter order-5 overflow-hidden" style={delay(240)}>
          <h2 className="border-line border-b px-3.5 py-3 text-sm font-bold lg:px-5">Help and support</h2>
          <div className="divide-line divide-y lg:grid lg:grid-cols-2 lg:divide-y-0 lg:p-2">
            <a href={`mailto:${appConfig.support.email}`} className={`${row} lg:rounded-xl`}>
              <RowContent icon={Mail} title="Email us" detail={appConfig.support.email} />
            </a>
            <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer" className={`${row} lg:rounded-xl`}>
              <RowContent icon={MessageCircle} title="WhatsApp us" detail={appConfig.support.whatsapp} />
            </a>
            <a href={`mailto:${appConfig.grievanceOfficer.email}?subject=Complaint`} className={`${row} lg:rounded-xl`}>
              <RowContent icon={Scale} title="Grievance officer" detail={`${appConfig.grievanceOfficer.name}, for complaints`} />
            </a>
            <Link to="/terms" viewTransition className={`${row} lg:rounded-xl`}>
              <RowContent icon={FileText} title="Terms of use" detail="What is allowed, and who does what" />
            </Link>
            <Link to="/privacy" viewTransition className={`${row} lg:rounded-xl`}>
              <RowContent icon={ShieldCheck} title="Privacy policy" detail="What we keep and why" />
            </Link>
          </div>
        </section>
      </div>

      {/* Laptops have these in the footer. */}
      <div className="order-6 space-y-4 lg:hidden">
        <AffiliationNote />
        <Credit />
      </div>
    </div>
  )
}
