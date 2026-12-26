import { useEffect, useState, type ReactNode } from 'react'
import { fetchSession, logoutFromApi, SESSION_EXPIRED_EVENT } from '../api'
import { AuthContext, type AuthUser } from './AuthContext'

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
