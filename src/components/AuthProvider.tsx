import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { setMarketUser } from '../data/repository'
import type { Account, AuthBackend, Profile } from '../lib/auth/backend'
import { loadBackend } from '../lib/auth/loadBackend'
import { type Auth, AuthContext, type AuthStatus } from './auth-context'

export function AuthProvider({
  children,
  load = loadBackend,
}: {
  children: ReactNode
  load?: () => Promise<AuthBackend>
}) {
  const [backend, setBackend] = useState<AuthBackend | null>(null)
  /** undefined while it is not yet known whether anyone is signed in. */
  const [account, setAccount] = useState<Account | null | undefined>(undefined)
  const [loaded, setLoaded] = useState<{ id: string; profile: Profile | null } | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // A retry after a failed profile load keeps the server connection it already has.
    if (backend) return
    let active = true
    load().then(
      (result) => active && setBackend(result),
      () => active && setFailed(true),
    )
    return () => {
      active = false
    }
  }, [backend, load, attempt])

  useEffect(() => backend?.watch(setAccount), [backend])

  const accountId = account?.id
  useEffect(() => setMarketUser(accountId ?? null), [accountId])
  useEffect(() => {
    if (!backend || !accountId) return
    let active = true
    backend.loadProfile(accountId).then(
      (profile) => active && setLoaded({ id: accountId, profile }),
      () => active && setFailed(true),
    )
    return () => {
      active = false
    }
  }, [backend, accountId, attempt])

  const auth = useMemo<Auth>(() => {
    // A profile loaded for someone else must never be shown.
    const profile = account && loaded?.id === account.id ? loaded.profile : null
    let status: AuthStatus
    if (failed) status = 'unavailable'
    else if (account === undefined) status = 'loading'
    else if (account === null) status = 'signedOut'
    else if (loaded?.id !== account.id) status = 'loading'
    else status = profile ? 'signedIn' : 'needsProfile'

    const ready = () => {
      if (!backend) throw new Error('Sign-in is still loading')
      return backend
    }

    return {
      status,
      account: account ?? null,
      profile,
      preview: backend?.preview ?? false,
      signIn: async (returnTo) => ready().signInWithGoogle(returnTo),
      signOut: async () => ready().signOut(),
      createProfile: async (input) => {
        const id = account!.id
        setLoaded({ id, profile: await ready().createProfile(id, input) })
      },
      rename: async (displayName) => {
        const id = account!.id
        setLoaded({ id, profile: await ready().renameProfile(id, displayName) })
      },
      retry: () => {
        setFailed(false)
        setAttempt((count) => count + 1)
      },
    }
  }, [backend, account, loaded, failed])

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}
