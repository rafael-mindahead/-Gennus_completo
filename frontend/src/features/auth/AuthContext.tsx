import { createContext, useCallback, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { ApiError, getSession, login, logout } from '../../shared/api'
import type { Capability, Session } from '../../shared/types'

interface AuthContextValue {
  session: Session | undefined
  loading: boolean
  error: ApiError | null
  has: (ability: Capability) => boolean
  signIn: (email: string, senha: string) => Promise<void>
  signOut: () => Promise<void>
  retry: () => void
}
const Context = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const sessionQuery = useQuery({
    queryKey: ['session'], queryFn: getSession, staleTime: 15_000,
    retry: false, refetchOnWindowFocus: true,
  })

  useEffect(() => {
    function unauthorized() {
      client.clear()
      navigate('/login', { replace: true })
    }
    window.addEventListener('gennus:unauthorized', unauthorized)
    return () => window.removeEventListener('gennus:unauthorized', unauthorized)
  }, [client, navigate])

  const signIn = useCallback(async (email: string, senha: string) => {
    await login({ email, senha })
    await client.invalidateQueries({ queryKey: ['session'] })
    const current = await client.fetchQuery({ queryKey: ['session'], queryFn: getSession, staleTime: 0 })
    if (!current) throw new ApiError(503, 'Não foi possível validar a sessão.')
    navigate('/dashboard', { replace: true })
  }, [client, navigate])

  const signOut = useCallback(async () => {
    await logout()
    client.clear()
    navigate('/login', { replace: true })
  }, [client, navigate])

  const session = sessionQuery.data
  const value = useMemo<AuthContextValue>(() => ({
    session,
    loading: sessionQuery.isPending,
    error: sessionQuery.error instanceof ApiError ? sessionQuery.error : sessionQuery.error ? new ApiError(0, 'Falha ao verificar sessão.') : null,
    has: (ability) => Boolean(session?.capacidades.includes(ability)),
    signIn, signOut,
    retry: () => void sessionQuery.refetch(),
  }), [session, sessionQuery.isPending, sessionQuery.error, sessionQuery.refetch, signIn, signOut])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useAuth(): AuthContextValue {
  const value = useContext(Context)
  if (!value) throw new Error('useAuth requer AuthProvider')
  return value
}
