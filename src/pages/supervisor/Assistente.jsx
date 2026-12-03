import { Navigate } from 'react-router-dom'
import { useRef } from 'react'
import Chat from '../../components/assistente/Chat'
import { acharPessoas, entenderRelatorio, normalizar } from '../../lib/montarRelatorio'
import FolhaRelatorio from '../../components/relatorio/FolhaRelatorio'
import { useAuth } from '../../lib/AuthContext'
import { fetchCustcodesFatura, fetchTeam } from '../../lib/api'
import { acessoVago } from '../../lib/acessoVago'
import { fmtMoney } from '../../lib/helpers'
import { buscarAjuda } from '../../lib/assistenteBase'
import { CAMPOS_RELATORIO, carregarRelatorio, hojeISO, numerosDoPainel, salvarRelatorio } from '../../lib/relatorioEquipe'

// Assistente só do Brayan (03/12/2026). Só o relatório é salvo,
// e só depois do botão.
const TIPOS = [
  ['contestacoes', 'contestações', /contesta|custcode/],
  ['reagendamentos', 'reagendamentos', /reagend/],
  ['comprovantes', 'comprovantes de fatura', /fatura|comprovante/],
]
const SUGESTOES = ['Monta o relatório de hoje', 'Resumo de hoje', 'Faturas de hoje', 'Quem não lançou nada hoje?', 'Cobrar quem não lançou', 'Lista de comissão', 'Contestações pendentes', 'Resumo de ontem', 'Quantas contestações cabem em 4 horas?', 'Como cobrar o cliente?']

function diaDaPergunta(q) {
  const d = new Date(`${hojeISO()}T12:00:00`)
  if (/\bontem\b/.test(q)) d.setDate(d.getDate() - 1)
  const m = q.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/)
  if (m) {
    const ano = m[3] ? Number(m[3]) : d.getFullYear()
    const x = new Date(ano, Number(m[2]) - 1, Number(m[1]), 12)
    if (x.getMonth() !== Number(m[2]) - 1 || x.getDate() !== Number(m[1])) throw new Error('Essa data não existe.')
    if (!m[3] && x > new Date(`${hojeISO()}T23:59:59`)) x.setFullYear(ano - 1)
    d.setTime(x.getTime())
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function Assistente() {
  const { profile } = useAuth()

  // Relatório que está sendo montado: { dia, rel }.
  const rascunho = useRef(null)

  async function montar(team, dia, achado, prints, usarRascunho) {
    const atual = usarRascunho && rascunho.current?.dia === dia ? rascunho.current.rel : await carregarRelatorio(profile.team_id, dia, team)
    const linhas = atual.linhas.map((l) => ({ ...l }))
    for (const v of achado.valores) {
      const l = linhas.find((x) => x.nome === v.nome)
      if (l) l[v.campo] = v.valor
    }
    const rel = {
      ...atual,
      linhas,
      importante: achado.importante || atual.importante,
      observacoes: achado.observacoes || atual.observacoes,
      prints: [...atual.prints, ...prints],
    }
    rascunho.current = { dia, rel }
    const br = dia.split('-').reverse().join('/')
    const t = [`Relatório BKO ${br}`]
    if (rel.importante) t.push(`IMPORTANTE: ${rel.importante}`)
    for (const [c, n] of CAMPOS_RELATORIO) {
      const ls = linhas.filter((l) => l[c])
      if (ls.length) t.push(`${n}: ${ls.reduce((s, l) => s + l[c], 0)}\n${ls.map((l) => `${l.nome}: ${l[c]}`).join('\n')}`)
    }
    if (rel.observacoes) t.push(`Observações: ${rel.observacoes}`)
    const texto = t.join('\n\n')
    const avisos = []
    if (achado.duvidas.length) avisos.push(`Não entendi, então não coloquei:\n${achado.duvidas.join('\n')}`)
    avisos.push('Ainda não salvei. O que você não mudou veio do painel ou do relatório já salvo.')
    return {
      texto: `Relatório gerado. Confira e toque em Salvar.\n\n${avisos.join('\n\n')}`,
      cartao: <FolhaRelatorio data={dia} rel={rel} />,
      copiar: texto,
      acao: {
        label: 'Salvar relatório',
        fazer: async () => {
          await salvarRelatorio(profile.team_id, dia, rel)
          if (rascunho.current?.rel === rel) rascunho.current = null
          return { texto: `Relatório de ${br} salvo.`, link: { to: '/supervisor/relatorio', state: { dia }, label: 'Abrir relatório' } }
        },
      },
    }
  }

  async function responder(pergunta, prints = []) {
    const q = normalizar(pergunta)
    const horas = q.match(/(\d+(?:[.,]\d+)?) ?(?:h\b|hora)/)
    if (horas && /cabe|quant|da pra/.test(q)) {
      const n = Number(horas[1].replace(',', '.'))
      return { texto: `Em ${horas[1]} h cabem ${Math.floor((n * 60) / 10)} contestações, a 10 minutos cada. Um dia tem 6 h de trabalho: 36 por pessoa.` }
    }
    // Acessos sem pessoa (tipo BKO44) ficam de fora.
    const team = (await fetchTeam(profile.team_id)).filter((p) => !acessoVago(p))
    const pessoas = acharPessoas(q, team)
    const achado = entenderRelatorio(pergunta, team)
    const temDado = achado.valores.length || achado.importante || achado.observacoes || achado.duvidas.length
    const pediu = /\b(monta|monte|montar|cria|crie)\b.*relat/.test(q)
    if (prints.length || temDado || pediu) {
      const disseDia = /\b(hoje|ontem)\b|\d\/\d/.test(q)
      const dia = !disseDia && rascunho.current ? rascunho.current.dia : diaDaPergunta(q)
      if (dia > hojeISO()) return { texto: 'Esse dia ainda não chegou.' }
      return montar(team, dia, achado, prints, true)
    }
    const alvo = pessoas.length ? pessoas : team

    if (/pendent|refazer|esperando/.test(q)) {
      const todos = await fetchCustcodesFatura({ teamId: profile.team_id })
      const dela = todos.filter((c) => alvo.some((p) => p.id === c.bko_id))
      const ref = dela.filter((c) => c.status === 'refazer')
      const pend = dela.filter((c) => c.status !== 'refazer' && c.status !== 'saiu')
      const por = (ls) => alvo.map((p) => [p.name, ls.filter((c) => c.bko_id === p.id).length]).filter(([, n]) => n).map(([n, k]) => `${n}: ${k}`).join('\n')
      return {
        texto: `Contestações pendentes: ${pend.length}\n${por(pend)}\n\nPara refazer: ${ref.length}\n${por(ref)}`.trim(),
        link: { to: '/supervisor/custcodes', label: 'Abrir Contestações' },
      }
    }

    if (/comiss/.test(q)) {
      const ls = [...alvo].sort((a, b) => Number(b.performance?.commission || 0) - Number(a.performance?.commission || 0))
      const t = ls.map((p) => (/lista/.test(q) ? `${p.name}\nR$: ${Number(p.performance?.commission || 0).toFixed(2).replace('.', ',')}` : `${p.name}: ${fmtMoney(p.performance?.commission || 0)}`)).join('\n')
      return { texto: `Comissão no painel agora:\n\n${t}`, copiar: t, link: { to: '/supervisor/comissao', label: 'Abrir Comissão' } }
    }

    const dia = diaDaPergunta(q)
    const br = dia.split('-').reverse().join('/')
    const tipos = TIPOS.filter(([, , re]) => re.test(q))
    const quer = tipos.length ? tipos : TIPOS
    const conhecido = pessoas.length || tipos.length || /resumo|produ|relat|hoje|ontem|lancou|lancaram|parado|total|\d\/\d/.test(q)
    if (!pessoas.length && !/hoje|ontem|\d\/\d|lanc/.test(q)) {
      const ajuda = buscarAjuda(q)
      if (ajuda) return ajuda
    }
    if (!conhecido) {
      return { texto: 'Ainda não sei responder isso. Pergunte sobre faturas, contestações, reagendamentos, comissão, relatório, pendentes, cobrança ou prazos. Pode colocar um nome e um dia, por exemplo: "Faturas do Pedro ontem".' }
    }

    const linhas = await numerosDoPainel(dia, alvo)
    const tem = (l) => quer.some(([c]) => l[c])

    if (/cobrar quem|nao (lancou|lancaram|fez|fizeram|mandou|enviou)|parado|nada/.test(q)) {
      const sem = linhas.filter((l) => !tem(l))
      if (!sem.length) return { texto: `Em ${br}, ninguém ficou sem lançar.` }
      if (/cobrar|mensagem|aviso/.test(q)) {
        const t = `Pessoal, ainda não vi nada lançado no painel em ${br}:\n\n${sem.map((l) => l.nome).join('\n')}\n\nLancem agora, por favor. Se tiver algum problema, me avisem.`
        return { texto: t, copiar: t }
      }
      return { texto: `Sem nada lançado no painel em ${br}:\n\n${sem.map((l) => l.nome).join('\n')}` }
    }
    if (pessoas.length) {
      return { texto: `Lançado no painel em ${br}:\n\n${linhas.map((l) => `${l.nome}\n${quer.map(([c, n]) => `${n}: ${l[c]}`).join('\n')}`).join('\n\n')}` }
    }
    const blocos = quer.map(([c, n]) => {
      const ls = linhas.filter((l) => l[c]).sort((a, b) => b[c] - a[c])
      return `${n[0].toUpperCase()}${n.slice(1)}: ${ls.reduce((s, l) => s + l[c], 0)}${ls.length ? `\n${ls.map((l) => `${l.nome}: ${l[c]}`).join('\n')}` : ''}`
    })
    const t = `Relatório BKO ${br}\n\n${blocos.join('\n\n')}`
    return {
      texto: `${t}\n\nSão os números lançados no painel.`,
      copiar: t,
      link: { to: '/supervisor/relatorio', label: 'Abrir relatório' },
    }
  }

  if (profile?.username !== 'brayan') return <Navigate to="/supervisor" replace />
  return (
    <Chat
      saudacao={'Oi, Brayan. Para montar o relatório, escreva e mande os prints. Exemplo:\n\nMaria 10 faturas, Pedro 5\nIcaro 60 reagendamentos\nAviso: Lucas sem WhatsApp\n\nEu monto, você confere e toca em Salvar. Também respondo com os números do painel.'}
      sugestoes={SUGESTOES}
      responder={responder}
      comPrints
      dica="Escreva, cole um print ou pergunte"
    />
  )
}
