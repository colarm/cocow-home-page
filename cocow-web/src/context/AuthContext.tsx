import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { fetchSession, logoutFromApi, SESSION_EXPIRED_EVENT } from '../api'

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

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)

  useEffect(() => {
    localStorage.removeItem('auth_user')
    if (window.location.pathname === '/login/callback') return
    const controller = new AbortController()
    const clearSession = () => {
      controller.abort()
      setUser(null)
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, clearSession)
    fetchSession(controller.signal)
      .then(currentUser => {
        if (!controller.signal.aborted) setUser(currentUser)
      })
      .catch(() => {
        // Leave the signed-out UI available if session verification is unavailable.
      })

    return () => {
      controller.abort()
      window.removeEventListener(SESSION_EXPIRED_EVENT, clearSession)
    }
  }, [])

  const login = (newUser: AuthUser) => setUser(newUser)

  const logout = () => {
    setUser(null)
    logoutFromApi().catch(() => {}) // best-effort: clear server-side HttpOnly cookie
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
