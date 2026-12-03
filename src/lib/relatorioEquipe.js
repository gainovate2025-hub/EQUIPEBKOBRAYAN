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

export const CAMPOS_RELATORIO = [
  ['contestacoes', 'Contestações'],
  ['reagendamentos', 'Reagendamentos'],
  ['comprovantes', 'Comprovantes de fatura'],
]

// Diminui o print antes de guardar (fica no banco, só a equipe vê).
export async function lerImagem(arquivo) {
  const img = await createImageBitmap(arquivo)
  const k = Math.min(1, 1000 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k)
  c.height = Math.round(img.height * k)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.75)
}

// Os prints vão juntos na coluna "imagem" (lista). Um print só, do formato
// antigo, também é lido.
export function lerPrints(imagem) {
  if (!imagem) return []
  if (!imagem.startsWith('[')) return [imagem]
  try { return JSON.parse(imagem) } catch { return [] }
}

// Junta o salvo com o resto da equipe, pra ninguém sumir da tela.
export function comEquipe(linhas, team) {
  const faltam = team.filter((p) => !linhas.some((l) => l.nome === p.name))
  return [...linhas, ...faltam.map((p) => ({ nome: p.name, contestacoes: 0, reagendamentos: 0, comprovantes: 0 }))]
}

export async function carregarRelatorio(teamId, data, team) {
  const { data: r, error } = await supabase.from('relatorios_equipe').select('*')
    .eq('team_id', teamId).eq('data', data).maybeSingle()
  if (error) throw error
  return {
    salvo: !!r,
    linhas: r ? comEquipe(r.linhas, team) : await numerosDoPainel(data, team),
    importante: r?.importante || '',
    observacoes: r?.observacoes || '',
    minutos: r?.minutos || 10,
    prints: lerPrints(r?.imagem),
  }
}

export async function salvarRelatorio(teamId, data, rel) {
  const imagem = rel.prints.length ? JSON.stringify(rel.prints) : null
  if (imagem && imagem.length >= 1500000) throw new Error('São prints demais para um relatório. Tire algum e salve de novo.')
  const { error } = await supabase.from('relatorios_equipe').upsert({
    team_id: teamId,
    data,
    importante: rel.importante.trim() || null,
    observacoes: rel.observacoes.trim() || null,
    minutos: rel.minutos,
    imagem,
    linhas: rel.linhas.filter((l) => CAMPOS_RELATORIO.some(([c]) => l[c])),
    atualizado_em: new Date().toISOString(),
  }, { onConflict: 'team_id,data' })
  if (error) throw error
}
