import { createContext } from 'react'

// Types
export type UserRole = 'HR' | 'Manager' | 'Staff'

export interface User {
  id: string
  email: string
  role?: UserRole
  username?: string
  team?: string
  department?: string
}

export interface AuthContextType {
  user: User | null
  login: (email: string, password: string) => Promise<{ error?: string }>
  logout: () => Promise<void>
  loading: boolean
  getToken: () => Promise<string | null>
}

// Create Context
export const AuthContext = createContext<AuthContextType | undefined>(undefined)