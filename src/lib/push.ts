/*
 * Notifications on the phone with the app closed (Web Push). The permission and the address
 * belong to this browser; the server learns which account to send to.
 */
import { market } from '../data/repository'

export type PushState =
  /** This browser cannot, or no server is set up for it. */
  | 'unavailable'
  /** iPhone and iPad allow it only once the app is on the home screen. */
  | 'install'
  /** Refused for this site in the browser's settings. */
  | 'blocked'
  | 'off'
  | 'on'

/** Whose notifications this browser asked for. Kept through signing out, to resume on return. */
const OWNER = 'push-owner'

const publicKey = () => import.meta.env.VITE_VAPID_PUBLIC_KEY

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const iPhoneInBrowser = () =>
  (/iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) &&
  !matchMedia('(display-mode: standalone)').matches

/** The service worker, once it is running. Undefined if none turns up, as in development. */
async function worker(): Promise<ServiceWorkerRegistration | undefined> {
  if (!supported()) return undefined
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<undefined>((resolve) => setTimeout(resolve, 5000)),
  ])
}

const current = async () => (await worker())?.pushManager.getSubscription()

export async function pushState(userId: string): Promise<PushState> {
  if (!publicKey() || (await market()).preview) return 'unavailable'
  if (!supported()) return iPhoneInBrowser() ? 'install' : 'unavailable'
  if (Notification.permission === 'denied') return 'blocked'
  if (!(await worker())) return 'unavailable'
  const mine = Notification.permission === 'granted' && localStorage.getItem(OWNER) === userId
  return mine && (await current()) ? 'on' : 'off'
}

const decode = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (character) => character.charCodeAt(0))

async function subscribe(userId: string) {
  const registration = await worker()
  if (!registration) throw new Error('Notifications are not available yet. Reload and try again.')
  const key = decode(publicKey()!)
  let subscription = await registration.pushManager.getSubscription()
  // One made with an older key could never be sent to.
  const old = subscription?.options.applicationServerKey
  if (old && String(new Uint8Array(old)) !== String(key)) {
    await subscription!.unsubscribe()
    subscription = null
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  await (await market()).savePushSubscription(subscription.toJSON())
  localStorage.setItem(OWNER, userId)
}

/** Call straight from a tap: browsers ask for permission only then. False if refused. */
export async function enablePush(userId: string): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') return false
  await subscribe(userId)
  return true
}

export async function disablePush() {
  const subscription = await current()
  localStorage.removeItem(OWNER)
  if (!subscription) return
  await (await market()).removePushSubscription(subscription.endpoint)
  await subscription.unsubscribe()
}

/** On each visit: saves the address again, as browsers change it now and then. */
export async function resumePush(userId: string) {
  if (!publicKey() || !supported() || Notification.permission !== 'granted') return
  if (localStorage.getItem(OWNER) === userId) await subscribe(userId)
}

/** Signed out: stop this browser receiving. The server drops the address when it next fails. */
export async function forgetPush() {
  await (await current())?.unsubscribe()
}
