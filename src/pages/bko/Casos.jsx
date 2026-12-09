import { useMemo, useState } from 'react'
import { Search, MessageCircle, Clock, Table2, Filter } from 'lucide-react'
import Secao from '../../components/ui/Secao'

// Tela "Casos" (09/12/2026) — DESIGN, ainda com dados de exemplo.
// Planilha dos casos de cobrança: o BKO escolhe a aba e o filtro, marca a
// situação do cliente (a data e a hora entram sozinhas) e escreve uma obs.
// Falta ligar na planilha CONTROLE DE FATURAS (próximo passo).

export const SITUACOES = [
  { valor: '', rotulo: 'Sem contato', cor: 'bg-slate-500/15 text-muted border-slate-500/30' },
  { valor: 'pix', rotulo: 'Pagou no PIX', cor: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/40' },
  { valor: 'boleto', rotulo: 'Pagou no boleto', cor: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/40' },
  { valor: 'comprovante', rotulo: 'Aguardando comprovante', cor: 'bg-amber-500/15 text-amber-600 border-amber-500/40' },
  { valor: 'promessa', rotulo: 'Promessa de pagamento', cor: 'bg-sky-500/15 text-sky-600 border-sky-500/40' },
  { valor: 'nao_atendeu', rotulo: 'Cliente não atendeu', cor: 'bg-violet-500/15 text-violet-600 border-violet-500/40' },
  { valor: 'recusa', rotulo: 'Cliente se recusa a pagar', cor: 'bg-red-500/15 text-red-600 border-red-500/40' },
]
const POR_VALOR = Object.fromEntries(SITUACOES.map((s) => [s.valor, s]))

const ABAS = ['CONTROLE DE FATURAS', 'FATURAS DEZEMBRO', 'FATURAS NOVEMBRO', 'REAGENDAMENTOS']

// Dados inventados só pra ver o visual.
const EXEMPLO = [
  ['Padaria Exemplo LTDA', '00.000.001/0001-01', '7.1000001', '11 90000-0001', '15/12/2026', '189,90', 'pix', '08/12 14:32', 'Mandou o comprovante no WhatsApp', 'Ana'],
  ['Oficina Modelo ME', '00.000.002/0001-02', '7.1000002', '21 90000-0002', '15/12/2026', '1.025,81', 'promessa', '08/12 15:10', 'Vai pagar sexta (12/12)', 'Bruno'],
  ['Mercadinho Teste', '00.000.003/0001-03', '7.1000003', '31 90000-0003', '10/12/2026', '53,41', 'nao_atendeu', '08/12 16:02', 'Tentei 3x, caixa postal', 'Ana'],
  ['Clínica Fictícia', '00.000.004/0001-04', '7.1000004', '41 90000-0004', '15/12/2026', '312,00', 'comprovante', '09/12 09:15', 'Disse que pagou, vai mandar print', 'Carla'],
  ['Transportes Demo', '00.000.005/0001-05', '7.1000005', '51 90000-0005', '05/12/2026', '2.140,50', 'recusa', '09/12 09:40', 'Diz que não reconhece a cobrança', 'Bruno'],
  ['Loja Amostra', '00.000.006/0001-06', '7.1000006', '61 90000-0006', '15/12/2026', '99,90', '', '', '', ''],
  ['Pet Shop Exemplo', '00.000.007/0001-07', '7.1000007', '71 90000-0007', '20/12/2026', '75,17', 'boleto', '09/12 10:05', '', 'Carla'],
  ['Escritório Modelo', '00.000.008/0001-08', '7.1000008', '81 90000-0008', '15/12/2026', '640,00', '', '', '', ''],
  ['Restaurante Teste', '00.000.009/0001-09', '7.1000009', '11 90000-0009', '10/12/2026', '1.330,25', 'promessa', '09/12 10:48', 'Paga dia 15', 'Ana'],
  ['Academia Fictícia', '00.000.010/0001-10', '7.1000010', '21 90000-0010', '15/12/2026', '210,40', '', '', '', ''],
].map(([cliente, cnpj, custcode, telefone, vencimento, valor, situacao, dataHora, obs, bko], i) => ({
  id: i + 1, cliente, cnpj, custcode, telefone, vencimento, valor, situacao, dataHora, obs, bko,
}))

function agora() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function linkWhats(tel) {
  const n = tel.replace(/\D/g, '')
  return `https://wa.me/55${n}`
}

function SeletorSituacao({ valor, onChange }) {
  const s = POR_VALOR[valor] || SITUACOES[0]
  return (
    <select
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full min-w-[215px] cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold outline-none ${s.cor}`}
    >
      {SITUACOES.map((o) => (
        <option key={o.valor} value={o.valor}>{o.rotulo}</option>
      ))}
    </select>
  )
}

export default function BkoCasos({ meuNome = 'Você' }) {
  const [aba, setAba] = useState(ABAS[0])
  const [filtro, setFiltro] = useState('todos')
  const [busca, setBusca] = useState('')
  const [soMeus, setSoMeus] = useState(false)
  const [linhas, setLinhas] = useState(EXEMPLO)

  function mudar(id, campos) {
    setLinhas((ls) => ls.map((l) => (l.id === id ? { ...l, ...campos } : l)))
  }

  const contagem = useMemo(() => {
    const c = { todos: linhas.length }
    linhas.forEach((l) => { c[l.situacao] = (c[l.situacao] || 0) + 1 })
    return c
  }, [linhas])

  const visiveis = useMemo(() => {
    const b = busca.trim().toLowerCase()
    const bDig = b.replace(/\D/g, '')
    return linhas.filter((l) => {
      if (filtro !== 'todos' && l.situacao !== filtro) return false
      if (soMeus && l.bko !== meuNome) return false
      if (!b) return true
      return l.cliente.toLowerCase().includes(b)
        || (bDig && (l.cnpj.replace(/\D/g, '').includes(bDig) || l.telefone.replace(/\D/g, '').includes(bDig)))
        || l.custcode.includes(b)
    })
  }, [linhas, filtro, busca, soMeus, meuNome])

  const pagos = (contagem.pix || 0) + (contagem.boleto || 0)

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Todos os casos da planilha. Escolha a situação do cliente: a data e a hora entram sozinhas.
      </p>

      {/* Resumo */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Casos na aba', contagem.todos, 'text-ink'],
          ['Pagos', pagos, 'text-emerald-600'],
          ['Promessas', contagem.promessa || 0, 'text-sky-600'],
          ['Sem contato', contagem[''] || 0, 'text-muted'],
        ].map(([rotulo, n, cor]) => (
          <div key={rotulo} className="rounded-xl border border-line bg-surface px-4 py-3">
            <p className="text-xs text-muted">{rotulo}</p>
            <p className={`text-2xl font-bold ${cor}`}>{n}</p>
          </div>
        ))}
      </div>

      <Secao titulo="Planilha de casos" icone={Table2}>
        {/* Aba + busca */}
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted md:w-64">
            Aba da planilha
            <select value={aba} onChange={(e) => setAba(e.target.value)} className="field-input">
              {ABAS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="flex flex-1 flex-col gap-1 text-xs font-semibold text-muted">
            Buscar
            <span className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Nome, CNPJ, telefone ou custcode"
                className="field-input w-full pl-9"
              />
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm text-ink">
            <input type="checkbox" checked={soMeus} onChange={(e) => setSoMeus(e.target.checked)} />
            Só os meus
          </label>
        </div>

        {/* Filtro por situação */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Filter size={15} className="text-muted" />
          {[{ valor: 'todos', rotulo: 'Todos', cor: 'bg-brand-500/10 text-brand-500 border-brand-500/40' }, ...SITUACOES].map((s) => {
            const ativo = filtro === s.valor
            return (
              <button
                key={s.valor || 'vazio'}
                type="button"
                onClick={() => setFiltro(s.valor)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  ativo ? `${s.cor} ring-2 ring-offset-1 ring-brand-500/40` : 'border-line text-muted hover:text-ink'
                }`}
              >
                {s.rotulo} <span className="opacity-70">{contagem[s.valor] || 0}</span>
              </button>
            )
          })}
        </div>

        {/* Tabela */}
        <div className="mt-4 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[1120px] text-sm">
            <thead className="sticky top-0 bg-paper text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">Cliente</th>
                <th className="px-3 py-2">Custcode</th>
                <th className="px-3 py-2">Telefone</th>
                <th className="px-3 py-2">Fatura</th>
                <th className="w-52 px-3 py-2">Situação</th>
                <th className="px-3 py-2">Data e hora</th>
                <th className="w-64 px-3 py-2">Obs</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => (
                <tr key={l.id} className="border-t border-line align-middle hover:bg-paper/60">
                  <td className="px-3 py-2">
                    <p className="font-semibold text-ink">{l.cliente}</p>
                    <p className="text-xs text-muted">{l.cnpj}</p>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{l.custcode}</td>
                  <td className="px-3 py-2">
                    <a href={linkWhats(l.telefone)} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink hover:text-emerald-600" title="Abrir no WhatsApp">
                      <MessageCircle size={14} className="text-emerald-600" /> {l.telefone}
                    </a>
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-semibold text-ink">R$ {l.valor}</p>
                    <p className="whitespace-nowrap text-xs text-muted">vence {l.vencimento}</p>
                  </td>
                  <td className="px-3 py-2">
                    <SeletorSituacao
                      valor={l.situacao}
                      onChange={(v) => mudar(l.id, { situacao: v, dataHora: v ? agora() : '', bko: v ? meuNome : '' })}
                    />
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {l.dataHora ? (
                      <span className="inline-flex flex-col">
                        <span className="inline-flex items-center gap-1 font-semibold text-ink"><Clock size={12} /> {l.dataHora}</span>
                        <span className="text-muted">{l.bko}</span>
                      </span>
                    ) : <span className="text-muted">—</span>}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      value={l.obs}
                      onChange={(e) => mudar(l.id, { obs: e.target.value })}
                      placeholder="Escrever obs…"
                      title={l.obs}
                      className="w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-sm hover:border-line focus:border-brand-500 focus:outline-none"
                    />
                  </td>
                </tr>
              ))}
              {!visiveis.length && (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-muted">Nenhum caso com esse filtro.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">Mostrando {visiveis.length} de {linhas.length} casos · aba {aba} · dados de exemplo</p>
      </Secao>
    </div>
  )
}
