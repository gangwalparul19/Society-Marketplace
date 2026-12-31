/*
 * Draft terms and privacy policy, written for this app. They describe what the app does
 * today and need a review (ideally by a lawyer) before public launch. Change TERMS_VERSION
 * in data/legal.ts whenever the wording changes.
 */
import { Link } from 'react-router'
import { appConfig } from '../config'
import { useDocumentTitle } from '../lib/hooks'

interface Part {
  heading: string
  points: string[]
}

const { appName, societyName, societyArea, developer, support, grievanceOfficer: officer } = appConfig
const officerLine = `${officer.name}, ${officer.role.toLowerCase()} of ${developer.name}`

const terms: Part[] = [
  {
    heading: 'What this is',
    points: [
      `${appName} is a noticeboard where residents of ${societyName}, ${societyArea}, offer food, products, services and second-hand items to their neighbours.`,
      `It is run by ${developer.name}. It is not run by the builder or the society association.`,
    ],
  },
  {
    heading: 'Who can use it',
    points: [
      'Anyone can browse. You must be 18 or older to create an account.',
      'Only residents approved by an admin can sell.',
    ],
  },
  {
    heading: 'Orders and payment',
    points: [
      'An order in the app is a request. It stands once the seller accepts it, and the seller may decline it.',
      'Buyers and sellers deal with each other directly. The app takes no payment and is not a party to the sale.',
      'The seller is responsible for what they offer: its quality, safety, price and delivery.',
      'Food sellers must hold any FSSAI registration or licence the law requires, and every seller must follow the laws that apply to their goods or service.',
    ],
  },
  {
    heading: 'Not allowed',
    points: [
      'Illegal, stolen or counterfeit goods, weapons, drugs, alcohol, tobacco, medicines, live animals and adult content.',
      'Misleading listings, abuse, harassment, spam, or using anyone’s phone number for anything other than their listing.',
    ],
  },
  {
    heading: 'Moderation',
    points: ['Listings or accounts that break these terms can be removed or suspended.'],
  },
  {
    heading: 'Complaints and grievance officer',
    points: [
      `Our grievance officer is ${officerLine}. Email ${officer.email}.`,
      'To report a listing or a person, email the grievance officer with the link to the page and what is wrong.',
      'We acknowledge a complaint within 24 hours and resolve it within 7 days, or sooner where the law requires it.',
    ],
  },
]

const privacy: Part[] = [
  {
    heading: 'What we collect',
    points: [
      'When you sign in with Google: your email address and name, and the picture link Google shares.',
      'When you create your account: the display name you choose, that you confirmed you are 18 or older, and which version of the terms you accepted and when.',
      'When you apply to sell: your shop name, tower, flat number, WhatsApp number and what you sell. The flat number is seen only by the admin. The number is shown to signed-in people who ask to contact you.',
      'When you post: your listings and photos, which anyone can see. Photos are redrawn on your phone first, which removes where they were taken.',
      'When you order: what you ordered, your WhatsApp number, any delivery place and note. Only you and that seller see them, along with your display name.',
      'When you ask for a seller’s number: which shop and on which day, to limit misuse and to tell the seller how many people asked.',
      'When you follow shops while signed in: which shops, so we can tell you of their new posts. Sellers do not see who follows them.',
      'Notifications about your orders, your shop and the shops you follow, usually cleared after about 30 days, and which kinds you want.',
      'Kept only on your device: the stories you have seen, your light or dark choice and, while you are signed out, the shops you follow.',
    ],
  },
  {
    heading: 'What we do with it',
    points: [
      'We use it to run your account and keep the marketplace safe. We do not sell it, show ads or use third-party tracking.',
      'Google provides sign-in, Supabase stores account data and Cloudflare serves the app. They process data to provide those services.',
      'We keep your account data until you ask us to delete it.',
    ],
  },
  {
    heading: 'Your choices',
    points: [
      'You can change your display name at any time and sign out on any device.',
      `To get a copy of your data, correct it, or withdraw your consent and have your account and data deleted, email ${support.email}.`,
      `Take complaints about your data to our grievance officer, ${officerLine}, at ${officer.email}.`,
      'From 13 May 2027 you can also take a complaint we have not settled to the Data Protection Board of India.',
    ],
  },
]

const anchor = (heading: string) => heading.toLowerCase().replaceAll(' ', '-')

function LegalPage({ title, parts }: { title: string; parts: Part[] }) {
  useDocumentTitle(title)

  return (
    <div className="mx-auto max-w-2xl pt-2 md:pt-6 lg:grid lg:max-w-5xl lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-10 lg:pt-8">
      <nav aria-label="On this page" className="sticky top-24 hidden lg:block">
        <p className="eyebrow mb-2 px-3">On this page</p>
        <ul>
          {parts.map(({ heading }) => (
            <li key={heading}>
              <Link
                to={`#${anchor(heading)}`}
                replace
                className="text-muted hover:text-brand-ink hover:bg-raised block rounded-lg px-3 py-2 text-sm transition-colors"
              >
                {heading}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <article className="min-w-0 space-y-4">
        <header className="enter">
          <h1 className="display text-[1.65rem] sm:text-3xl">{title}</h1>
          <p className="text-muted mt-1 text-sm">Draft, to be reviewed before public launch. Operator: {developer.name}.</p>
        </header>
        {parts.map(({ heading, points }) => (
          <section key={heading} id={anchor(heading)} className="card scroll-mt-24 p-4 lg:p-6">
            <h2 className="mb-2 text-base font-bold">{heading}</h2>
            <ul className="text-muted list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-muted text-sm">
          Questions:{' '}
          <a href={`mailto:${support.email}`} className="text-brand-ink font-bold break-all underline underline-offset-2">
            {support.email}
          </a>
        </p>
        <Link to="/" viewTransition className="btn btn-outline w-full lg:w-auto">
          Back to listings
        </Link>
      </article>
    </div>
  )
}

export const TermsPage = () => <LegalPage title="Terms of use" parts={terms} />
export const PrivacyPage = () => <LegalPage title="Privacy policy" parts={privacy} />
