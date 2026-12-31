/*
 * Stands in for Google and the database while no server is configured, so the whole
 * sign-in journey can be tried. Nothing leaves the device and nothing here is secure:
 * there is no data to protect until a server exists.
 */
import type { Account, AuthBackend, Profile } from './backend'

const SIGNED_IN = 'preview-signed-in'
const PROFILE = 'preview-profile'
const account: Account = { id: 'preview', email: 'preview@example.com', suggestedName: 'Preview Neighbour' }

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage can be blocked in private browsing; the preview then forgets on reload.
  }
}

/** The signed-up preview person, for the on-device marketplace. */
export function previewPerson(): Profile | null {
  const raw = read(SIGNED_IN) ? read(PROFILE) : null
  // The preview has no one else to approve sellers, so its one person is the admin too.
  return raw ? { ...(JSON.parse(raw) as Profile), admin: true } : null
}

export function createPreviewBackend(): AuthBackend {
  const listeners = new Set<(value: Account | null) => void>()
  let current = read(SIGNED_IN) ? account : null

  const set = (value: Account | null) => {
    current = value
    write(SIGNED_IN, value && 'yes')
    listeners.forEach((listener) => listener(value))
  }

  const save = (displayName: string): Profile => {
    const profile = { displayName: displayName.trim() }
    write(PROFILE, JSON.stringify(profile))
    return { ...profile, admin: true }
  }

  return {
    preview: true,
    watch(onChange) {
      listeners.add(onChange)
      onChange(current)
      return () => {
        listeners.delete(onChange)
      }
    },
    async signInWithGoogle() {
      set(account)
    },
    async signOut() {
      set(null)
    },
    // The profile outlives signing out, as it would on a server.
    async loadProfile() {
      const raw = read(PROFILE)
      return raw ? { ...(JSON.parse(raw) as Profile), admin: true } : null
    },
    async createProfile(_accountId, profile) {
      if (!profile.adultConfirmed || !profile.termsVersion) throw new Error('Consent is required')
      return save(profile.displayName)
    },
    async renameProfile(_accountId, displayName) {
      return save(displayName)
    },
  }
}
