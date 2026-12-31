/*
 * What the screens read. Each thing is fetched once, shared by every screen that shows it,
 * and fetched again after a change.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { loadMarket, type Catalogue, type MarketBackend } from './market'
import type { Listing, Seller } from './types'

let backend: Promise<MarketBackend> | null = null
export const market = () => (backend ??= loadMarket())

interface State<T> {
  /** Undefined until the first load finishes. */
  data: T | undefined
  failed: boolean
}

function resource<T>(fetch: (market: MarketBackend) => Promise<T>) {
  let state: State<T> = { data: undefined, failed: false }
  let generation = 0
  let loading = false
  const listeners = new Set<() => void>()

  const set = (next: State<T>) => {
    state = next
    listeners.forEach((listener) => listener())
  }
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  const reload = async () => {
    // A slower, older request must not overwrite a newer answer.
    const mine = ++generation
    loading = true
    try {
      const data = await fetch(await market())
      if (mine === generation) set({ data, failed: false })
    } catch (error) {
      console.error(error)
      if (mine === generation) set({ data: state.data, failed: true })
    } finally {
      if (mine === generation) loading = false
    }
  }

  return {
    reload,
    peek: () => state.data,
    reset() {
      generation++
      loading = false
      set({ data: undefined, failed: false })
    },
    use(enabled = true) {
      const current = useSyncExternalStore(subscribe, () => state)
      useEffect(() => {
        if (enabled && current.data === undefined && !current.failed && !loading) void reload()
      }, [enabled, current])
      return current
    },
  }
}

let userId = ''

export const catalogue = resource<Catalogue>((market) => market.catalogue())
export const myShop = resource((market) => market.myShop())
export const myOrders = resource((market) => market.myOrders(userId))
export const shopOrders = resource(async (market) => {
  const shop = await market.myShop()
  return shop ? market.shopOrders(shop.id) : []
})
export const enquiries = resource((market) => market.enquiries(7))
export const applications = resource((market) => market.applications())
export const notifications = resource((market) => market.notifications())
export const notificationPreferences = resource((market) => market.notificationPreferences())

const personal = [myShop, myOrders, shopOrders, enquiries, applications, notifications, notificationPreferences]

/** Forgets one person's things when another signs in. */
export function setMarketUser(id: string | null) {
  const next = id ?? ''
  if (next === userId) return
  userId = next
  personal.forEach((item) => item.reset())
}

/** Fetches again whatever is on hand, after something was changed. */
export async function refresh() {
  await Promise.all([catalogue, ...personal].filter((item) => item.peek() !== undefined).map((item) => item.reload()))
}

/** For tests: start over as a fresh visit would. */
export function resetMarket() {
  backend = null
  userId = ''
  ;[catalogue, ...personal].forEach((item) => item.reset())
}

/** Returns null while loading. */
export function useListings(): Listing[] | null {
  return catalogue.use().data?.listings ?? null
}

export function useCatalogue() {
  const { data, failed } = catalogue.use()
  return {
    listings: data?.listings ?? null,
    sellers: data?.sellers ?? [],
    loaded: data !== undefined,
    failed: failed && data === undefined,
    retry: () => {
      catalogue.reset()
    },
  }
}

const unknownSeller: Seller = { id: '', shopName: 'Shop', tower: '', about: '' }

/** For listings already on screen, whose seller arrived with them. */
export const sellerById = (id: string) => catalogue.peek()?.sellers.find((seller) => seller.id === id) ?? unknownSeller
