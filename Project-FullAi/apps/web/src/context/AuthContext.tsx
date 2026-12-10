import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { User } from '../types/index.js'
import { api, ApiError, AUTH_EXPIRED_EVENT } from '../services/api.js'
import { clearToken, getToken, setToken } from '../utils/authToken.js'

interface AuthContextType {
  user: User | null
  status: 'checking' | 'ready' | 'unreachable'
  notice: string | null
  login: (data: { identifier: string; password: string }) => Promise<void>
  register: (data: { name: string; email: string; password: string }) => Promise<void>
  logout: () => Promise<void>
  retry: () => void
  setUser: (user: User) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthContextType['status']>(getToken() ? 'checking' : 'ready')
  const [notice, setNotice] = useState<string | null>(null)

  const restoreSession = useCallback(async () => {
    if (!getToken()) return
    try {
      setUser(await api.getProfile())
      setStatus('ready')
    } catch (err) {
      // 401 already cleared the token; any other failure keeps it so the user can retry
      setStatus(err instanceof ApiError && err.status === 401 ? 'ready' : 'unreachable')
    }
  }, [])

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  useEffect(() => {
    const expire = () => {
      setUser(null)
      setNotice('Sesi Anda sudah berakhir. Silakan login lagi.')
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, expire)
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, expire)
  }, [])

  const startSession = (result: { token: string; user: User }) => {
    setToken(result.token)
    setNotice(null)
    setUser(result.user)
  }

  const value: AuthContextType = {
    user,
    status,
    notice,
    setUser,
    login: async (data) => startSession(await api.login(data)),
    register: async (data) => startSession(await api.register(data)),
    logout: async () => {
      // Leave the account on this device even when the server cannot be reached
      await api.logout().catch(() => {})
      clearToken()
      setNotice(null)
      setUser(null)
    },
    retry: () => {
      setStatus('checking')
      restoreSession()
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
