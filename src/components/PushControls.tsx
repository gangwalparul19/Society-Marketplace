import { BellRing } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { disablePush, enablePush, pushState, type PushState } from '../lib/push'
import { useAuth } from './auth-context'
import { useToast } from './toast-context'

const INSTALL = 'On iPhone: tap Share, then Add to Home Screen. Open the app from there and turn them on.'
const LATER = 'push-later'

function usePush() {
  const { status, account } = useAuth()
  const userId = status === 'signedIn' ? account!.id : null
  const toast = useToast()
  const [state, setState] = useState<PushState>('unavailable')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!userId) return
    let active = true
    pushState(userId).then((next) => active && setState(next), console.error)
    return () => {
      active = false
    }
  }, [userId])

  const turn = async (on: boolean) => {
    setBusy(true)
    try {
      if (!on) await disablePush()
      else if (await enablePush(userId!)) toast('Notifications are on for this device')
      setState(await pushState(userId!))
    } catch (error) {
      console.error(error)
      toast("Couldn't change that. Try again.", 'error')
    }
    setBusy(false)
  }

  return { state: userId ? state : 'unavailable', busy, turn }
}

/** Offered until it is turned on or put off. */
export function PushPrompt() {
  const { pathname } = useLocation()
  const { state, busy, turn } = usePush()
  const [later, setLater] = useState(() => localStorage.getItem(LATER) !== null)
  // The notifications page has its own control.
  if (later || pathname === '/notifications' || (state !== 'off' && state !== 'install')) return null

  return (
    <aside aria-label="Phone notifications" className="card enter mt-3 flex flex-wrap items-center gap-3 p-3.5">
      <span className="logo grid size-10 shrink-0 place-items-center rounded-xl">
        <BellRing className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-48 flex-1">
        <p className="text-sm font-bold">Get notified on your phone</p>
        <p className="text-muted text-xs">
          {state === 'install' ? INSTALL : 'Orders, replies and new posts, even when the app is closed.'}
        </p>
      </div>
      <div className="ml-auto flex gap-2">
        <button
          type="button"
          className="btn btn-outline cursor-pointer"
          onClick={() => {
            localStorage.setItem(LATER, 'yes')
            setLater(true)
          }}
        >
          Not now
        </button>
        {state === 'off' && (
          <button type="button" className="btn btn-primary cursor-pointer" disabled={busy} onClick={() => void turn(true)}>
            Turn on
          </button>
        )}
      </div>
    </aside>
  )
}

/** The switch for this device, on the notifications page. */
export function PushSettings() {
  const { state, busy, turn } = usePush()
  if (state === 'unavailable') return null
  const detail = {
    on: 'On for this device. They arrive even when the app is closed.',
    off: 'Off for this device.',
    blocked: 'Blocked. Allow notifications for this site in your browser settings, then reload.',
    install: INSTALL,
  }[state]

  return (
    <section className="card enter flex items-center gap-3 p-3.5">
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-bold">Phone notifications</h2>
        <p className="text-muted text-xs">{detail}</p>
      </div>
      {(state === 'on' || state === 'off') && (
        <button
          type="button"
          className={`btn shrink-0 cursor-pointer ${state === 'on' ? 'btn-outline' : 'btn-primary'}`}
          disabled={busy}
          onClick={() => void turn(state === 'off')}
        >
          {state === 'on' ? 'Turn off' : 'Turn on'}
        </button>
      )}
    </section>
  )
}
