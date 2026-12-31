/*
 * The shops this person follows. Kept on the device, so following works before signing in.
 * Once signed in, the account's list is the one that counts: notifications go by it.
 */
import { market } from '../data/repository'
import { createIdStore } from './idStore'

const follows = createIdStore('follows')
/** Not empty while the list on this device belongs to an account. */
const owned = createIdStore('follows-owned')

/** Returns true when the seller is now followed. */
export const toggleFollow = follows.toggle
export const useFollows = follows.useIds

export async function saveFollow(sellerId: string, following: boolean) {
  const backend = await market()
  await (following ? backend.follow([sellerId]) : backend.unfollow(sellerId))
}

/** For when someone is signed in. What was followed before signing in is added to the account. */
export async function syncFollows() {
  const backend = await market()
  // Only the first time, or an unfollow made on another phone would be undone.
  if (!owned.list().length) await backend.follow(follows.list())
  follows.replace(await backend.follows())
  owned.replace(['yes'])
}

/** After signing out, the next person on this device starts with an empty list. */
export function forgetFollows() {
  if (!owned.list().length) return
  owned.replace([])
  follows.replace([])
}
