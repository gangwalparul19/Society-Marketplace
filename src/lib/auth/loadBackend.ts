import type { AuthBackend } from './backend'
import { createPreviewBackend } from './previewBackend'

/** Supabase when its address and publishable key are set (see SETUP.md), otherwise the preview. */
export async function loadBackend(): Promise<AuthBackend> {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return createPreviewBackend()
  // Loaded separately, so browsing does not wait for the library.
  const { createSupabaseBackend } = await import('./supabaseBackend')
  return createSupabaseBackend(url, key)
}
