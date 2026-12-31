/* What the app needs from sign-in, whether a server is behind it or not. */

export interface Account {
  id: string
  email: string
  /** The name Google gave, offered as the starting display name. */
  suggestedName: string
}

export interface Profile {
  displayName: string
  /** May approve sellers. The database enforces this; here it only decides what to show. */
  admin?: boolean
}

export interface NewProfile {
  displayName: string
  adultConfirmed: boolean
  termsVersion: string
}

export interface AuthBackend {
  /** True when no server is configured and sign-in only pretends, on this device. */
  preview: boolean
  /** Reports the current account, then every change. Returns a function that stops. */
  watch(onChange: (account: Account | null) => void): () => void
  /** Leaves for Google and comes back to returnTo (a path inside the app). */
  signInWithGoogle(returnTo: string): Promise<void>
  signOut(): Promise<void>
  loadProfile(accountId: string): Promise<Profile | null>
  createProfile(accountId: string, profile: NewProfile): Promise<Profile>
  renameProfile(accountId: string, displayName: string): Promise<Profile>
}
