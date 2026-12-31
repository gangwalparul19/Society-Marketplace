import { Bell } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { useAuth } from '../components/auth-context'
import { EmptyState } from '../components/EmptyState'
import { PushSettings } from '../components/PushControls'
import { useToast } from '../components/toast-context'
import { appConfig } from '../config'
import { market, myShop, notificationPreferences, notifications } from '../data/repository'
import type { NotificationPreferences } from '../data/types'
import { signInPath } from '../lib/auth/next'
import { useDocumentTitle } from '../lib/hooks'

const when = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export function NotificationsPage() {
  useDocumentTitle('Notifications')
  const { status } = useAuth()
  const signedIn = status === 'signedIn'
  const list = notifications.use(signedIn)
  /** Unread when this visit began, or arrived during it. They stay highlighted until you leave. */
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set())
  const marked = useRef(0)

  useEffect(() => {
    if (signedIn) void notifications.reload()
  }, [signedIn])

  useEffect(() => {
    const unread = list.data?.filter((item) => !item.read) ?? []
    // Asked once for each, so a change that does not stick cannot loop.
    if (!unread.length || unread[0].id <= marked.current) return
    marked.current = unread[0].id
    setFresh((current) => new Set([...current, ...unread.map((item) => item.id)]))
    void market()
      .then((backend) => backend.markNotificationsRead(unread[0].id))
      .then(() => notifications.reload())
      .catch(console.error)
  }, [list.data])

  if (status === 'signedOut' || status === 'needsProfile') return <Navigate to={signInPath('/notifications')} replace />

  return (
    <div className="mx-auto max-w-lg space-y-4 pt-2 md:pt-6 lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-x-8 lg:gap-y-5 lg:space-y-0 lg:pt-8">
      <h1 className="display enter text-[1.65rem] sm:text-3xl lg:col-span-2">Notifications</h1>

      {list.data === undefined ? (
        list.failed ? (
          <div role="alert" className="card space-y-3 p-4 text-center">
            <p className="text-sm font-bold">Couldn't load your notifications.</p>
            <button type="button" className="btn btn-primary cursor-pointer" onClick={() => void notifications.reload()}>
              Try again
            </button>
          </div>
        ) : (
          <div className="skeleton h-40 rounded-2xl" role="status" aria-label="Loading your notifications" />
        )
      ) : list.data.length === 0 ? (
        <EmptyState icon={Bell} title="Nothing yet" text="Follow a shop to hear when it posts something new." />
      ) : (
        <ul className="card divide-line enter divide-y overflow-hidden" aria-label="Notifications">
          {list.data.map((item) => {
            const unread = !item.read || fresh.has(item.id)
            return (
              <li key={item.id}>
                <Link
                  to={item.link}
                  viewTransition
                  className={`hover:bg-raised flex min-h-16 gap-3 px-3.5 py-3 transition-colors ${unread ? 'bg-brand-soft' : ''}`}
                >
                  <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${unread ? 'bg-brand' : ''}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">
                      {unread && <span className="sr-only">New: </span>}
                      {item.title}
                    </span>
                    <span className="block text-sm break-words">{item.body}</span>
                    <span className="text-muted mt-0.5 block text-xs">{when.format(new Date(item.createdAt))}</span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {signedIn && (
        <div className="space-y-4">
          <PushSettings />
          <Preferences />
        </div>
      )}
    </div>
  )
}

function Preferences() {
  const toast = useToast()
  const saved = notificationPreferences.use()
  const selling = myShop.use().data?.status === 'approved'
  /** What was just chosen, shown before the server has answered. */
  const [draft, setDraft] = useState<NotificationPreferences | null>(null)
  const current = draft ?? saved.data

  if (!current) return null

  const change = async (key: keyof NotificationPreferences, on: boolean) => {
    const next = { ...current, [key]: on }
    setDraft(next)
    try {
      await (await market()).saveNotificationPreferences(next)
      await notificationPreferences.reload()
    } catch (error) {
      console.error(error)
      setDraft(null)
      toast("Couldn't save that. Try again.", 'error')
    }
  }

  const choices: { key: keyof NotificationPreferences; title: string; detail: string }[] = [
    {
      key: 'newPosts',
      title: 'New posts from shops you follow',
      detail: `At most ${appConfig.limits.alertsPerSellerPerDay} a day from each shop`,
    },
    { key: 'myOrders', title: 'Updates on your orders', detail: 'When a seller accepts, declines or completes one' },
    ...(selling
      ? [{ key: 'shopOrders' as const, title: 'Orders for your shop', detail: 'New orders and cancellations' }]
      : []),
  ]

  return (
    <fieldset className="card enter p-3.5">
      <legend className="sr-only">Tell me about</legend>
      <p className="mb-1 text-sm font-bold" aria-hidden="true">
        Tell me about
      </p>
      {choices.map(({ key, title, detail }) => (
        <label key={key} className="flex min-h-14 cursor-pointer items-center gap-3 py-1.5">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{title}</span>
            <span className="text-muted block text-xs">{detail}</span>
          </span>
          <input
            type="checkbox"
            checked={current[key]}
            onChange={(event) => void change(key, event.target.checked)}
            aria-label={title}
            className="accent-brand size-5 shrink-0"
          />
        </label>
      ))}
    </fieldset>
  )
}
