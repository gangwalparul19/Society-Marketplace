/* One client, so sign-in and the marketplace share the same session. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

export function supabaseClient(url: string, publishableKey: string): SupabaseClient {
  // PKCE: the address Google returns to carries a one-time code instead of the tokens.
  client ??= createClient(url, publishableKey, { auth: { flowType: 'pkce' } })
  return client
}
