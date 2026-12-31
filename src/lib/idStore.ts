/*
 * A small set of ids kept on this device, shared by every component that reads it.
 */
import { useMemo, useSyncExternalStore } from 'react'

function parse(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function createIdStore(key: string) {
  const listeners = new Set<() => void>()

  function snapshot(): string {
    try {
      return localStorage.getItem(key) ?? '[]'
    } catch {
      return '[]'
    }
  }

  function write(ids: string[]) {
    try {
      localStorage.setItem(key, JSON.stringify(ids))
    } catch {
      // Storage can be blocked in private browsing; the change then has no lasting effect.
    }
    listeners.forEach((listener) => listener())
  }

  function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  return {
    list: () => parse(snapshot()),
    replace: write,
    add(id: string) {
      const current = parse(snapshot())
      if (!current.includes(id)) write([...current, id])
    },
    /** Returns true when the id is now in the set. */
    toggle(id: string): boolean {
      const current = parse(snapshot())
      const added = !current.includes(id)
      write(added ? [...current, id] : current.filter((other) => other !== id))
      return added
    },
    useIds(): string[] {
      const raw = useSyncExternalStore(subscribe, snapshot)
      return useMemo(() => parse(raw), [raw])
    },
  }
}
