import { useSupervisorData } from '../../lib/SupervisorDataContext'
import { useAuth } from '../../lib/AuthContext'
import { useMeuMes } from '../../lib/useMeuMes'
import { HeroCardWhite } from '../../components/ui/HeroCard'
import { fmtMoney } from '../../lib/helpers'

// Saiu do Início e virou opção à parte (03/12/2026): metade da comissão dos
// BKOs + o que o supervisor fez no mês.
export default function MinhaComissao() {
  const { team, loading, error } = useSupervisorData()
  const { user } = useAuth()
  const eu = useMeuMes(user?.id)
  if (loading && !team.length) return <p className="text-sm text-muted">Carregando…</p>
  if (error) return <p className="tim-alert" role="alert">{error}</p>

  const pessoas = team
    .map((b) => ({ id: b.id, name: b.name, valor: Number(b.performance?.commission || 0) }))
    .filter((p) => p.valor)
    .sort((a, b) => b.valor - a.valor)
  const metade = pessoas.reduce((s, p) => s + p.valor, 0) / 2

  return (
    <div className="flex flex-col gap-6">
      <div className="flex">
        <HeroCardWhite label="Minha comissão" value={fmtMoney(metade + eu.commission)} minWidth={280} />
      </div>
      <div className="card divide-y divide-line">
        {pessoas.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
            <div>
              <div className="font-semibold text-ink">{p.name}</div>
              <div className="text-sm text-muted">Comissão: {fmtMoney(p.valor)}</div>
            </div>
            <span className="font-bold tabular-nums text-ink">{fmtMoney(p.valor / 2)}</span>
          </div>
        ))}
        {eu.commission > 0 && (
          <div className="flex items-center justify-between gap-4 px-5 py-3.5">
            <div>
              <div className="font-semibold text-ink">Você</div>
              <div className="text-sm text-muted">{eu.contest} contestações · {eu.faturas} faturas · {eu.resched} reagendamentos</div>
            </div>
            <span className="font-bold tabular-nums text-ink">{fmtMoney(eu.commission)}</span>
          </div>
        )}
        {!pessoas.length && !eu.commission && <p className="p-5 text-sm text-muted">Nenhuma comissão neste mês.</p>}
      </div>
    </div>
  )
}
