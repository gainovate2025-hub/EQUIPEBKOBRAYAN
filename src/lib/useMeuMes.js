import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

// Soma do "Meu relatório" do mês atual (migration_078). O painel é zerado
// todo mês, então só o mês atual conta. Sem a tabela: tudo zero (ativo=false).
export function useMeuMes(userId) {
  const [eu, setEu] = useState({ contest: 0, faturas: 0, resched: 0, commission: 0, temAlgo: false, ativo: false })
  useEffect(() => {
    if (!userId) return
    const d = new Date()
    const ini = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
    supabase
      .from('relatorios_pessoais')
      .select('contestacoes, faturas, reagendamentos')
      .eq('user_id', userId)
      .gte('data', ini)
      .then(({ data, error }) => {
        if (error) return
        const s = (data || []).reduce((t, l) => ({
          contest: t.contest + (l.contestacoes || 0),
          faturas: t.faturas + (l.faturas || 0),
          resched: t.resched + (l.reagendamentos || 0),
        }), { contest: 0, faturas: 0, resched: 0 })
        const commission = s.contest * 2 + s.faturas * 2 + s.resched * 1
        setEu({ ...s, commission, temAlgo: (data || []).length > 0, ativo: true })
      })
  }, [userId])
  return eu
}
