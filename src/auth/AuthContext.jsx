import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setAccessToken } from '../api/client'

const AuthContext = createContext(null)

export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [impersonatedBy, setImpersonatedBy] = useState(() => {
    try {
      const stored = localStorage.getItem('duak_impersonated_by')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('duak_token')
      const storedImpersonation = localStorage.getItem('duak_impersonated_by')

      // 1. If stored access token exists, verify it via /auth/me
      if (storedToken) {
        try {
          setAccessToken(storedToken)
          const meData = await api('/auth/me', {}, false)
          setUser(meData.user)
          if (storedImpersonation) {
            try {
              setImpersonatedBy(JSON.parse(storedImpersonation))
            } catch {
              setImpersonatedBy(null)
              localStorage.removeItem('duak_impersonated_by')
            }
          } else {
            setImpersonatedBy(null)
          }
          setLoading(false)
          return
        } catch (e) {
          // Stored access token was expired or invalid; fall through to refresh flow
          console.warn('Stored access token expired or invalid, attempting refresh...', e)
        }
      }

      // 2. Normal refresh flow (supports cross-domain via cookie or stored refresh token)
      try {
        const storedRefreshToken = localStorage.getItem('duak_refresh_token')
        const data = await api('/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: storedRefreshToken || undefined })
        }, false)
        setAccessToken(data.accessToken)
        if (data.refreshToken) {
          localStorage.setItem('duak_refresh_token', data.refreshToken)
        }
        setUser(data.user)
        setImpersonatedBy(null)
        localStorage.removeItem('duak_impersonated_by')
      } catch (err) {
        setAccessToken(null)
        setUser(null)
        setImpersonatedBy(null)
        localStorage.removeItem('duak_impersonated_by')
        localStorage.removeItem('duak_refresh_token')
      } finally {
        setLoading(false)
      }
    }

    initAuth()
  }, [])

  const refreshPermissions = useCallback(async (targetUserId = user?.id) => {
    if (!user?.id || Number(targetUserId) !== Number(user.id)) return false
    try {
      const data = await api('/auth/me')
      setUser(data.user)
      window.dispatchEvent(new CustomEvent('duak:auth-changed', {
        detail: { user: data.user, impersonatedBy }
      }))
      return true
    } catch {
      // A temporary refresh failure must not log an active user out.
      return false
    }
  }, [user?.id, impersonatedBy])

  useEffect(() => {
    const handlePermissionChange = (event) => refreshPermissions(event.detail?.userId)
    window.addEventListener('duak:permissions-changed', handlePermissionChange)
    return () => window.removeEventListener('duak:permissions-changed', handlePermissionChange)
  }, [refreshPermissions])

  const impersonateUser = async (targetUserId) => {
    const data = await api('/auth/impersonate', {
      method: 'POST',
      body: JSON.stringify({ userId: targetUserId })
    })

    setAccessToken(data.accessToken)
    setUser(data.user)
    setImpersonatedBy(data.impersonatedBy)
    if (data.impersonatedBy) {
      localStorage.setItem('duak_impersonated_by', JSON.stringify(data.impersonatedBy))
    }
    window.dispatchEvent(new CustomEvent('duak:auth-changed', { detail: { user: data.user, impersonatedBy: data.impersonatedBy } }))
    return data
  }

  const exitImpersonation = async () => {
    const data = await api('/auth/impersonate/exit', {
      method: 'POST',
      body: JSON.stringify({ adminId: impersonatedBy?.id })
    })

    setAccessToken(data.accessToken)
    setUser(data.user)
    setImpersonatedBy(null)
    localStorage.removeItem('duak_impersonated_by')
    window.dispatchEvent(new CustomEvent('duak:auth-changed', { detail: { user: data.user, impersonatedBy: null } }))
    return data
  }

  const value = useMemo(() => ({
    user,
    loading,
    impersonatedBy,
    refreshPermissions,
    login: async (credentials) => {
      const data = await api('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }, false)
      setAccessToken(data.accessToken)
      if (data.refreshToken) {
        localStorage.setItem('duak_refresh_token', data.refreshToken)
      }
      setUser(data.user)
      setImpersonatedBy(null)
      localStorage.removeItem('duak_impersonated_by')
    },
    logout: async () => {
      try {
        const storedRefreshToken = localStorage.getItem('duak_refresh_token')
        await api('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: storedRefreshToken || undefined })
        }, false)
      } finally {
        setAccessToken(null)
        setUser(null)
        setImpersonatedBy(null)
        localStorage.removeItem('duak_impersonated_by')
        localStorage.removeItem('duak_refresh_token')
      }
    },
    impersonateUser,
    exitImpersonation,
    can: (permission) => user?.permissions?.includes('*') || user?.permissions?.includes(permission),
  }), [user, loading, impersonatedBy, refreshPermissions])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
