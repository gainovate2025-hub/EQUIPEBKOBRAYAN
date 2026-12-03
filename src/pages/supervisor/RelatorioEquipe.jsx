import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../lib/AuthContext'
import { useSupervisorData } from '../../lib/SupervisorDataContext'
import Field from '../../components/ui/Field'
import Toast from '../../components/ui/Toast'
import { hojeISO, numerosDoPainel } from '../../lib/relatorioEquipe'
import { useToast } from '../../lib/useToast'

// Relatório diário da equipe (pedido do Brayan em 03/12/2026). Começa com o
// que está lançado no painel; o supervisor corrige e salva (migration_083).
// Não mexe na comissão.

const CAMPOS = [
  ['contestacoes', 'Contestações'],
  ['reagendamentos', 'Reagendamentos'],
  ['comprovantes', 'Comprovantes de fatura'],
]

function mensagemErro(error) {
  if (/relatorios_equipe|schema cache|does not exist/i.test(error.message)) {
    return 'O relatório ainda não foi ativado no banco: rode a migration_083 no SQL Editor do Supabase.'
  }
  return error.message
}

// Junta o salvo com o resto da equipe, pra ninguém sumir da tela.
function comEquipe(linhas, team) {
  const faltam = team.filter((p) => !linhas.some((l) => l.nome === p.name))
  return [...linhas, ...faltam.map((p) => ({ nome: p.name, contestacoes: 0, reagendamentos: 0, comprovantes: 0 }))]
}

const dataBR = (iso) => iso.split('-').reverse().join('/')
const diaSemana = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long' })

// Diminui o print antes de guardar (fica no banco, só a equipe vê).
async function lerImagem(arquivo) {
  const img = await createImageBitmap(arquivo)
  const k = Math.min(1, 900 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k)
  c.height = Math.round(img.height * k)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.8)
}

// Na impressão (Salvar em PDF) sai só a folha do relatório.
const ESTILO = `
.folha{background:#fff;color:#1a1a1a;font:14px/1.45 Arial,Helvetica,sans-serif;max-width:820px;width:100%;margin:0 auto;padding:24px;border:1px solid #d5d9df}
.folha .cab{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;border-bottom:2px solid #1f3a5f;padding-bottom:8px;margin-bottom:18px}
.folha .cab b{font-size:20px}.folha .cab span{font-size:13px;color:#555b63}
.folha h2{font-size:14px;font-weight:bold;text-transform:uppercase;margin:22px 0 6px}
.folha .rolagem{overflow-x:auto}
.folha table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.folha th,.folha td{border:1px solid #b9bec6;padding:6px 10px;text-align:center}
.folha th{background:#1f3a5f;color:#fff;font-size:13px}
.folha td:first-child{text-align:left;font-weight:bold}
.folha .prod tbody tr:nth-child(even) td{background:#f2f4f7}
.folha tfoot td{background:#e3e8ef;font-weight:bold}
.folha .imp{background:#c0281f;color:#fff;border-radius:6px;padding:14px 18px;margin-bottom:18px}
.folha .imp p{font-size:20px;line-height:1.3;white-space:pre-wrap}
.folha .tempo{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}
.folha .tempo img{width:170px;border:1px solid #b9bec6}.folha .tempo>div{flex:1 1 280px}
.folha .calc td{font-weight:normal}.folha .calc td:last-child{text-align:right}.folha .calc tfoot td{font-weight:bold}
.folha input{width:72px;text-align:center;border:1px solid #b9bec6;border-radius:4px;padding:4px}
@media print{
 body *{visibility:hidden}
 .folha,.folha *{visibility:visible;-webkit-print-color-adjust:exact;print-color-adjust:exact}
 .folha{position:absolute;left:0;top:0;max-width:none;border:0;padding:0}
}`

export default function RelatorioEquipe() {
  const { profile } = useAuth()
  const { team, loading } = useSupervisorData()
  const { toast, showToast } = useToast()
  const [data, setData] = useState(hojeISO())
  const [importante, setImportante] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [minutos, setMinutos] = useState(10)
  const [imagem, setImagem] = useState(null)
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
    setImagem(null)
    try {
      const { data: r, error } = await supabase.from('relatorios_equipe').select('*')
        .eq('team_id', teamId).eq('data', data).maybeSingle()
      if (error) throw error
      const novas = r ? comEquipe(r.linhas, team) : await numerosDoPainel(data, team)
      if (!valido()) return
      setLinhas(novas)
      setImportante(r?.importante || '')
      setObservacoes(r?.observacoes || '')
      setMinutos(r?.minutos || 10)
      setImagem(r?.imagem || null)
      setSalvo(!!r)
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
    const { error } = await supabase.from('relatorios_equipe').upsert({
      team_id: teamId,
      data,
      importante: importante.trim() || null,
      observacoes: observacoes.trim() || null,
      minutos,
      imagem,
      linhas: linhas.filter((l) => CAMPOS.some(([c]) => l[c])),
      atualizado_em: new Date().toISOString(),
    }, { onConflict: 'team_id,data' })
    setSalvando(false)
    if (error) return showToast(mensagemErro(error), 'error')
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

  async function escolherImagem(e) {
    const arq = e.target.files?.[0]
    e.target.value = ''
    if (!arq) return
    try {
      setImagem(await lerImagem(arq))
    } catch {
      showToast('Não consegui abrir essa imagem.', 'error')
    }
  }

  const visiveis = editando ? linhas : linhas.filter((l) => CAMPOS.some(([c]) => l[c]))
  const total = (c) => linhas.reduce((s, l) => s + (l[c] || 0), 0)
  const pronto = !carregando && !erro
  const maximo = minutos > 0 ? Math.floor(360 / minutos) : '-'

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
      <style>{ESTILO}</style>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Dia">
          <input type="date" className="field-input" value={data} max={hojeISO()} onChange={(e) => e.target.value && setData(e.target.value)} disabled={editando} />
        </Field>
        {pronto && !editando && (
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
            <Field label="Print da ligação (opcional)">
              <input type="file" accept="image/*" className="field-input" onChange={escolherImagem} />
            </Field>
            {imagem && <button type="button" className="btn-ghost mt-2" onClick={() => setImagem(null)}>Tirar o print</button>}
          </div>
        </div>
      )}

      {pronto && (
        <>
          {!salvo && <p className="text-sm text-muted">Ainda não salvo: estes são os números lançados no painel.</p>}
          <div className="folha">
            <div className="cab"><b>Relatório diário · Equipe BKO</b><span>Data: {dataBR(data)} ({diaSemana(data)})</span></div>
            {importante && <div className="imp" role="note"><strong>IMPORTANTE</strong><p>{importante}</p></div>}
            <h2 style={{ marginTop: 0 }}>Produção por BKO</h2>
            {visiveis.length === 0 ? <p>Nada lançado nesse dia.</p> : (
              <div className="rolagem">
                <table className="prod">
                  <thead><tr><th>BKO</th>{CAMPOS.map(([c, t]) => <th key={c}>{t}</th>)}</tr></thead>
                  <tbody>
                    {visiveis.map((l) => (
                      <tr key={l.nome}>
                        <td>{l.nome}</td>
                        {CAMPOS.map(([c, t]) => (
                          <td key={c}>
                            {editando
                              ? <input inputMode="numeric" aria-label={`${t} de ${l.nome}`} value={l[c] || ''} placeholder="0" onChange={(e) => mudar(l.nome, c, e.target.value)} />
                              : l[c] || '-'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr><td>Total</td>{CAMPOS.map(([c]) => <td key={c}>{total(c)}</td>)}</tr></tfoot>
                </table>
              </div>
            )}
            <h2>Tempo de atendimento</h2>
            <div className="tempo">
              {imagem && <img src={imagem} alt="Print da ligação" />}
              <div>
                <p style={{ marginBottom: 10 }}>Uma contestação leva em média <b>{minutos} minutos</b>.</p>
                <table className="calc">
                  <tbody>
                    <tr><td>Tempo no escritório</td><td>7 h</td></tr>
                    <tr><td>Almoço</td><td>- 1 h</td></tr>
                    <tr><td>Tempo de trabalho</td><td>6 h = 360 min</td></tr>
                    <tr><td>Tempo por contestação</td><td>{minutos} min</td></tr>
                  </tbody>
                  <tfoot><tr><td>Máximo por pessoa (360 ÷ {minutos})</td><td>{maximo}</td></tr></tfoot>
                </table>
              </div>
            </div>
            {observacoes && <><h2>Observações</h2><p style={{ whiteSpace: 'pre-wrap' }}>{observacoes}</p></>}
          </div>
        </>
      )}
      <Toast toast={toast} />
    </div>
  )
}
