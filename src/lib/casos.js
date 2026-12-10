// Tela "Casos" (09/12/2026): lê a aba da planilha CONTROLE DE FATURAS e
// separa as linhas em "fatura" (o que o filtro escolhido pelo supervisor
// mostra, hoje COBRANCA) e "contestação" (o resto). Sem React aqui, pra dar
// pra testar no terminal.

export const normTexto = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\s+/g, ' ').trim().toUpperCase()
export const normCust = (t) => String(t ?? '').replace(/\s/g, '').replace(/^\.+/, '')

// Mesmo jeito da função sheets-faturas: CUSTCODE e OBS valem a última.
export function colunasCasos(cabecalho) {
  const nomes = cabecalho.map(normTexto)
  const primeira = (n) => nomes.indexOf(n)
  const ultima = (n) => nomes.lastIndexOf(n)
  return {
    cnpj: primeira('CNPJ'),
    cliente: primeira('CLIENTE'),
    custcode: ultima('CUSTCODE'),
    telefone: primeira('TEL.PRINCIPAL'),
    vencimento: primeira('VENCIMENTO 1'),
    valor: primeira('VALOR 1 R$'),
    data: primeira('DATA DO CONTATO'),
    bko: primeira('BKO TRATANDO'),
    acao: primeira('ACAO'),
    resumo: primeira('RESUMO DO ATENDIMENTO'),
    protocolo: primeira('PROTOCOLO'),
    obs: ultima('OBS'),
  }
}

const numero = (t) => {
  const n = Number(String(t ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, ''))
  return Number.isFinite(n) ? n : NaN
}

// Uma regra do filtro do Google Sheets, aplicada no valor que aparece na célula.
function passaNaRegra(regra, valorCelula) {
  const v = String(valorCelula ?? '')
  if (regra.visibleBackgroundColor || regra.visibleBackgroundColorStyle || regra.visibleForegroundColor || regra.visibleForegroundColorStyle) {
    throw new Error('O filtro usa "filtrar por cor", que o site não consegue seguir. Troque por "filtrar por valores" ou por condição.')
  }
  if (regra.hiddenValues?.length) {
    if (regra.hiddenValues.some((h) => h === v || String(h).trim() === v.trim())) return false
  }
  const c = regra.condition
  if (!c?.type) return true
  const alvos = (c.values || []).map((x) => x.userEnteredValue ?? '')
  const a = normTexto(alvos[0])
  const t = normTexto(v)
  switch (c.type) {
    case 'BLANK': return t === ''
    case 'NOT_BLANK': return t !== ''
    case 'TEXT_EQ': return t === a
    case 'TEXT_NOT_EQ': return t !== a
    case 'TEXT_CONTAINS': return t.includes(a)
    case 'TEXT_NOT_CONTAINS': return !t.includes(a)
    case 'TEXT_STARTS_WITH': return t.startsWith(a)
    case 'TEXT_ENDS_WITH': return t.endsWith(a)
    case 'ONE_OF_LIST': return alvos.map(normTexto).includes(t)
    case 'NUMBER_EQ': return numero(v) === numero(alvos[0])
    case 'NUMBER_NOT_EQ': return numero(v) !== numero(alvos[0])
    case 'NUMBER_GREATER': return numero(v) > numero(alvos[0])
    case 'NUMBER_GREATER_THAN_EQ': return numero(v) >= numero(alvos[0])
    case 'NUMBER_LESS': return numero(v) < numero(alvos[0])
    case 'NUMBER_LESS_THAN_EQ': return numero(v) <= numero(alvos[0])
    case 'NUMBER_BETWEEN': return numero(v) >= numero(alvos[0]) && numero(v) <= numero(alvos[1])
    case 'NUMBER_NOT_BETWEEN': return numero(v) < numero(alvos[0]) || numero(v) > numero(alvos[1])
    default:
      throw new Error(`O filtro usa uma condição que o site ainda não entende (${c.type}). Use "filtrar por valores" ou condição de texto.`)
  }
}

// Texto da planilha -> opção da tela.
export function situacaoFatura(texto) {
  const t = normTexto(texto)
  if (!t) return ''
  if (t.includes('PIX')) return 'pix'
  if (t.includes('BOLETO')) return 'boleto'
  if (t.includes('COMPROVANTE')) return 'comprovante'
  if (t.includes('PROMESSA')) return 'promessa'
  if (t.includes('RECUSA')) return 'recusa'
  if (t.includes('NAO ATENDEU') || t.includes('NAO RESPONDE') || t.includes('NAO ATENDE')) return 'nao_atendeu'
  return 'outro'
}

export function situacaoContestacao(texto) {
  const t = normTexto(texto)
  // "CONTESTACAO" na ACAO = ainda falta contestar (Pendente).
  if (!t || t === 'CONTESTACAO' || t === 'CONTESTAR') return ''
  if (t.includes('INCONTEST')) return 'incontestavel'
  if (t.includes('CONTESTADO')) return 'contestado'
  if (t.includes('SEM FATURA')) return 'sem_fatura'
  return 'outro'
}

// valores: linhas da aba (a 1ª é o cabeçalho). filtro: { range, regras, contestacao? }.
// contestacao = o filtro normal da aba (10/12): se vier, a planilha de
// contestação mostra só as linhas que ele mostra.
export function montarCasos(valores, filtro) {
  const [cabecalho = [], ...resto] = valores
  const col = colunasCasos(cabecalho)
  if (col.custcode < 0) throw new Error('Não achei a coluna CUSTCODE na aba.')
  const ini = filtro?.range?.startRowIndex ?? 0 // linha do cabeçalho do filtro (0 = linha 1)
  const fim = filtro?.range?.endRowIndex ?? Infinity
  let fc = filtro?.contestacao
  // Filtro que o site não sabe seguir (ex.: por cor) → mostra tudo e avisa.
  let avisoContestacao = ''
  if (fc) {
    try { (fc.regras || []).forEach((regra) => passaNaRegra(regra, '')) } catch (e) { avisoContestacao = e.message; fc = null }
  }
  const passaContestacao = (r, indice) => {
    if (!fc) return true
    const i0 = fc.range?.startRowIndex ?? 0
    const i1 = fc.range?.endRowIndex ?? Infinity
    return indice > i0 && indice < i1 && (fc.regras || []).every((regra) => passaNaRegra(regra, r[regra.coluna]))
  }
  const pega = (r, i) => (i >= 0 ? String(r[i] ?? '').trim() : '')

  const fatura = []
  const contestacao = []
  resto.forEach((r, k) => {
    const indice = k + 1 // 0-based na planilha (0 = cabeçalho)
    const custcode = pega(r, col.custcode)
    if (!normCust(custcode)) return
    const dentro = indice > ini && indice < fim
    const ehFatura = dentro && (filtro?.regras || []).every((regra) => passaNaRegra(regra, r[regra.coluna]))
    const base = {
      linha: indice + 1,
      custcode,
      cliente: pega(r, col.cliente),
      cnpj: pega(r, col.cnpj),
      telefone: pega(r, col.telefone),
      vencimento: pega(r, col.vencimento),
      valor: pega(r, col.valor),
      dataHora: pega(r, col.data),
      bko: pega(r, col.bko),
      protocolo: pega(r, col.protocolo),
      obs: pega(r, col.obs),
    }
    if (ehFatura) {
      const texto = pega(r, col.resumo)
      fatura.push({ ...base, situacaoTexto: texto, situacao: situacaoFatura(texto) })
    } else {
      const texto = pega(r, col.acao)
      // Linha de cobrança que o filtro escondeu não é contestação.
      if (normTexto(texto) === 'COBRAR') return
      // Só o que o filtro normal da aba mostra (igual na planilha).
      if (!passaContestacao(r, indice)) return
      contestacao.push({ ...base, situacaoTexto: texto, situacao: situacaoContestacao(texto) })
    }
  })
  return { fatura, contestacao, avisoContestacao }
}
