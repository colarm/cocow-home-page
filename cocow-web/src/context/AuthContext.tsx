import { createContext, useContext } from 'react'

export type AuthUser = {
  sub: string
  username?: string
  email?: string
  email_verified?: boolean
  localRole?: string
  [key: string]: unknown
}

type AuthContextType = {
  user: AuthUser | null
  login: (user: AuthUser) => void
  logout: () => void
}

export const AuthContext = createContext<AuthContextType | null>(null)

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
