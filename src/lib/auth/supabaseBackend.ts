/*
 * Google sign-in and profiles through Supabase. The database rules that protect the data
 * are in supabase/migrations; nothing here is relied on for security.
 */
import { createClient, type Session } from '@supabase/supabase-js'
import type { Account, AuthBackend } from './backend'
import { signInPath } from './next'

function toAccount(session: Session | null): Account | null {
  if (!session) return null
  const { id, email, user_metadata } = session.user
  const name: unknown = user_metadata.full_name ?? user_metadata.name
  return { id, email: email ?? '', suggestedName: typeof name === 'string' ? name : '' }
}

export function createSupabaseBackend(url: string, publishableKey: string): AuthBackend {
  // PKCE: the address Google returns to carries a one-time code instead of the tokens.
  const client = createClient(url, publishableKey, { auth: { flowType: 'pkce' } })
  const profiles = () => client.from('profiles')

  return {
    preview: false,
    watch(onChange) {
      const { data } = client.auth.onAuthStateChange((_event, session) => onChange(toAccount(session)))
      return () => data.subscription.unsubscribe()
    },
    async signInWithGoogle(returnTo) {
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin + signInPath(returnTo) },
      })
      if (error) throw error
    },
    async signOut() {
      // Only this device; other phones stay signed in.
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) throw error
    },
    async loadProfile(accountId) {
      const { data, error } = await profiles().select('display_name').eq('id', accountId).maybeSingle()
      if (error) throw error
      return data && { displayName: String(data.display_name) }
    },
    async createProfile(accountId, profile) {
      const { data, error } = await profiles()
        .insert({
          id: accountId,
          display_name: profile.displayName.trim(),
          adult_confirmed: profile.adultConfirmed,
          terms_version: profile.termsVersion,
        })
        .select('display_name')
        .single()
      if (error) throw error
      return { displayName: String(data.display_name) }
    },
    async renameProfile(accountId, displayName) {
      const { data, error } = await profiles()
        .update({ display_name: displayName.trim() })
        .eq('id', accountId)
        .select('display_name')
        .single()
      if (error) throw error
      return { displayName: String(data.display_name) }
    },
  }
}
