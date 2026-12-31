import { createContext, useContext } from 'react'
import type { Account, NewProfile, Profile } from '../lib/auth/backend'

export type AuthStatus =
  | 'loading'
  | 'signedOut'
  /** Signed in with Google, but has not yet confirmed their age and accepted the terms. */
  | 'needsProfile'
  | 'signedIn'
  /** The server could not be reached. */
  | 'unavailable'

export interface Auth {
  status: AuthStatus
  account: Account | null
  profile: Profile | null
  preview: boolean
  signIn(returnTo: string): Promise<void>
  signOut(): Promise<void>
  createProfile(profile: NewProfile): Promise<void>
  rename(displayName: string): Promise<void>
  retry(): void
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth needs an AuthProvider above it')
  return auth
}
