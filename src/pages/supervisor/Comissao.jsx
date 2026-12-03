import { useMemo, useState } from 'react'
import { useSupervisorData } from '../../lib/SupervisorDataContext'
import InlineEditableNumber from '../../components/ui/InlineEditableNumber'
import Toast from '../../components/ui/Toast'
import { useToast } from '../../lib/useToast'
import { updatePerformance } from '../../lib/api'
import { fmtMoney } from '../../lib/helpers'
import ExtrasBko from '../../components/comissao/ExtrasBko'
import { useAuth } from '../../lib/AuthContext'

// Refeita em 03/12/2026: uma pessoa por linha (da maior
// comissão pra menor) e os extras em aba separada. Clica no valor pra ajustar.
const ABAS = [['comissao', 'Comissão'], ['extras', 'Extras em dinheiro']]

export default function Comissao() {
  const { team, loading, error, reload } = useSupervisorData()
  const { toast, showToast } = useToast()
  const { contestacaoLabel, portabilidade } = useAuth()
  const [aba, setAba] = useState('comissao')
  const [busca, setBusca] = useState('')

  const pessoas = useMemo(
    () => team
      .map((b) => ({
        id: b.id,
        name: b.name,
        contest: b.performance?.contestations_done ?? 0,
        resched: b.performance?.rescheduling_done ?? 0,
        faturas: b.performance?.faturas_done ?? 0,
        commission: Number(b.performance?.commission || 0),
      }))
      .sort((a, b) => b.commission - a.commission || a.name.localeCompare(b.name, 'pt-BR')),
    [team]
  )
  const maior = pessoas[0]?.commission || 0
  const visiveis = pessoas
    .map((p, i) => ({ ...p, pos: i + 1 }))
    .filter((p) => p.name.toLowerCase().includes(busca.trim().toLowerCase()))

  async function ajustar(id, campo, valor, mensagem) {
    try {
      await updatePerformance(id, { [campo]: valor })
      showToast(mensagem)
      reload()
    } catch (err) {
      showToast(err.message || 'Falha ao atualizar.', 'error')
    }
  }

  async function copiarLista() {
    try {
      await navigator.clipboard.writeText(pessoas.map((p) => `${p.name}\nR$: ${p.commission.toFixed(2).replace('.', ',')}`).join('\n'))
      showToast('Lista copiada.')
    } catch {
      showToast('Não consegui copiar.', 'error')
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2">
        {ABAS.map(([k, t]) => (
          <button key={k} type="button" aria-pressed={aba === k} className={aba === k ? 'btn-primary' : 'btn-ghost'} onClick={() => setAba(k)}>{t}</button>
        ))}
      </div>

      {aba === 'extras' && <ExtrasBko team={team.filter((b) => b.active !== false)} onMudou={reload} />}

      {aba === 'comissao' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input className="field-input max-w-[240px]" aria-label="Buscar pessoa" placeholder="Buscar pessoa" value={busca} onChange={(e) => setBusca(e.target.value)} />
            <button type="button" className="btn-ghost" onClick={copiarLista}>Copiar lista</button>
            <span className="text-sm text-muted">Clique no valor para ajustar.</span>
          </div>

          {error && <p className="tim-alert" role="alert">{error}</p>}
          {loading && !team.length ? <p className="text-sm text-muted">Carregando…</p> : (
            <div className="card divide-y divide-line">
              {visiveis.length === 0 && <p className="p-5 text-sm text-muted">Ninguém encontrado.</p>}
              {visiveis.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                  <span className="w-7 text-sm font-semibold text-muted">{p.pos}º</span>
                  <div className="min-w-[180px] flex-1">
                    <div className="font-semibold text-ink">{p.name}</div>
                    <div className="text-sm text-muted">
                      {p.contest} {contestacaoLabel.toLowerCase()}
                      {!portabilidade && (
                        <>
                          {' · '}{p.resched} reagendamentos{' · '}
                          <InlineEditableNumber value={p.faturas} step="1" onCommit={(v) => ajustar(p.id, 'faturas_done', v, 'Faturas atualizadas.')} /> faturas
                        </>
                      )}
                    </div>
                  </div>
                  <div className="hidden h-2 w-40 overflow-hidden rounded-full bg-paper md:block" aria-hidden>
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${maior > 0 ? Math.max(0, (p.commission / maior) * 100) : 0}%` }} />
                  </div>
                  <div className="ml-auto min-w-[130px] text-right text-lg font-bold tabular-nums text-ink">
                    <InlineEditableNumber value={p.commission} step="0.01" format={fmtMoney} onCommit={(v) => ajustar(p.id, 'commission', v, 'Comissão atualizada.')} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <Toast toast={toast} />
    </div>
  )
}
