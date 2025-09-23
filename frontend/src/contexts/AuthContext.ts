import { createContext } from 'react'

// Types
export type UserRole = 'HR' | 'Manager' | 'Staff'

export interface User {
  id: string
  email: string
  role?: UserRole
}

export interface AuthContextType {
  user: User | null
  userRole: UserRole | null
  login: (email: string, password: string) => Promise<{ error?: string }>
  logout: () => Promise<void>
  loading: boolean
  getToken: () => Promise<string | null>
}

// Create Context
export const AuthContext = createContext<AuthContextType | undefined>(undefined)