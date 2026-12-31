/* Which listings have been viewed as a story on this device, so their ring turns grey. */
import { createIdStore } from './idStore'

const seen = createIdStore('seen-stories')

export const markSeen = seen.add
export const useSeen = seen.useIds
