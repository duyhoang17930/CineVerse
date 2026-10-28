import { createClient } from '@supabase/supabase-js'
import type { IdentityConfig } from './config.js'

export function createAuthClient(config: IdentityConfig) {
  return createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  })
}
