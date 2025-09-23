import { createClient } from '@supabase/supabase-js'

// Supabase configuration
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Validate required environment variables
if (!supabaseUrl) {
  throw new Error('Missing VITE_SUPABASE_URL environment variable')
}

if (!supabaseAnonKey) {
  throw new Error('Missing VITE_SUPABASE_ANON_KEY environment variable')
}

// Create Supabase client
export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// API Base URL for your backend - matches your proxy configuration
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

// WebSocket URL for real-time features
export const WS_URL = import.meta.env.VITE_WS_URL || '/ws'

// Export types for better TypeScript support
export type { User, Session, AuthError } from '@supabase/supabase-js'
