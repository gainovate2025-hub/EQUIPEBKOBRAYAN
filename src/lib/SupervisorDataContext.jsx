import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { fetchTeam } from './api'
import { acessoVago } from './acessoVago'
import { useAuth } from './AuthContext'

const Ctx = createContext(null)

export function SupervisorDataProvider({ children }) {
  const { profile, portabilidade } = useAuth()
  const teamId = profile?.team_id || null
  const [todos, setTodos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setTodos(await fetchTeam(teamId))
    } catch (err) {
      setError(err.message || 'Falha ao carregar dados da equipe.')
    } finally {
      setLoading(false)
    }
  }, [teamId])

  useEffect(() => {
    reload()
  }, [reload])

  // A equipe de portabilidade (Isaque) não muda.
  const team = useMemo(() => (portabilidade ? todos : todos.filter((p) => !acessoVago(p))), [todos, portabilidade])
  const vagos = useMemo(() => (portabilidade ? [] : todos.filter(acessoVago)), [todos, portabilidade])

  return <Ctx.Provider value={{ team, vagos, loading, error, reload }}>{children}</Ctx.Provider>
}

export function useSupervisorData() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useSupervisorData deve ser usado dentro de <SupervisorDataProvider>')
  return ctx
}
