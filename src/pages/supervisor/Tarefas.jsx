import { useCallback, useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { hojeISO } from '../../lib/relatorioEquipe'
import Field from '../../components/ui/Field'
import Secao from '../../components/ui/Secao'
import Toast from '../../components/ui/Toast'
import { useToast } from '../../lib/useToast'

// Tarefas pessoais (03/12/2026), no lugar do "Meu relatório" (migration_084).
function mensagemErro(error) {
  if (/schema cache|does not exist/i.test(error.message)) {
    return 'As tarefas ainda não foram ativadas no banco: rode a migration_084 no SQL Editor do Supabase.'
  }
  return error.message
}

export default function Tarefas() {
  const { toast, showToast } = useToast()
  const [lista, setLista] = useState([])
  const [texto, setTexto] = useState('')
  const [prazo, setPrazo] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [verFeitas, setVerFeitas] = useState(false)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('tarefas').select('*')
      .order('prazo', { ascending: true, nullsFirst: false }).order('criado_em')
    setErro(error ? mensagemErro(error) : '')
    setLista(data || [])
    setCarregando(false)
  }, [])

  useEffect(() => { carregar() }, [carregar])

  async function rodar(consulta) {
    const { error } = await consulta
    if (error) {
      showToast(mensagemErro(error), 'error')
      return false
    }
    await carregar()
    return true
  }

  async function adicionar(e) {
    e.preventDefault()
    if (!texto.trim()) return
    setSalvando(true)
    const ok = await rodar(supabase.from('tarefas').insert({ texto: texto.trim(), prazo: prazo || null }))
    setSalvando(false)
    if (ok) {
      setTexto('')
      setPrazo('')
    }
  }

  function excluir(t) {
    if (window.confirm(`Excluir "${t.texto}"? Não dá pra desfazer.`)) rodar(supabase.from('tarefas').delete().eq('id', t.id))
  }

  const abertas = lista.filter((t) => !t.feita)
  const feitas = lista.filter((t) => t.feita)
  const hoje = hojeISO()

  const linha = (t) => (
    <div key={t.id} className="flex items-center gap-3 px-4 py-3 text-sm">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input type="checkbox" checked={t.feita} onChange={() => rodar(supabase.from('tarefas').update({ feita: !t.feita }).eq('id', t.id))} />
        <span className={`min-w-0 break-words ${t.feita ? 'text-muted line-through' : 'text-ink'}`}>{t.texto}</span>
      </label>
      {t.prazo && (
        <span className={!t.feita && t.prazo < hoje ? 'badge-bad' : 'badge-neutral'}>
          {t.prazo === hoje ? 'Hoje' : t.prazo.split('-').reverse().join('/')}{!t.feita && t.prazo < hoje ? ' (atrasada)' : ''}
        </span>
      )}
      <button type="button" className="rounded-md p-1.5 text-bad-text hover:bg-bad-bg" aria-label={`Excluir ${t.texto}`} onClick={() => excluir(t)}>
        <Trash2 size={15} />
      </button>
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <Secao titulo="Nova tarefa">
        <form onSubmit={adicionar} className="grid items-end gap-3 sm:grid-cols-[1fr_auto_auto]">
          <Field label="O que fazer">
            <input className="field-input" maxLength={300} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </Field>
          <Field label="Prazo (opcional)">
            <input type="date" className="field-input" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
          </Field>
          <button type="submit" className="btn-primary" disabled={salvando || !texto.trim()}>{salvando ? 'Salvando…' : 'Adicionar'}</button>
        </form>
      </Secao>

      {erro && <p className="tim-alert" role="alert">{erro}</p>}
      {carregando && <p className="text-sm text-muted">Carregando…</p>}
      {!carregando && !erro && (
        <Secao titulo={`Para fazer (${abertas.length})`}>
          {abertas.length ? <div className="divide-y divide-line">{abertas.map(linha)}</div> : <p className="text-sm text-muted">Nenhuma tarefa para fazer.</p>}
        </Secao>
      )}
      {feitas.length > 0 && (
        <div className="flex flex-col gap-3">
          <button type="button" className="btn-ghost self-start" aria-expanded={verFeitas} onClick={() => setVerFeitas((v) => !v)}>
            {verFeitas ? 'Esconder feitas' : `Ver feitas (${feitas.length})`}
          </button>
          {verFeitas && <div className="card divide-y divide-line">{feitas.map(linha)}</div>}
        </div>
      )}
      <Toast toast={toast} />
    </div>
  )
}
