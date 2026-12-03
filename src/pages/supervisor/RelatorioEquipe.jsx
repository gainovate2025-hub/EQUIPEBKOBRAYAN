import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/AuthContext'
import { useSupervisorData } from '../../lib/SupervisorDataContext'
import FolhaRelatorio, { dataBR, diaSemana } from '../../components/relatorio/FolhaRelatorio'
import Field from '../../components/ui/Field'
import Toast from '../../components/ui/Toast'
import { CAMPOS_RELATORIO as CAMPOS, carregarRelatorio, hojeISO, lerImagem, numerosDoPainel, salvarRelatorio } from '../../lib/relatorioEquipe'
import { useToast } from '../../lib/useToast'

// Relatório diário da equipe (pedido do Brayan em 03/12/2026). Começa com o
// que está lançado no painel; o supervisor corrige e salva (migration_083).
// Não mexe na comissão.

function mensagemErro(error) {
  if (/relatorios_equipe|schema cache|does not exist/i.test(error.message)) {
    return 'O relatório ainda não foi ativado no banco: rode a migration_083 no SQL Editor do Supabase.'
  }
  return error.message
}

export default function RelatorioEquipe() {
  const { profile } = useAuth()
  const { team, loading } = useSupervisorData()
  const { toast, showToast } = useToast()
  const { state } = useLocation()
  const [data, setData] = useState(state?.dia || hojeISO())
  const [importante, setImportante] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [minutos, setMinutos] = useState(10)
  const [prints, setPrints] = useState([])
  const [linhas, setLinhas] = useState([])
  const [salvo, setSalvo] = useState(false)
  const [editando, setEditando] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const teamId = profile?.team_id

  const carregar = useCallback(async (valido) => {
    if (loading || !teamId || !data) return
    setCarregando(true)
    setErro('')
    setEditando(false)
    setLinhas([])
    setImportante('')
    setObservacoes('')
    setMinutos(10)
    setPrints([])
    try {
      const r = await carregarRelatorio(teamId, data, team)
      if (!valido()) return
      setLinhas(r.linhas)
      setImportante(r.importante)
      setObservacoes(r.observacoes)
      setMinutos(r.minutos)
      setPrints(r.prints)
      setSalvo(r.salvo)
    } catch (e) {
      if (valido()) setErro(mensagemErro(e))
    } finally {
      if (valido()) setCarregando(false)
    }
  }, [data, team, teamId, loading])

  useEffect(() => {
    let vivo = true
    carregar(() => vivo)
    return () => { vivo = false }
  }, [carregar])

  function mudar(nome, campo, valor) {
    const n = Number(valor.replace(/\D/g, ''))
    setLinhas((ls) => ls.map((l) => (l.nome === nome ? { ...l, [campo]: n } : l)))
  }

  async function salvar() {
    if (!(minutos > 0)) return showToast('Preencha os minutos por contestação.', 'error')
    setSalvando(true)
    try {
      await salvarRelatorio(teamId, data, { linhas, importante, observacoes, minutos, prints })
    } catch (e) {
      return showToast(mensagemErro(e), 'error')
    } finally {
      setSalvando(false)
    }
    setSalvo(true)
    setEditando(false)
    showToast('Relatório salvo.')
  }

  async function usarPainel() {
    try {
      setLinhas(await numerosDoPainel(data, team))
    } catch (e) {
      showToast(mensagemErro(e), 'error')
    }
  }

  async function escolherPrints(e) {
    const arqs = [...(e.target.files || [])]
    e.target.value = ''
    try {
      const novos = await Promise.all(arqs.map(lerImagem))
      setPrints((ps) => [...ps, ...novos])
    } catch {
      showToast('Não consegui abrir essa imagem.', 'error')
    }
  }

  const visiveis = editando ? linhas : linhas.filter((l) => CAMPOS.some(([c]) => l[c]))
  const total = (c) => linhas.reduce((s, l) => s + (l[c] || 0), 0)
  const pronto = !carregando && !erro
  // Quem tem o Assistente só vê a folha depois que ele gera o relatório.
  const mostrar = pronto && (salvo || profile?.username !== 'brayan')

  async function copiar() {
    const t = [`*Relatório BKO ${dataBR(data)} (${diaSemana(data)})*`]
    if (importante) t.push('', `*IMPORTANTE:* ${importante}`)
    for (const [c, nome] of CAMPOS) {
      const ls = visiveis.filter((l) => l[c])
      if (ls.length) t.push('', `*${nome}: ${total(c)}*`, ...ls.map((l) => `${l.nome}: ${l[c]}`))
    }
    if (observacoes) t.push('', '*Observações*', observacoes)
    try {
      await navigator.clipboard.writeText(t.join('\n'))
      showToast('Texto copiado.')
    } catch {
      showToast('Não consegui copiar.', 'error')
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Dia">
          <input type="date" className="field-input" value={data} max={hojeISO()} onChange={(e) => e.target.value && setData(e.target.value)} disabled={editando} />
        </Field>
        {mostrar && !editando && (
          <>
            <button type="button" className="btn-primary" onClick={() => setEditando(true)}>{salvo ? 'Editar relatório' : 'Montar relatório'}</button>
            <button type="button" className="btn-ghost" onClick={() => window.print()}>Salvar em PDF</button>
            <button type="button" className="btn-ghost" onClick={copiar}>Copiar texto</button>
          </>
        )}
        {editando && (
          <>
            <button type="button" className="btn-primary" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
            <button type="button" className="btn-ghost" onClick={usarPainel} disabled={salvando}>Usar números do painel</button>
            <button type="button" className="btn-ghost" onClick={() => carregar(() => true)} disabled={salvando}>Cancelar</button>
          </>
        )}
      </div>

      {carregando && <p className="text-sm text-muted">Carregando…</p>}
      {erro && <p className="tim-alert" role="alert">{erro}</p>}

      {pronto && editando && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Aviso importante (faixa vermelha)">
            <textarea className="field-input min-h-[80px]" value={importante} onChange={(e) => setImportante(e.target.value)} />
          </Field>
          <Field label="Observações">
            <textarea className="field-input min-h-[80px]" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} />
          </Field>
          <Field label="Minutos por contestação">
            <input className="field-input" inputMode="numeric" value={minutos || ''} onChange={(e) => setMinutos(Number(e.target.value.replace(/\D/g, '').slice(0, 3)))} />
          </Field>
          <div>
            <Field label="Prints (pode escolher vários)">
              <input type="file" accept="image/*" multiple className="field-input" onChange={escolherPrints} />
            </Field>
            {prints.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-3">
                {prints.map((p, i) => (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <img src={p} alt={`Print ${i + 1}`} className="h-20 rounded-md" />
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setPrints((ps) => ps.filter((_, n) => n !== i))}>Tirar</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {pronto && !mostrar && (
        <div className="card flex flex-col items-start gap-4 p-6">
          <p className="text-ink">Ainda não tem relatório desse dia.</p>
          <Link className="btn-primary" to="/supervisor/assistente">Gerar no Assistente</Link>
        </div>
      )}

      {mostrar && (
        <>
          {!salvo && <p className="text-sm text-muted">Ainda não salvo: estes são os números lançados no painel.</p>}
          <FolhaRelatorio data={data} rel={{ linhas, importante, observacoes, minutos, prints }} editando={editando} mudar={mudar} />
        </>
      )}
      <Toast toast={toast} />
    </div>
  )
}
