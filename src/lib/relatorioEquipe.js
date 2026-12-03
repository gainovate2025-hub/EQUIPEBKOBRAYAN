import { supabase } from './supabaseClient'

export function hojeISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// O que a equipe lançou no painel num dia (horário de São Paulo).
export async function numerosDoPainel(data, team) {
  const ini = new Date(`${data}T00:00:00-03:00`)
  const fim = new Date(ini.getTime() + 24 * 3600 * 1000)
  const doDia = async (tabela, campos, coluna) => {
    const { data: r, error } = await supabase.from(tabela).select(campos)
      .gte(coluna, ini.toISOString()).lt(coluna, fim.toISOString())
    if (error) throw error
    return r
  }
  const [cont, reag, comp] = await Promise.all([
    doDia('fatura_custcodes', 'bko_id', 'enviado_em'),
    doDia('reagendamento_casos', 'bko_id, quantidade', 'criado_em'),
    doDia('comprovantes_fatura', 'user_id', 'enviado_em'),
  ])
  return team.map((p) => ({
    nome: p.name,
    contestacoes: cont.filter((x) => x.bko_id === p.id).length,
    reagendamentos: reag.filter((x) => x.bko_id === p.id).reduce((s, x) => s + (x.quantidade || 1), 0),
    comprovantes: comp.filter((x) => x.user_id === p.id).length,
  }))
}
