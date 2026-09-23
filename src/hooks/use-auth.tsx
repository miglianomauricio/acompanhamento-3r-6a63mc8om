import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import pb from '@/lib/pocketbase/client'

interface AuthContextType {
  user: any
  isAuthenticated: boolean
  signIn: (email: string, password: string) => Promise<{ error: any }>
  signOut: () => void
  loading: boolean
  requestPasswordReset: (email: string) => Promise<{ error: any }>
  confirmPasswordReset: (token: string, password: string) => Promise<{ error: any }>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<any>(pb.authStore.isValid ? pb.authStore.record : null)
  const [isAuthenticated, setIsAuthenticated] = useState(pb.authStore.isValid)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = pb.authStore.onChange((_token, record) => {
      setUser(pb.authStore.isValid ? record : null)
      setIsAuthenticated(pb.authStore.isValid)
    })

    if (pb.authStore.isValid) {
      pb.collection('users')
        .authRefresh()
        .then(() => {
          const record = pb.authStore.record as any
          if (record && record.active === false) {
            pb.authStore.clear()
          }
        })
        .catch(() => pb.authStore.clear())
        .finally(() => setLoading(false))
    } else {
      if (pb.authStore.record) pb.authStore.clear()
      setLoading(false)
    }
    return () => {
      unsubscribe()
    }
  }, [])

  const requestPasswordReset = async (email: string) => {
    try {
      await pb.collection('users').requestPasswordReset(email.trim().toLowerCase())
      return { error: null }
    } catch (error) {
      return { error }
    }
  }

  const confirmPasswordReset = async (token: string, password: string) => {
    try {
      await pb.collection('users').confirmPasswordReset(token, password, password)
      return { error: null }
    } catch (error) {
      return { error }
    }
  }

  const signIn = async (email: string, password: string) => {
    const cleanEmail = (email || '').trim().toLowerCase()
    try {
      // 1. Tentar via endpoint customizado /backend/v1/login (checa active flag e retorna record + token)
      const result = await pb.send('/backend/v1/login', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
        headers: { 'Content-Type': 'application/json' },
      })
      pb.authStore.save(result.token, result.record)
      return { error: null }
    } catch (err: any) {
      // Se o endpoint customizado falhou por erro de credenciais ou conta desativada (401 ou 403 com mensagem explícita), repassar
      const status = err?.status || err?.response?.status
      const customMsg = err?.response?.error || err?.data?.error
      if (status === 403 && customMsg) {
        return { error: err }
      }

      // Se falhou por 404, rede ou problema com a rota customizada, tentar auth padrão PocketBase
      try {
        const authData = await pb.collection('users').authWithPassword(cleanEmail, password)
        const record = authData.record as any
        if (record && record.active === false) {
          pb.authStore.clear()
          return {
            error: {
              status: 403,
              response: {
                error: 'Sua conta foi desativada. Entre em contato com o administrador.',
              },
              message: 'Sua conta foi desativada. Entre em contato com o administrador.',
            },
          }
        }
        return { error: null }
      } catch (fallbackErr: any) {
        // Se a rota customizada retornou uma mensagem legível, priorizar ela
        return { error: customMsg ? err : fallbackErr }
      }
    }
  }

  const signOut = () => {
    pb.authStore.clear()
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        signIn,
        signOut,
        loading,
        requestPasswordReset,
        confirmPasswordReset,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
