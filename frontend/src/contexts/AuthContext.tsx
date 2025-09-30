import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { AuthContext, type User, type UserRole, type AuthContextType } from './AuthContext'

// Simple JWT decode function
interface JWTPayload {
  sub: string
  email: string
  user_role?: UserRole
  username?: string
  team?: string
  department?: string
}

function decodeJWT(token: string): JWTPayload | null {
  try {
    const base64Url = token.split('.')[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    return JSON.parse(jsonPayload) as JWTPayload
  } catch {
    return null
  }
}

// Auth Provider Component
interface AuthProviderProps {
  children: ReactNode
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check for existing session
    const checkSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        
        if (session?.access_token) {
          const payload = decodeJWT(session.access_token)
          if (payload) {
            setUser({
              id: payload.sub,
              email: payload.email,
              role: payload.user_role,
              username: payload.username,
              team: payload.team,
              department: payload.department
            })
          }
        }
      } catch (error) {
        console.error('Session check error:', error)
      } finally {
        setLoading(false)
      }
    }

    checkSession()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' && session?.access_token) {
          const payload = decodeJWT(session.access_token)
          if (payload) {
            setUser({
              id: payload.sub,
              email: payload.email,
              role: payload.user_role,
              username: payload.username,
              team: payload.team,
              department: payload.department
            })
          }
        } else if (event === 'SIGNED_OUT') {
          setUser(null)
        }
        setLoading(false)
      }
    )

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const login = async (email: string, password: string): Promise<{ error?: string }> => {
    try {
      setLoading(true)
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })

      if (error) {
        return { error: error.message }
      }

      if (data.session?.access_token) {
        const payload = decodeJWT(data.session.access_token)
        if (payload) {
          setUser({
            id: payload.sub,
            email: payload.email,
            role: payload.user_role,
            username: payload.username,
            team: payload.team,
            department: payload.department
          })
        }
      }

      return {}
    } catch {
      return { error: 'An unexpected error occurred' }
    } finally {
      setLoading(false)
    }
  }

  const logout = async (): Promise<void> => {
    try {
      setLoading(true)
      
      // Sign out from Supabase
      await supabase.auth.signOut()
      
      // Clear user state
      setUser(null)
      
      // // Force clear any remaining auth data from localStorage
      Object.keys(localStorage).forEach(key => {
        if (key.includes('sb-') && key.includes('auth-token')) {
          localStorage.removeItem(key)
        }
      })
      
      // // Clear sessionStorage as well (just in case)
      Object.keys(sessionStorage).forEach(key => {
        if (key.includes('sb-') && key.includes('auth-token')) {
          sessionStorage.removeItem(key)
        }
      })
      
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      setLoading(false)
    }
  }

  const getToken = async (): Promise<string | null> => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      return session?.access_token || null
    } catch (error) {
      console.error('Error getting token:', error)
      return null
    }
  }

  const value: AuthContextType = {
    user,
    login,
    logout,
    loading,
    getToken
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}