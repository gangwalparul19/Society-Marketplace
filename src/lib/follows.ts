/*
 * Preview only: follows are kept on this device. Task 8 moves them to the database.
 */
import { createIdStore } from './idStore'

const follows = createIdStore('follows')

/** Returns true when the seller is now followed. */
export const toggleFollow = follows.toggle
export const useFollows = follows.useIds
