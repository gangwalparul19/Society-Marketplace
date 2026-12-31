import { Bell } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { market, notifications, refresh } from '../data/repository'
import type { NotificationSignal } from '../data/types'
import { forgetFollows, syncFollows } from '../lib/follows'
import { forgetPush, resumePush } from '../lib/push'
import { useAuth } from './auth-context'
import { useToast } from './toast-context'

function onSignal({ latest, unread }: NotificationSignal) {
  const have = notifications.peek()
  if (!have) void notifications.reload()
  // Something new may have changed orders, listings or the shop, so fetch it all again.
  else if (latest > (have[0]?.id ?? 0)) void refresh()
  // Read on another phone.
  else if (unread !== have.filter((item) => !item.read).length) void notifications.reload()
}

/** While someone is signed in: keeps their follows in step, listens for news and announces it. */
export function LiveNotifications() {
  const { status, account } = useAuth()
  const userId = account?.id
  const toast = useToast()
  const signedIn = status === 'signedIn'
  const { data } = notifications.use(signedIn)
  /** The newest one already known, so only what arrives afterwards is announced. */
  const known = useRef<number | null>(null)

  useEffect(() => {
    if (status === 'signedOut') {
      forgetFollows()
      forgetPush().catch(console.error)
    }
    if (status === 'signedIn') {
      syncFollows().catch(console.error)
      resumePush(userId!).catch(console.error)
    }
  }, [status, userId])

  useEffect(() => {
    if (!signedIn) return
    let active = true
    let stop = () => {}
    void market().then((backend) => {
      if (active) stop = backend.watchNotifications(onSignal)
    })
    return () => {
      active = false
      stop()
    }
  }, [signedIn])

  useEffect(() => {
    if (!data) {
      known.current = null
      return
    }
    const latest = data[0]?.id ?? 0
    if (known.current !== null && latest > known.current && !data[0].read) toast(data[0].title)
    known.current = latest
  }, [data, toast])

  return null
}

/** The header's bell, with the number not yet read. */
export function NotificationBell() {
  const { status } = useAuth()
  const { data } = notifications.use(status === 'signedIn')
  if (status !== 'signedIn') return null
  const unread = data?.filter((item) => !item.read).length ?? 0

  return (
    <Link
      to="/notifications"
      viewTransition
      aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      className="hover:bg-raised relative grid size-11 shrink-0 place-items-center rounded-full transition-colors"
    >
      <Bell className="size-5" aria-hidden="true" />
      {unread > 0 && (
        <span
          key={unread}
          aria-hidden="true"
          className="pop bg-brand text-on-brand absolute top-1 right-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold"
        >
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  )
}
