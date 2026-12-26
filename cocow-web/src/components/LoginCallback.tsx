import { useI18n } from '../i18n/I18nContext'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { submitLoginCallback } from '../api'

/**
 * Handles the OAuth 2 redirect-back from the SSO frontend.
 *
 * Flow:
 *  1. cocow-web asks cocow-api for the SSO URL  (GET /api/v1/login/sso)
 *  2. Browser goes to SSO consent page
 *  3. SSO frontend redirects here:  /login/callback?code=…&state=…
 *  4. This component verifies CSRF state, then POSTs { code } to cocow-api
 *  5. cocow-api exchanges code → token → userinfo (server-side), sets the
 *     access token as an HttpOnly cookie, and returns { user }
 *  6. We update AuthContext and redirect to "/"
 */
export default function LoginCallback() {
  const { t } = useI18n()
  const { login } = useAuth()
  const [error, setError] = useState<string | null>(null)

  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    async function handleCallback() {
      const params = new URLSearchParams(window.location.search)

      // ── CSRF state check ──────────────────────────────────────────────
      const returnedState = params.get('state')
      const expectedState = sessionStorage.getItem('oidc_state')
      sessionStorage.removeItem('oidc_state')

      if (!returnedState || returnedState !== expectedState) {
        setError(t.common.verificationFailed)
        return
      }

      // ── Authorization code ────────────────────────────────────────────
      const code = params.get('code')
      const oauthError = params.get('error')

      if (oauthError) {
        setError(t.common.loginFailed)
        return
      }

      if (!code) {
        setError(t.common.missingCode)
        return
      }

      // ── Exchange code via cocow-api ───────────────────────────────────
      try {
        const { user } = await submitLoginCallback(code)
        login(user)
        window.location.replace('/')
      } catch {
        setError(t.common.loginFailed)
      }
    }

    handleCallback()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        alignItems: 'center', height: '100vh', gap: '16px', fontFamily: 'inherit',
      }}>
        <p style={{ color: 'var(--color-danger, red)', maxWidth: '400px', textAlign: 'center' }}>
          {error}
        </p>
        <a href="/" style={{ color: 'var(--color-accent)' }}>{t.common.home}</a>
      </div>
    )
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', justifyContent: 'center',
      alignItems: 'center', height: '100vh', gap: '16px', fontFamily: 'inherit',
    }}>
      <div style={{
        width: '32px', height: '32px',
        border: '3px solid var(--color-border)',
        borderTopColor: 'var(--color-accent)',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
      }} />
      <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px' }}>
        {t.common.signingIn}
      </p>
    </div>
  )
}
