/* One shared timer for every ticking countdown on screen. */
import { useMemo, useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined
let second = Math.floor(Date.now() / 1000)

function subscribe(listener: () => void) {
  listeners.add(listener)
  second = Math.floor(Date.now() / 1000)
  timer ??= setInterval(() => {
    second = Math.floor(Date.now() / 1000)
    listeners.forEach((notify) => notify())
  }, 1000)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** The current time in whole seconds; re-renders the caller once a second. */
export function useSecond(): number {
  return useSyncExternalStore(subscribe, () => second)
}

/**
 * The current time for deciding what is open. It changes every minute, and also the moment
 * one of these items passes its cut-off, so ordering stops when the countdown does.
 */
export function useNow(items?: readonly { closesAt?: string }[] | null): Date {
  const stamp = useSyncExternalStore(subscribe, () => {
    const time = Date.now()
    const closed = items?.filter((item) => item.closesAt && Date.parse(item.closesAt) <= time).length ?? 0
    return `${Math.floor(time / 60_000)}:${closed}`
  })
  // A new Date only when the stamp changes.
  return useMemo(() => new Date(), [stamp])
}
