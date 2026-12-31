import { useEffect, useState } from 'react'
import { sampleListings, sampleSellers } from './sample'
import type { Listing, Seller } from './types'

/** Short pause so the loading state can be seen in the preview. Goes away with the real database. */
const PREVIEW_DELAY_MS = 300

let cache: Listing[] | null = null

async function fetchListings(): Promise<Listing[]> {
  await new Promise((resolve) => setTimeout(resolve, PREVIEW_DELAY_MS))
  return sampleListings(new Date())
}

/** Returns null while loading. */
export function useListings(): Listing[] | null {
  const [listings, setListings] = useState(cache)

  useEffect(() => {
    if (cache) return
    let active = true
    void fetchListings().then((result) => {
      cache = result
      if (active) setListings(result)
    })
    return () => {
      active = false
    }
  }, [])

  return listings
}

export const sellers: Seller[] = sampleSellers

export const sellerById = (id: string) => sellers.find((seller) => seller.id === id)!
