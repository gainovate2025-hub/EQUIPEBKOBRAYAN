import { useEffect, useMemo, useState } from 'react'
import { Receipt, Hash, CalendarClock } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { useSupervisorData } from '../../lib/SupervisorDataContext'
import { fmtMoney } from '../../lib/helpers'

// "Relatório e comissão" (09/12/2026): produção de cada BKO num tipo só
// (fatura, contestação ou reagendamento) — hoje e no mês — e quanto isso dá
// de comissão no mês. Só na equipe de contestação (a do Isaque não vê).
// Valores: fatura R$3 (antes de 07/12/2026, R$2), contestação ainda sem
// valor (não conta as marcadas "refazer"), reagendamento R$1. A comissão total oficial
// continua sendo a de "Comissão da equipe".

const TIPOS = [
  { id: 'fatura', rotulo: 'Fatura', icone: Receipt },
  { id: 'contestacao', rotulo: 'Contestação', icone: Hash },
  { id: 'reagendamento', rotulo: 'Reagendamento', icone: CalendarClock },
]

function diaSP(iso) {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

async function carregar(tipo, inicioMes) {
  const ini = new Date(`${inicioMes}T00:00:00-03:00`).toISOString()
  if (tipo === 'fatura') {
    const { data, error } = await supabase.from('comprovantes_fatura')
      .select('user_id, enviado_em, comprovado_em, arquivo_path').gte('enviado_em', ini)
    if (error) throw error
    return data.filter((x) => x.arquivo_path).map((x) => {
      const dia = diaSP(x.comprovado_em || x.enviado_em)
      return { quem: x.user_id, dia, qtd: 1, valor: dia >= '2026-12-07' ? 3 : 2 }
    })
  }
  if (tipo === 'contestacao') {
    const { data, error } = await supabase.from('fatura_custcodes')
      .select('bko_id, enviado_em, status').gte('enviado_em', ini)
    if (error) throw error
    return data.filter((x) => x.status !== 'refazer').map((x) => ({ quem: x.bko_id, dia: diaSP(x.enviado_em), qtd: 1, valor: 0 }))
  }
  const { data, error } = await supabase.from('reagendamento_casos')
    .select('bko_id, criado_em, quantidade').gte('criado_em', ini)
  if (error) throw error
  return data.map((x) => ({ quem: x.bko_id, dia: diaSP(x.criado_em), qtd: x.quantidade || 1, valor: x.quantidade || 1 }))
}

export default function ProducaoBkos() {
  const { team, loading } = useSupervisorData()
  const [tipo, setTipo] = useState('fatura')
  const [itens, setItens] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  const hoje = diaSP(new Date().toISOString())
  const inicioMes = `${hoje.slice(0, 7)}-01`

  useEffect(() => {
    let vivo = true
    setCarregando(true)
    setErro('')
    carregar(tipo, inicioMes)
      .then((r) => { if (vivo) setItens(r) })
      .catch((e) => { if (vivo) setErro(e.message || 'Falha ao carregar.') })
      .finally(() => { if (vivo) setCarregando(false) })
    return () => { vivo = false }
  }, [tipo, inicioMes])

  const linhas = useMemo(() => team
    .filter((p) => p.active !== false)
    .map((p) => {
      const meus = itens.filter((x) => x.quem === p.id)
      return {
        id: p.id,
        nome: p.name,
        hoje: meus.filter((x) => x.dia === hoje).reduce((s, x) => s + x.qtd, 0),
        mes: meus.reduce((s, x) => s + x.qtd, 0),
        comissao: meus.reduce((s, x) => s + x.valor, 0),
      }
    })
    .sort((a, b) => b.mes - a.mes || a.nome.localeCompare(b.nome, 'pt-BR')), [team, itens, hoje])

  const total = linhas.reduce((t, l) => ({ hoje: t.hoje + l.hoje, mes: t.mes + l.mes, comissao: t.comissao + l.comissao }), { hoje: 0, mes: 0, comissao: 0 })
  const maior = linhas[0]?.mes || 0
  const nomeTipo = TIPOS.find((t) => t.id === tipo).rotulo
  // Contestação ainda não tem valor de comissão definido (Brayan, 09/12).
  const semValor = tipo === 'contestacao'
  const dinheiro = (v) => (semValor ? '—' : fmtMoney(v))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {TIPOS.map((t) => (
          <button key={t.id} type="button" aria-pressed={tipo === t.id}
            className={`${tipo === t.id ? 'btn-primary' : 'btn-ghost'} inline-flex items-center gap-2`}
            onClick={() => setTipo(t.id)}>
            <t.icone size={16} /> {t.rotulo}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[['Hoje', total.hoje], ['No mês', total.mes], ['Comissão no mês', dinheiro(total.comissao)]].map(([r, v]) => (
          <div key={r} className="card px-4 py-3">
            <p className="text-xs text-muted">{r}</p>
            <p className="text-2xl font-bold tabular-nums text-ink">{v}</p>
          </div>
        ))}
      </div>

      {erro && <p className="tim-alert" role="alert">{erro}</p>}
      {(carregando || loading) && !linhas.length ? <p className="text-sm text-muted">Carregando…</p> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">BKO</th>
                <th className="px-3 py-3 text-right">Hoje</th>
                <th className="px-3 py-3 text-right">No mês</th>
                <th className="hidden px-3 py-3 md:table-cell" aria-hidden />
                <th className="px-5 py-3 text-right">Comissão ({nomeTipo.toLowerCase()})</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.id} className="border-t border-line">
                  <td className="px-5 py-3 font-semibold text-ink">{l.nome}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{l.hoje}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums text-ink">{l.mes}</td>
                  <td className="hidden w-40 px-3 py-3 md:table-cell">
                    <div className="h-2 overflow-hidden rounded-full bg-paper">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${maior ? (l.mes / maior) * 100 : 0}%` }} />
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right font-bold tabular-nums text-ink">{dinheiro(l.comissao)}</td>
                </tr>
              ))}
              {!linhas.length && <tr><td colSpan={5} className="px-5 py-8 text-center text-muted">Ninguém na equipe.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">
        Fatura R$3 (as de antes de 07/12 valem R$2) · reagendamento R$1 · contestação ainda sem valor. Sem extras e ajustes manuais.
      </p>
    </div>
  )
}
