import { Navigate } from 'react-router-dom'
import Chat, { normalizar } from '../../components/assistente/Chat'
import { useAuth } from '../../lib/AuthContext'
import { fetchTeam } from '../../lib/api'
import { fmtMoney } from '../../lib/helpers'
import { hojeISO, numerosDoPainel } from '../../lib/relatorioEquipe'

// Assistente só do Brayan (03/12/2026). Só consulta, não altera nada.
const TIPOS = [
  ['contestacoes', 'contestações', /contesta|custcode/],
  ['reagendamentos', 'reagendamentos', /reagend/],
  ['comprovantes', 'comprovantes de fatura', /fatura|comprovante/],
]
const SUGESTOES = ['Resumo de hoje', 'Faturas de hoje', 'Quem não lançou nada hoje?', 'Comissão de todos', 'Texto do relatório de hoje', 'Resumo de ontem']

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

// Acha a pessoa pelo nome mais completo escrito na pergunta.
function acharPessoas(q, team) {
  const palavras = q.split(/[^a-z0-9]+/)
  const pontos = team.map((p) => [p, normalizar(p.name).split(/\s+/).filter((n) => palavras.includes(n)).length])
  const max = Math.max(0, ...pontos.map(([, n]) => n))
  if (!max) return []
  const achados = pontos.filter(([, n]) => n === max).map(([p]) => p)
  const exato = achados.filter((p) => normalizar(p.name).split(/\s+/).length === max)
  return exato.length ? exato : achados
}

export default function Assistente() {
  const { profile } = useAuth()

  async function responder(pergunta) {
    const q = normalizar(pergunta)
    const team = await fetchTeam(profile.team_id)
    const pessoas = acharPessoas(q, team)
    const alvo = pessoas.length ? pessoas : team

    if (/comiss/.test(q)) {
      const ls = [...alvo].sort((a, b) => Number(b.performance?.commission || 0) - Number(a.performance?.commission || 0))
      const t = ls.map((p) => `${p.name}: ${fmtMoney(p.performance?.commission || 0)}`).join('\n')
      return { texto: `Comissão no painel agora:\n\n${t}`, copiar: t, link: { to: '/supervisor/comissao', label: 'Abrir Comissão' } }
    }

    const dia = diaDaPergunta(q)
    const br = dia.split('-').reverse().join('/')
    const tipos = TIPOS.filter(([, , re]) => re.test(q))
    const quer = tipos.length ? tipos : TIPOS
    const conhecido = pessoas.length || tipos.length || /resumo|produ|relat|hoje|ontem|lancou|lancaram|parado|total|\d\/\d/.test(q)
    if (!conhecido) {
      return { texto: 'Ainda não sei responder isso. Pergunte sobre faturas, contestações, reagendamentos, comissão ou relatório. Pode colocar um nome e um dia, por exemplo: "Faturas do Diego ontem".' }
    }

    const linhas = await numerosDoPainel(dia, alvo)
    const tem = (l) => quer.some(([c]) => l[c])

    if (/nao (lancou|lancaram|fez|fizeram|mandou|enviou)|parado|nada/.test(q)) {
      const sem = linhas.filter((l) => !tem(l))
      if (!sem.length) return { texto: `Em ${br}, ninguém ficou sem lançar.` }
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
      saudacao={'Oi, Brayan. Eu respondo com os números do painel.\nToque numa pergunta ou escreva, por exemplo: "Como está o Diego hoje?"'}
      sugestoes={SUGESTOES}
      responder={responder}
    />
  )
}
