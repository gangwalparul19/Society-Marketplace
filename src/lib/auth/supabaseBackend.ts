/*
 * Google sign-in and profiles through Supabase. The database rules that protect the data
 * are in supabase/migrations; nothing here is relied on for security.
 */
import type { Session } from '@supabase/supabase-js'
import { supabaseClient } from '../supabaseClient'
import type { Account, AuthBackend, Profile } from './backend'
import { signInPath } from './next'

const PROFILE = 'display_name, role'

function toAccount(session: Session | null): Account | null {
  if (!session) return null
  const { id, email, user_metadata } = session.user
  const name: unknown = user_metadata.full_name ?? user_metadata.name
  return { id, email: email ?? '', suggestedName: typeof name === 'string' ? name : '' }
}

const toProfile = (row: { display_name: unknown; role?: unknown }): Profile => ({
  displayName: String(row.display_name),
  admin: row.role === 'admin',
})

export function createSupabaseBackend(url: string, publishableKey: string): AuthBackend {
  const client = supabaseClient(url, publishableKey)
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
      const { data, error } = await profiles().select(PROFILE).eq('id', accountId).maybeSingle()
      if (error) throw error
      return data && toProfile(data)
    },
    async createProfile(accountId, profile) {
      const { data, error } = await profiles()
        .insert({
          id: accountId,
          display_name: profile.displayName.trim(),
          adult_confirmed: profile.adultConfirmed,
          terms_version: profile.termsVersion,
        })
        .select(PROFILE)
        .single()
      if (error) throw error
      return toProfile(data)
    },
    async renameProfile(accountId, displayName) {
      const { data, error } = await profiles()
        .update({ display_name: displayName.trim() })
        .eq('id', accountId)
        .select(PROFILE)
        .single()
      if (error) throw error
      return toProfile(data)
    },
  }
}
