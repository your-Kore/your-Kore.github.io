import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const isSupabaseConfigured = Boolean(
  supabaseUrl && publishableKey && !supabaseUrl.includes('YOUR_PROJECT_REF') && !publishableKey.includes('YOUR_PUBLIC_KEY'),
)

export const supabase = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl!, publishableKey!, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null

export function getAppRedirectUrl(): string {
  const configured = import.meta.env.VITE_APP_URL?.trim()
  if (configured && !configured.includes('localhost')) return configured
  return window.location.origin + import.meta.env.BASE_URL
}
