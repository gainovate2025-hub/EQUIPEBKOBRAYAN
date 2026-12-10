import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, MessageCircle, Clock, Table2, Filter, Settings2, RefreshCw, Loader2, History, Paperclip, CheckCircle2, Hand } from 'lucide-react'
import Secao from '../../components/ui/Secao'
import Toast from '../../components/ui/Toast'
import Modal from '../../components/ui/Modal'
import { useAuth } from '../../lib/AuthContext'
import { useToast } from '../../lib/useToast'
import { fetchCasosConfig, salvarCasosConfig, lerCasosPlanilha, gravarCasoPlanilha, fetchHistoricoCaso, subirArquivoComprovante, registrarComprovanteFatura, fetchCasosPegos } from '../../lib/api'
import { montarCasos, normCust, normTexto } from '../../lib/casos'

// Tela "Casos" (09/12/2026, migration_088). Arquivo CONTROLE DE FATURAS,
// sempre o mesmo; só a aba muda e quem define é o supervisor (hoje SETM2M3).
// A linha é achada sempre pelo CUSTCODE (coluna AB).
//  - Planilha de fatura = as linhas que o filtro da planilha mostra (hoje
//    "COBRANCA"; o supervisor escolhe o nome). O site lê as regras do filtro
//    toda vez, então se o filtro mudar lá, muda aqui. Grava só RESUMO DO
//    ATENDIMENTO (a situação) e OBS.
//  - Planilha de contestação = as outras linhas da aba (menos as COBRAR que o
//    filtro escondeu); resultado no RESUMO (vazio = Pendente). Grava DATA DO CONTATO e
//    BKO TRATANDO (sozinhos, quem grava é a função), ACAO, PROTOCOLO e OBS.
// Quem escreve na planilha é a Edge Function sheets-faturas (casos_gravar).

// Cores iguais às da planilha: verde = pagou (PIX ou boleto), amarelo = não
// atendeu, laranja = promessa e aguardando comprovante, vermelho = recusa.
const SITUACOES_FATURA = [
  { valor: '', rotulo: 'Sem contato', cor: 'bg-slate-500/15 text-muted border-slate-500/30' },
  { valor: 'pix', planilha: 'FATURA PAGA VIA PIX', rotulo: 'Pagou no PIX', cor: 'bg-green-600 text-white border-green-700' },
  { valor: 'boleto', planilha: 'FATURA PAGA VIA BOLETO', rotulo: 'Pagou no boleto', cor: 'bg-green-600 text-white border-green-700' },
  { valor: 'comprovante', planilha: 'AGUARDANDO COMPROVANTE', rotulo: 'Aguardando comprovante', cor: 'bg-orange-500 text-black border-orange-600' },
  { valor: 'promessa', planilha: 'PROMESSA DE PAGAMENTO', rotulo: 'Promessa de pagamento', cor: 'bg-orange-500 text-black border-orange-600' },
  { valor: 'nao_atendeu', planilha: 'CLIENTE NAO ATENDEU', rotulo: 'Cliente não atendeu', cor: 'bg-yellow-300 text-black border-yellow-400' },
  { valor: 'recusa', planilha: 'CLIENTE RECUSA A PAGAR', rotulo: 'Cliente se recusa a pagar', cor: 'bg-red-600 text-white border-red-700' },
]

const SITUACOES_CONTESTACAO = [
  { valor: '', planilha: '', rotulo: 'Pendente', cor: 'bg-slate-500/15 text-muted border-slate-500/30' },
  { valor: 'contestado', planilha: 'FATURA CONTESTADA', rotulo: 'Contestado', cor: 'bg-green-600 text-white border-green-700' },
  { valor: 'incontestavel', planilha: 'FATURA NÃO CONTESTADA', rotulo: 'Incontestável', cor: 'bg-red-600 text-white border-red-700' },
  { valor: 'sem_fatura', planilha: 'SEM FATURA', rotulo: 'Sem fatura', cor: 'bg-yellow-300 text-black border-yellow-400' },
]

// Texto da planilha que não bate com nenhuma opção (ex.: "COBRAR"): aparece
// como está, até o BKO escolher uma opção.
const OUTRO = { valor: 'outro', rotulo: 'Outro', cor: 'bg-orange-500 text-black border-orange-600' }

const PLANILHAS = {
  fatura: {
    rotulo: 'Planilha de fatura',
    situacoes: SITUACOES_FATURA,
    resumo: [['Pagos', ['pix', 'boleto'], 'text-green-500'], ['Promessas', ['promessa'], 'text-orange-500'], ['Sem contato', [''], 'text-muted']],
  },
  contestacao: {
    rotulo: 'Planilha de contestação',
    protocolo: true,
    situacoes: SITUACOES_CONTESTACAO,
    resumo: [['Pendentes', [''], 'text-muted'], ['Contestados', ['contestado'], 'text-green-500'], ['Incontestáveis', ['incontestavel'], 'text-red-500']],
  },
}

const POR_PAGINA = 100

const NOME_CAMPO = { resumo: 'Situação', acao: 'Situação', obs: 'Observação', protocolo: 'Protocolo', data: 'Data do contato', bko: 'BKO' }

// Histórico de 30 dias de um caso (quem mudou o quê e quando).
function HistoricoCaso({ caso, onClose }) {
  const [itens, setItens] = useState(null)
  const [erro, setErro] = useState('')
  useEffect(() => {
    fetchHistoricoCaso(caso.custcode.replace(/\s/g, '').replace(/^\.+/, ''))
      .then(setItens)
      .catch((e) => setErro(/casos_historico|schema cache|does not exist/i.test(e.message)
        ? 'O histórico ainda não foi ativado no banco: rode a migration_088.' : e.message))
  }, [caso])
  const visiveis = (itens || []).filter((i) => !['data', 'pintura'].includes(i.campo))
  return (
    <Modal title={`Histórico · ${caso.cliente || caso.custcode}`} onClose={onClose} width={560}>
      <p className="mb-3 text-xs text-muted">CustCode {caso.custcode} · últimos 30 dias</p>
      {erro && <p className="tim-alert">{erro}</p>}
      {!itens && !erro && <p className="text-sm text-muted">Carregando…</p>}
      {itens && !visiveis.length && <p className="text-sm text-muted">Nenhuma mudança pelo site nos últimos 30 dias.</p>}
      <ul className="flex flex-col divide-y divide-line">
        {visiveis.map((i, k) => (
          <li key={k} className="py-2 text-sm">
            <p className="text-xs text-muted">
              {new Date(i.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}
              {' · '}<b className="text-ink">{i.bko_nome}</b>{' · '}{i.tipo === 'fatura' ? 'fatura' : 'contestação'}
            </p>
            <p className="text-ink">
              <b>{NOME_CAMPO[i.campo] || i.campo}:</b>{' '}
              <span className="text-muted line-through">{i.antes || 'vazio'}</span> → {i.depois || 'vazio'}
            </p>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

function linkWhats(tel) {
  const n = String(tel || '').replace(/\D/g, '')
  if (!n) return null
  return `https://wa.me/${n.length <= 11 ? `55${n}` : n}`
}

function SeletorSituacao({ linha, onChange, situacoes, desativado }) {
  const s = linha.situacao === 'outro'
    ? OUTRO
    : situacoes.find((o) => o.valor === linha.situacao) || situacoes[0]
  return (
    <select
      value={linha.situacao}
      disabled={desativado}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full min-w-[215px] cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold outline-none disabled:opacity-60 ${s.cor}`}
    >
      {linha.situacao === 'outro' && <option value="outro">{linha.situacaoTexto}</option>}
      {situacoes.map((o) => (
        <option key={o.valor} value={o.valor}>{o.rotulo}</option>
      ))}
    </select>
  )
}

// Prazo do "Pegar caso" na fatura: 3 dias úteis (seg a sex, horário de SP).
function mais3DiasUteis(d) {
  const r = new Date(d.getTime())
  let falta = 3
  while (falta > 0) {
    r.setTime(r.getTime() + 24 * 3600 * 1000)
    const dia = new Date(r.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })).getDay()
    if (dia !== 0 && dia !== 6) falta--
  }
  return r
}
const dataCurta = (d) => d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

// Comprovante direto do caso (10/12): sobe o arquivo e manda pra tela
// "Comprovantes" (Faturas enviadas) com o CUSTCODE do caso, igual a enviar
// por lá (conta na comissão do mesmo jeito).
function BotaoComprovante({ caso, userId, onAviso }) {
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  async function escolher(e) {
    const arquivo = e.target.files?.[0]
    e.target.value = ''
    if (!arquivo) return
    const custcode = String(caso.custcode || '').replace(/\s/g, '').replace(/^\.+/, '')
    if (!/^\d+\.\d+$/.test(custcode)) return onAviso(`CustCode inválido (${caso.custcode}): mande pela tela Comprovantes.`, 'error')
    setEnviando(true)
    try {
      const { caminho, url } = await subirArquivoComprovante(userId, arquivo)
      await registrarComprovanteFatura(caminho, url, caso.cliente || '', custcode)
      setEnviado(true)
      onAviso('Comprovante enviado pra aba Comprovantes.')
    } catch (err) {
      onAviso(err.message || 'Não consegui enviar o comprovante.', 'error')
    } finally {
      setEnviando(false)
    }
  }
  return (
    <label className={`mt-1 inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-xs ${enviado ? 'text-emerald-600' : 'text-brand-500 hover:underline'}`}
      title="Anexar o comprovante deste caso">
      {enviando ? <Loader2 size={12} className="animate-spin" /> : enviado ? <CheckCircle2 size={12} /> : <Paperclip size={12} />}
      {enviando ? 'Enviando…' : enviado ? 'Comprovante enviado' : 'Anexar comprovante'}
      <input type="file" accept="image/*,application/pdf" className="hidden" disabled={enviando} onChange={escolher} />
    </label>
  )
}

// Campo que só grava quando o BKO sai dele (não a cada letra).
function CampoTexto({ valor, onSalvar, multilinha, ...resto }) {
  const [texto, setTexto] = useState(valor)
  useEffect(() => { setTexto(valor) }, [valor])
  const Tag = multilinha ? 'textarea' : 'input'
  return (
    <Tag
      {...resto}
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => { if (texto !== valor) onSalvar(texto) }}
    />
  )
}

// Supervisor escolhe a aba e o nome do filtro da planilha de fatura; o BKO só vê.
function ConfigSupervisor({ config, onSalvar }) {
  const [aba, setAba] = useState(config.aba)
  const [filtro, setFiltro] = useState(config.filtroFatura)
  useEffect(() => { setAba(config.aba); setFiltro(config.filtroFatura) }, [config])
  const mudou = aba !== config.aba || filtro !== config.filtroFatura
  return (
    <Secao titulo="Configuração da planilha (só o supervisor vê)" icone={Settings2}>
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted md:w-56">
          Aba
          <input className="field-input font-mono" value={aba} onChange={(e) => setAba(e.target.value)} placeholder="Ex.: SETM2M3" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted md:w-72">
          Filtro da planilha de fatura
          <input className="field-input font-mono" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Ex.: COBRANCA" />
        </label>
        <button type="button" className="btn-primary" disabled={!mudou || !aba.trim() || !filtro.trim()}
          onClick={() => onSalvar({ aba: aba.trim(), filtroFatura: filtro.trim() })}>
          Salvar
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">
        O nome da aba e do filtro têm que ser iguais aos da planilha (o filtro fica em Dados → Mudar visualização).
        O site segue as regras que estiverem nesse filtro.
      </p>
    </Secao>
  )
}

export default function BkoCasos({ supervisor = false }) {
  const { profile, user } = useAuth()
  const { toast, showToast } = useToast()
  const meuNome = profile?.name || ''
  const [planilha, setPlanilha] = useState('fatura')
  const [config, setConfig] = useState(null)
  const [dados, setDados] = useState({ fatura: [], contestacao: [] })
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState({})
  const [filtro, setFiltro] = useState('todos')
  const [busca, setBusca] = useState('')
  const [soMeus, setSoMeus] = useState(false)
  const [mostrar, setMostrar] = useState(POR_PAGINA)
  const [historicoDe, setHistoricoDe] = useState(null)

  // Quem pegou cada caso e quando (prazo de 3 dias úteis na fatura).
  const [pegos, setPegos] = useState({})
  // Dono do caso na fatura: prazo vencido (ou pegou antes da regra) = livre pra pegar.
  function prazoDoCaso(l) {
    if (planilha !== 'fatura' || !l.bko) return null
    const p = pegos[normCust(l.custcode)]
    // Sem registro (já tinha BKO antes da regra): conta a partir de 10/12/2026.
    const desde = p && normTexto(p.bko_nome) === normTexto(l.bko) ? new Date(p.pegou_em) : new Date('2026-12-10T23:59:00-03:00')
    const ate = mais3DiasUteis(desde)
    return { vencido: Date.now() >= ate.getTime(), ate }
  }

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const c = await fetchCasosConfig()
      setConfig(c)
      if (!c.aba) throw new Error('O supervisor ainda não escolheu a aba.')
      const [{ valores, filtro: regras }, pegos] = await Promise.all([lerCasosPlanilha(c.aba), fetchCasosPegos()])
      setDados(montarCasos(valores, regras))
      setPegos(Object.fromEntries(pegos.map((p) => [normCust(p.custcode), p])))
    } catch (e) {
      setErro(e.message || 'Falha ao carregar a planilha.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => { carregar() }, [carregar])

  const cfg = PLANILHAS[planilha]
  const SITUACOES = cfg.situacoes
  const linhas = dados[planilha]

  function trocarPlanilha(p) {
    setPlanilha(p)
    setFiltro('todos')
    setMostrar(POR_PAGINA)
  }

  async function salvarConfig(nova) {
    try {
      await salvarCasosConfig(user?.id, nova)
      showToast('Configuração salva.')
      carregar()
    } catch (e) {
      showToast(e.message || 'Não consegui salvar.', 'error')
    }
  }

  // Grava na planilha. A tela já mostra a mudança na hora; se der erro, volta.
  async function gravar(l, valores, naTela) {
    const tipo = planilha
    const chave = `${tipo}:${l.linha}`
    const antes = l
    const trocar = (campos) => setDados((d) => ({
      ...d,
      [tipo]: d[tipo].map((x) => (x.linha === l.linha && x.custcode === l.custcode ? { ...x, ...campos } : x)),
    }))
    trocar(naTela)
    setSalvando((s) => ({ ...s, [chave]: true }))
    try {
      const r = await gravarCasoPlanilha({ tipo, linha: l.linha, custcode: l.custcode, valores })
      trocar({ linha: r.linha, ...(r.data ? { dataHora: r.data, bko: r.bko } : {}), ...(valores.bko !== undefined || valores.pegar ? { bko: r.bko ?? valores.bko } : {}) })
      if (valores.pegar) setPegos((p) => ({ ...p, [normCust(l.custcode)]: { custcode: l.custcode, bko_nome: r.bko, pegou_em: new Date().toISOString() } }))
      // A função diz se pintou a célula; se não pintou, avisa o porquê.
      // A função diz se pintou a célula; só avisa quando não pintou.
      if (valores.situacao !== undefined && !String(r.pintura || '').startsWith('ok')) {
        showToast(r.pintura
          ? `Gravou, mas não pintou a célula: ${r.pintura}`
          : 'Gravou, mas não pintou: a função sheets-faturas publicada no Supabase é a antiga.', 'error')
      }
    } catch (e) {
      trocar(antes)
      showToast(e.message || 'Não consegui gravar na planilha.', 'error')
    } finally {
      setSalvando((s) => { const n = { ...s }; delete n[chave]; return n })
    }
  }

  function mudarSituacao(l, valor) {
    const op = SITUACOES.find((o) => o.valor === valor)
    const texto = op?.planilha || ''
    gravar(l, { situacao: texto }, { situacao: valor, situacaoTexto: texto })
  }

  const nomesBko = useMemo(() => {
    const vistos = new Map()
    ;[...(dados.fatura || []), ...(dados.contestacao || [])].forEach((x) => {
      const n = String(x.bko || '').trim()
      if (n && !vistos.has(normTexto(n))) vistos.set(normTexto(n), n)
    })
    return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [dados])

  const contagem = useMemo(() => {
    const c = { todos: linhas.length }
    linhas.forEach((l) => { c[l.situacao] = (c[l.situacao] || 0) + 1 })
    return c
  }, [linhas])

  const visiveis = useMemo(() => {
    const b = busca.trim().toLowerCase()
    const bDig = b.replace(/\D/g, '')
    const eu = normTexto(meuNome)
    return linhas.filter((l) => {
      if (filtro !== 'todos' && l.situacao !== filtro) return false
      if (soMeus && normTexto(l.bko) !== eu) return false
      if (!b) return true
      return l.cliente.toLowerCase().includes(b)
        || (normCust(b) && normCust(l.custcode).includes(normCust(b)))
        || (bDig.length >= 4 && (l.cnpj.replace(/\D/g, '').includes(bDig) || l.telefone.replace(/\D/g, '').includes(bDig)))
    })
  }, [linhas, filtro, busca, soMeus, meuNome])

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Casos da planilha CONTROLE DE FATURAS. O que você marcar aqui vai direto pra planilha.
      </p>

      {supervisor && config && <ConfigSupervisor config={config} onSalvar={salvarConfig} />}

      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(PLANILHAS).map(([id, p]) => (
          <button key={id} type="button" aria-pressed={planilha === id}
            className={planilha === id ? 'btn-primary' : 'btn-ghost'} onClick={() => trocarPlanilha(id)}>
            {p.rotulo}
          </button>
        ))}
        <button type="button" className="btn-ghost ml-auto inline-flex items-center gap-2" onClick={carregar} disabled={carregando}>
          <RefreshCw size={15} className={carregando ? 'animate-spin' : ''} /> Atualizar
        </button>
      </div>

      {erro && <p className="tim-alert" role="alert">{erro}</p>}

      {/* Resumo */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Casos', contagem.todos, 'text-ink'],
          ...cfg.resumo.map(([r, vals, cor]) => [r, vals.reduce((t, v) => t + (contagem[v] || 0), 0), cor]),
        ].map(([rotulo, n, cor]) => (
          <div key={rotulo} className="rounded-xl border border-line bg-surface px-4 py-3">
            <p className="text-xs text-muted">{rotulo}</p>
            <p className={`text-2xl font-bold ${cor}`}>{carregando ? '…' : n}</p>
          </div>
        ))}
      </div>

      <Secao titulo={cfg.rotulo} icone={Table2}>
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex flex-col gap-1 text-xs font-semibold text-muted md:w-auto">
            Aba da planilha
            <span className="field-input flex items-center gap-2 whitespace-nowrap font-mono font-semibold text-ink">
              {config?.aba || '—'}
              {planilha === 'fatura' && config?.filtroFatura && (
                <span className="font-sans text-xs font-normal text-muted">· filtro {config.filtroFatura}</span>
              )}
            </span>
          </div>
          <label className="flex flex-1 flex-col gap-1 text-xs font-semibold text-muted">
            Buscar pelo CustCode ou CNPJ
            <span className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={busca}
                onChange={(e) => { setBusca(e.target.value); setMostrar(POR_PAGINA) }}
                placeholder="CustCode (ex.: 7.2190725) ou CNPJ — também nome ou telefone"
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
          {[{ valor: 'todos', rotulo: 'Todos', cor: 'bg-brand-500/10 text-brand-500 border-brand-500/40' }, ...SITUACOES,
            ...(contagem.outro ? [{ ...OUTRO, rotulo: 'Outros' }] : [])].map((s) => {
            const ativo = filtro === s.valor
            return (
              <button
                key={s.valor || 'vazio'}
                type="button"
                onClick={() => { setFiltro(s.valor); setMostrar(POR_PAGINA) }}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  ativo ? `${s.cor} ring-2 ring-offset-1 ring-brand-500/40` : 'border-line text-muted hover:text-ink'
                }`}
              >
                {s.rotulo} <span className="opacity-70">{contagem[s.valor] || 0}</span>
              </button>
            )
          })}
        </div>

        {/* Nomes de BKO que já aparecem na planilha (sugestões ao mudar o BKO) */}
        <datalist id="nomes-bko">
          {nomesBko.map((n) => <option key={n} value={n} />)}
        </datalist>

        {/* Tabela */}
        <div className="mt-4 overflow-x-auto rounded-lg border border-line">
          <table className={`w-full ${cfg.protocolo ? 'min-w-[1440px]' : 'min-w-[1280px]'} text-sm`}>
            <thead className="sticky top-0 bg-paper text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">Cliente</th>
                <th className="px-3 py-2">Custcode</th>
                <th className="px-3 py-2">Telefone</th>
                <th className="px-3 py-2">Fatura</th>
                <th className="w-52 px-3 py-2">Situação</th>
                <th className="px-3 py-2">Data do contato</th>
                <th className="px-3 py-2">BKO</th>
                {cfg.protocolo && <th className="px-3 py-2">Protocolo</th>}
                <th className="w-72 px-3 py-2">Observação</th>
              </tr>
            </thead>
            <tbody>
              {carregando && !linhas.length && (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-muted">
                  <Loader2 size={16} className="mr-2 inline animate-spin" /> Lendo a planilha…
                </td></tr>
              )}
              {visiveis.slice(0, mostrar).map((l) => {
                const gravando = !!salvando[`${planilha}:${l.linha}`]
                const zap = linkWhats(l.telefone)
                return (
                  <tr key={`${l.linha}-${l.custcode}`} className="border-t border-line align-middle hover:bg-paper/60">
                    <td className="px-3 py-2">
                      <p className="font-semibold text-ink">{l.cliente || '—'}</p>
                      <p className="text-xs text-muted">{l.cnpj} · linha {l.linha}</p>
                      <button type="button" onClick={() => setHistoricoDe(l)}
                        className="mt-0.5 inline-flex items-center gap-1 text-xs text-brand-500 hover:underline">
                        <History size={12} /> Histórico
                      </button>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{l.custcode}</td>
                    <td className="px-3 py-2">
                      {zap ? (
                        <a href={zap} target="_blank" rel="noreferrer"
                          className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink hover:text-emerald-600" title="Abrir no WhatsApp">
                          <MessageCircle size={14} className="text-emerald-600" /> {l.telefone}
                        </a>
                      ) : <span className="text-muted">—</span>}
                    </td>
                    <td className="px-3 py-2">
                      {l.valor ? <p className="whitespace-nowrap font-semibold text-ink">R$ {l.valor}</p> : <p className="text-muted">—</p>}
                      {l.vencimento && <p className="whitespace-nowrap text-xs text-muted">vence {l.vencimento}</p>}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <SeletorSituacao linha={l} situacoes={SITUACOES} desativado={gravando} onChange={(v) => mudarSituacao(l, v)} />
                        {gravando && <Loader2 size={14} className="shrink-0 animate-spin text-muted" aria-label="Gravando" />}
                      </div>
                      {planilha === 'fatura' && <BotaoComprovante caso={l} userId={user?.id} onAviso={showToast} />}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {l.dataHora ? (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-ink"><Clock size={12} /> {l.dataHora}</span>
                      ) : <span className="text-muted">—</span>}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {!l.bko ? (
                        <button type="button" disabled={gravando}
                          onClick={() => gravar(l, { pegar: true }, { bko: normTexto(meuNome) })}
                          className="mb-1 inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-brand-500 px-2 py-1 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                          title="Marca que você está fazendo esse caso (os outros BKOs veem)">
                          <Hand size={12} /> Pegar caso
                        </button>
                      ) : (
                        <div className="mb-1">
                          <p className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold ${normTexto(l.bko) === normTexto(meuNome) ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-black'}`}>
                            {normTexto(l.bko) === normTexto(meuNome) ? 'Você está fazendo' : `Fazendo: ${l.bko}`}
                          </p>
                          {(() => {
                            const pz = prazoDoCaso(l)
                            if (!pz) return null
                            if (!pz.vencido) return <p className="mt-0.5 whitespace-nowrap text-[11px] text-muted">até {dataCurta(pz.ate)}</p>
                            if (normTexto(l.bko) === normTexto(meuNome)) return null
                            return (
                              <button type="button" disabled={gravando}
                                onClick={() => gravar(l, { pegar: true }, { bko: normTexto(meuNome) })}
                                className="mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-brand-500 px-2 py-1 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                                title="Passaram 3 dias úteis: outro BKO pode pegar">
                                <Hand size={12} /> Pegar (prazo acabou)
                              </button>
                            )
                          })()}
                        </div>
                      )}
                      <CampoTexto
                        valor={l.bko || ''}
                        list="nomes-bko"
                        onSalvar={(v) => gravar(l, { bko: v.trim() }, { bko: v.trim() })}
                        placeholder="Nome do BKO"
                        title="Mudar o BKO (grava na planilha)"
                        className="w-36 rounded-md border border-line bg-paper px-2 py-1 text-xs font-semibold text-ink focus:border-brand-500 focus:outline-none"
                      />
                    </td>
                    {cfg.protocolo && (
                      <td className="px-3 py-2">
                        <CampoTexto
                          valor={l.protocolo}
                          onSalvar={(v) => gravar(l, { protocolo: v }, { protocolo: v })}
                          placeholder="Nº do protocolo"
                          className="w-40 rounded-md border border-line bg-paper px-2 py-1 font-mono text-xs text-ink focus:border-brand-500 focus:outline-none"
                        />
                      </td>
                    )}
                    <td className="px-3 py-2">
                      <CampoTexto
                        multilinha
                        rows={2}
                        valor={l.obs}
                        onSalvar={(v) => gravar(l, { obs: v }, { obs: v })}
                        placeholder="Escreva a observação…"
                        className="w-full resize-y rounded-md border border-line bg-paper px-2 py-1 text-sm text-ink focus:border-brand-500 focus:outline-none"
                      />
                    </td>
                  </tr>
                )
              })}
              {!carregando && !visiveis.length && (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-muted">Nenhum caso com esse filtro.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
          <span>Mostrando {Math.min(mostrar, visiveis.length)} de {visiveis.length} casos{visiveis.length !== linhas.length ? ` (${linhas.length} no total)` : ''}</span>
          {visiveis.length > mostrar && (
            <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => setMostrar((m) => m + POR_PAGINA)}>Mostrar mais</button>
          )}
          <span className="ml-auto">A observação e o protocolo gravam quando você sai do campo.</span>
        </div>
      </Secao>
      {historicoDe && <HistoricoCaso caso={historicoDe} onClose={() => setHistoricoDe(null)} />}
      <Toast toast={toast} />
    </div>
  )
}
