import { Navigate } from 'react-router-dom'
import Chat, { normalizar } from '../../components/assistente/Chat'
import { useAuth } from '../../lib/AuthContext'
import { fetchCustcodesFatura, fetchOwnPerformance, fetchReagendamentoCasos } from '../../lib/api'
import { fmtMoney } from '../../lib/helpers'
import { hojeISO, numerosDoPainel } from '../../lib/relatorioEquipe'

// Assistente dos BKOs (03/12/2026): ajuda com fatura e contestação e mostra
// só os números da própria pessoa. As regras são as do próprio painel.
const SUGESTOES = ['Meu resumo de hoje', 'O que preciso refazer?', 'Como envio uma fatura?', 'Como envio uma contestação?', 'Mensagem de cobrança', 'O que é cada status?', 'Minha comissão']

const STATUS = { saiu: 'Saiu', refazer: 'Precisa refazer' }
const MSG_COBRANCA = 'Olá, tudo bem? Falo sobre a sua conta TIM Empresas. Consta uma fatura em aberto. Posso te enviar a segunda via para pagamento? Se já pagou, me envie o comprovante, por favor.'
const MSG_CONTESTA = 'Olá, tudo bem? Sua contestação foi registrada.\nProtocolo: [PROTOCOLO]\nGuarde esse número para acompanhar.'

export default function Assistente() {
  const { profile, portabilidade } = useAuth()

  async function responder(pergunta) {
    const q = normalizar(pergunta)

    const code = q.match(/\b\d+\.\d{5,}\b/)
    const numero = code?.[0] || q.match(/\b\d{6,}\b/)?.[0]
    if (numero) {
      const meus = await fetchCustcodesFatura({ bkoId: profile.id })
      const achados = meus.filter((c) => c.custcode === numero || String(c.protocolo || '').replace(/\s/g, '') === numero)
      if (!achados.length) return { texto: `Não achei ${numero} entre as contestações que você enviou.`, link: { to: '/bko/custcode', label: 'Abrir CustCode' } }
      return { texto: achados.map((c) => `CustCode ${c.custcode}\nProtocolo: ${c.protocolo || 'sem protocolo'}\nSituação: ${STATUS[c.status] || 'Pendente'}\nEnviado em ${new Date(c.enviado_em).toLocaleDateString('pt-BR')}`).join('\n\n') }
    }

    if (/refazer|refaz/.test(q)) {
      const ls = (await fetchCustcodesFatura({ bkoId: profile.id })).filter((c) => c.status === 'refazer')
      if (!ls.length) return { texto: 'Você não tem contestação para refazer.' }
      return { texto: `Contestações para refazer (${ls.length}):\n\n${ls.map((c) => c.custcode).join('\n')}`, copiar: ls.map((c) => c.custcode).join('\n'), link: { to: '/bko/custcode', label: 'Abrir CustCode' } }
    }
    if (/comiss/.test(q)) {
      const p = await fetchOwnPerformance(profile.id)
      return { texto: `Sua comissão no painel agora: ${fmtMoney(p?.commission || 0)}`, link: { to: '/bko/comissao', label: 'Abrir Minha comissão' } }
    }
    if (/resumo|meu dia|quant|fiz hoje/.test(q)) {
      const [l] = await numerosDoPainel(hojeISO(), [profile])
      return { texto: `O que você lançou hoje:\n\nContestações: ${l.contestacoes}\nReagendamentos: ${l.reagendamentos}\nComprovantes de fatura: ${l.comprovantes}` }
    }
    if (/mensagem|texto|modelo|cobran/.test(q)) {
      const m = /contesta|protocolo/.test(q) ? MSG_CONTESTA : MSG_COBRANCA
      return { texto: m, copiar: m }
    }
    if (/status|tratando|contestado|incontestavel/.test(q)) {
      return {
        texto: 'Status da tela Faturas:\n\nTRATANDO: você está cuidando do caso.\nCONTESTADO: a contestação foi feita.\nINCONTESTÁVEL: não dá para contestar.\nFATURA PAGA: o cliente pagou.\nCLIENTE NÃO ATENDEU: tente de novo depois.\nCLIENTE SE RECUSA A PAGAR: o cliente disse que não vai pagar.',
        link: { to: '/bko/faturas', label: 'Abrir Faturas' },
      }
    }
    if (/sem comprovante|aguardando|nao tenho o comprovante|anexar/.test(q)) {
      return { texto: 'Em Comprovantes, marque "Ainda não tenho o comprovante" e envie só o CustCode. Ele fica aguardando e só conta na comissão quando você anexar o arquivo.', link: { to: '/bko/comprovantes', label: 'Abrir Comprovantes' } }
    }
    if (/mesmo protocolo|protocolo.*(repet|duas|de novo)|repet/.test(q)) {
      return { texto: 'O mesmo CustCode pode ir mais de uma vez. O mesmo protocolo não pode.' }
    }
    if (/contesta|custcode|protocolo/.test(q)) {
      return {
        texto: 'Para enviar uma contestação:\n\n1. Abra CustCode.\n2. Coloque o CustCode e o protocolo.\n3. Toque em Enviar CustCode.\n\nO mesmo CustCode pode repetir, mas o protocolo não. Depois de alguns dias o supervisor confirma se saiu. Se aparecer "Precisa refazer", refaça e envie de novo.',
        link: { to: '/bko/custcode', label: 'Abrir CustCode' },
      }
    }
    if (/fatura|comprovante|boleto|segunda via/.test(q)) {
      return {
        texto: 'Para registrar uma fatura enviada:\n\n1. Abra Comprovantes.\n2. Escolha o print ou a foto.\n3. Coloque o CustCode, por exemplo 7.2248162.\n4. Toque em Enviar comprovante.\n\nSe ainda não tem o comprovante, marque a opção e anexe depois. Só conta quando você anexar.',
        link: { to: '/bko/comprovantes', label: 'Abrir Comprovantes' },
      }
    }
    if (/reagend/.test(q)) {
      return { texto: 'Em Reagendamento, coloque quantos você fez e envie. O máximo é 50 por envio.', link: { to: '/bko/reagendamentos', label: 'Abrir Reagendamento' } }
    }
    return { texto: 'Ainda não sei responder isso. Pergunte sobre fatura, contestação, protocolo, reagendamento ou comissão. Você também pode colar um CustCode ou protocolo seu para ver a situação.' }
  }

  // Equipe de portabilidade não usa fatura nem contestação.
  if (portabilidade) return <Navigate to="/bko" replace />
  return (
    <Chat
      saudacao={'Oi! Eu ajudo com fatura e contestação.\nToque numa pergunta, escreva ou cole um CustCode seu para ver a situação.'}
      sugestoes={SUGESTOES}
      responder={responder}
    />
  )
}
