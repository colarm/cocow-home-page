import { useState, useCallback } from 'react'
import Home from './components/home'
import LoginCallback from './components/LoginCallback'
import UserWebsitesManager from './components/UserWebsitesManager'
import AdminPanel from './components/AdminPanel'
import AdminWebsites from './components/AdminWebsites'
import { redirectToSso } from './api'
import { useAuth } from './context/AuthContext'

export default function App() {
  const { user } = useAuth()
  const [showMyWebsites, setShowMyWebsites] = useState(false)
  const [revision, refresh] = useState(0)
  const isAdmin = user?.localRole === 'ADMIN'

  const handleOpenMyWebsites = useCallback(() => {
    setShowMyWebsites(true)
  }, [])

  const handleCloseMyWebsites = useCallback(() => {
    setShowMyWebsites(false)
  }, [])

  const handleOpenAdmin = useCallback(() => {
    window.history.pushState({}, '', '/admin')
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, [])

  const handleBackFromAdmin = useCallback(() => {
    window.history.pushState({}, '', '/')
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, [])

  const handleOpenAdminWebsites = useCallback(() => {
    window.history.pushState({}, '', '/admin/websites')
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, [])

  const handleBackFromAdminWebsites = useCallback(() => {
    window.history.pushState({}, '', '/')
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, [])

  if (window.location.pathname === '/login/callback') {
    return <LoginCallback />
  }

  if (window.location.pathname === '/admin' && isAdmin) {
    return <AdminPanel onBack={handleBackFromAdmin} />
  }

  if (window.location.pathname === '/admin/websites' && isAdmin) {
    return <AdminWebsites onBack={handleBackFromAdminWebsites} />
  }

  return (
    <>
      <Home
        revision={revision}
        onLoginClick={redirectToSso}
        onOpenMyWebsites={handleOpenMyWebsites}
        onOpenAdmin={handleOpenAdmin}
        onOpenAdminWebsites={handleOpenAdminWebsites}
      />
      {user && showMyWebsites && (
        <UserWebsitesManager onChange={() => refresh(n => n + 1)} onClose={handleCloseMyWebsites} />
      )}
    </>
  )
}
