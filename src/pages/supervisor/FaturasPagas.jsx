import { useEffect, useMemo, useState } from 'react'
import { Search, CheckCircle2, Download, Loader2 } from 'lucide-react'
import Secao from '../../components/ui/Secao'
import { fetchCasosPagos } from '../../lib/api'
import { normTexto } from '../../lib/casos'

// Faturas pagas (10/12/2026, migration_089): todo caso da tela Casos que o
// BKO marcou como "Pagou no PIX" ou "Pagou no boleto" fica salvo aqui.

const mesAtual = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}`
}
const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const numero = (v) => {
  const t = String(v || '').replace(/[^\d,.-]/g, '')
  const n = t.includes(',') ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t)
  return Number.isFinite(n) ? n : 0
}
const reais = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function FaturasPagas() {
  const [mes, setMes] = useState(mesAtual())
  const [itens, setItens] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [bko, setBko] = useState('')
  // Aba: faturas pagas ou contestadas (10/12, migration_090).
  const [tipo, setTipo] = useState('paga')

  useEffect(() => {
    setCarregando(true)
    setErro('')
    fetchCasosPagos(mes).then(setItens).catch((e) => setErro(e.message)).finally(() => setCarregando(false))
  }, [mes])

  const bkos = useMemo(() => [...new Set(itens.map((i) => i.bko_nome).filter(Boolean))].sort(), [itens])
  const visiveis = useMemo(() => {
    const b = normTexto(busca)
    return itens.filter((i) => (i.tipo || 'paga') === tipo && (!bko || i.bko_nome === bko) &&
      (!b || [i.custcode, i.cliente, i.cnpj, i.telefone].some((x) => normTexto(x).includes(b))))
  }, [itens, busca, bko, tipo])
  const total = visiveis.reduce((s, i) => s + numero(i.valor), 0)
  const porBko = useMemo(() => {
    const m = {}
    visiveis.forEach((i) => { const n = i.bko_nome || '—'; m[n] = (m[n] || 0) + 1 })
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }, [visiveis])

  function baixarCsv() {
    const cab = ['Data', 'BKO', tipo === 'paga' ? 'Forma' : 'Protocolo', 'Cliente', 'CNPJ', 'CustCode', 'Telefone', 'Valor', 'Vencimento']
    const linhas = visiveis.map((i) => [quando(i.atualizado_em), i.bko_nome, tipo === 'paga' ? i.forma : i.protocolo, i.cliente, i.cnpj, i.custcode, i.telefone, i.valor, i.vencimento])
    const csv = [cab, ...linhas].map((l) => l.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `faturas-${tipo === 'paga' ? 'pagas' : 'contestadas'}-${mes || 'todas'}.csv`
    a.click()
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Faturas pagas e contestadas</h1>
        <p className="text-sm text-muted">Tudo que os BKOs marcaram na tela Casos como pago (PIX ou boleto) ou como fatura contestada.</p>
      </div>

      <div className="flex gap-2">
        {[['paga', 'Faturas pagas'], ['contestada', 'Faturas contestadas']].map(([v, r]) => (
          <button key={v} type="button" onClick={() => setTipo(v)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${tipo === v ? 'bg-brand-500 text-white' : 'border border-line bg-surface text-ink'}`}>
            {r} ({itens.filter((i) => (i.tipo || 'paga') === v).length})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4"><p className="text-xs text-muted">{tipo === 'paga' ? 'Faturas pagas' : 'Faturas contestadas'}</p><p className="text-2xl font-bold text-emerald-600">{visiveis.length}</p></div>
        <div className="rounded-xl border border-line bg-surface p-4"><p className="text-xs text-muted">Valor somado</p><p className="text-2xl font-bold text-ink">{reais(total)}</p></div>
        <div className="col-span-2 rounded-xl border border-line bg-surface p-4 sm:col-span-1"><p className="text-xs text-muted">Por BKO</p>
          <p className="mt-1 text-sm text-ink">{porBko.length ? porBko.map(([n, q]) => `${n}: ${q}`).join(' · ') : '—'}</p></div>
      </div>

      <Secao titulo="Lista" icone={CheckCircle2}
        acao={<button type="button" onClick={baixarCsv} disabled={!visiveis.length}
          className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-1 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-50">
          <Download size={14} /> Baixar planilha</button>}>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <label className="tim-label">Mês
            <input type="month" className="field-input" value={mes} onChange={(e) => setMes(e.target.value)} />
          </label>
          <button type="button" className="pb-2 text-xs text-brand-500 hover:underline" onClick={() => setMes('')}>Ver todos os meses</button>
          <label className="tim-label">BKO
            <select className="field-input" value={bko} onChange={(e) => setBko(e.target.value)}>
              <option value="">Todos</option>
              {bkos.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="tim-label min-w-[240px] flex-1">Buscar
            <span className="relative">
              <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
              <input className="field-input pl-7" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="CustCode, cliente, CNPJ ou telefone" />
            </span>
          </label>
        </div>

        {erro && <p className="tim-alert">{erro}</p>}
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-paper text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">Quando</th><th className="px-3 py-2">BKO</th><th className="px-3 py-2">{tipo === 'paga' ? 'Forma' : 'Protocolo'}</th>
                <th className="px-3 py-2">Cliente</th><th className="px-3 py-2">CustCode</th><th className="px-3 py-2">Telefone</th>
                <th className="px-3 py-2">Valor</th><th className="px-3 py-2">Vencimento</th>
              </tr>
            </thead>
            <tbody>
              {carregando && <tr><td colSpan={8} className="px-3 py-6 text-center text-muted"><Loader2 size={16} className="mr-2 inline animate-spin" />Carregando…</td></tr>}
              {!carregando && !erro && !visiveis.length && <tr><td colSpan={8} className="px-3 py-6 text-center text-muted">Nada nesse período.</td></tr>}
              {!carregando && visiveis.map((i) => (
                <tr key={i.id} className="border-t border-line">
                  <td className="whitespace-nowrap px-3 py-2 text-xs">{quando(i.atualizado_em)}</td>
                  <td className="px-3 py-2 font-semibold text-ink">{i.bko_nome || '—'}</td>
                  <td className="px-3 py-2">{tipo === 'paga'
                    ? <span className="rounded bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">{i.forma || 'PAGA'}</span>
                    : <span className="font-mono text-xs">{i.protocolo || '—'}</span>}</td>
                  <td className="px-3 py-2"><p className="font-semibold text-ink">{i.cliente || '—'}</p><p className="text-xs text-muted">{i.cnpj}</p></td>
                  <td className="px-3 py-2 font-mono text-xs">{i.custcode}</td>
                  <td className="px-3 py-2 text-xs">{i.telefone || '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2">{i.valor ? `R$ ${i.valor}` : '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs">{i.vencimento || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Secao>
    </div>
  )
}
