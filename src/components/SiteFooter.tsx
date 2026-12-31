import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { appConfig } from '../config'
import { categories } from '../data/categories'
import { AffiliationNote, Credit } from './About'

const link = 'text-muted hover:text-brand-ink inline-block py-1 text-sm transition-colors'

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-2 text-sm font-bold">{title}</h2>
      <ul>{children}</ul>
    </div>
  )
}

/** The website footer, on laptops only. Phones keep these links on the Me page. */
export function SiteFooter({ selling }: { selling: boolean }) {
  const { appName, tagline, support, grievanceOfficer } = appConfig

  return (
    <footer className="bg-surface border-line border-t">
      <div className="mx-auto grid max-w-7xl grid-cols-[1.6fr_1fr_1fr_1fr] gap-10 px-8 py-10">
        <div className="max-w-xs">
          <p className="text-base font-bold">{appName}</p>
          <p className="text-muted mt-1 text-sm">{tagline}.</p>
        </div>
        <Column title="Browse">
          {categories.map((category) => (
            <li key={category.id}>
              <Link to={`/search?type=${category.id}`} viewTransition className={link}>
                {category.label}
              </Link>
            </li>
          ))}
        </Column>
        <Column title="Your account">
          <li>
            <Link to={selling ? '/dashboard' : '/post'} viewTransition className={link}>
              {selling ? 'Seller dashboard' : 'Open your shop'}
            </Link>
          </li>
          <li>
            <Link to="/following" viewTransition className={link}>
              Shops you follow
            </Link>
          </li>
          <li>
            <Link to="/me" viewTransition className={link}>
              Appearance and settings
            </Link>
          </li>
        </Column>
        <Column title="Help">
          <li>
            <a href={`mailto:${support.email}`} className={`${link} break-all`}>
              {support.email}
            </a>
          </li>
          <li>
            <a href={`https://wa.me/${support.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className={link}>
              WhatsApp {support.whatsapp}
            </a>
          </li>
          <li>
            <a href={`mailto:${grievanceOfficer.email}?subject=Complaint`} className={link}>
              Grievance officer: {grievanceOfficer.name}
            </a>
          </li>
          <li>
            <Link to="/terms" viewTransition className={link}>
              Terms of use
            </Link>
          </li>
          <li>
            <Link to="/privacy" viewTransition className={link}>
              Privacy policy
            </Link>
          </li>
        </Column>
      </div>
      <div className="border-line flex flex-wrap items-center justify-center gap-x-6 border-t px-8 py-3">
        <AffiliationNote />
        <Credit />
      </div>
    </footer>
  )
}
