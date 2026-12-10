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

// Resultado da contestação fica no RESUMO DO ATENDIMENTO (10/12):
// "FATURA CONTESTADA", "FATURA NÃO CONTESTADA", "SEM FATURA"; vazio = pendente.
export function situacaoContestacao(texto) {
  const t = normTexto(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (!t || t === 'CONTESTACAO' || t === 'CONTESTAR') return ''
  if (t.includes('INCONTEST') || t.includes('NAO CONTESTADA')) return 'incontestavel'
  if (t.includes('CONTESTAD')) return 'contestado'
  if (t.includes('SEM FATURA')) return 'sem_fatura'
  return 'outro'
}

// valores: linhas da aba (a 1ª é o cabeçalho). filtro: { range, regras }.
export function montarCasos(valores, filtro) {
  const [cabecalho = [], ...resto] = valores
  const col = colunasCasos(cabecalho)
  if (col.custcode < 0) throw new Error('Não achei a coluna CUSTCODE na aba.')
  const ini = filtro?.range?.startRowIndex ?? 0 // linha do cabeçalho do filtro (0 = linha 1)
  const fim = filtro?.range?.endRowIndex ?? Infinity
  const pega = (r, i) => (i >= 0 ? String(r[i] ?? '').trim() : '')
  // Filtro normal da aba (10/12): além da ACAO, ele esconde linhas pelas
  // colunas S, PROTOCOLO e OBS. O site segue essas outras colunas também;
  // a ACAO continua pela lista abaixo (pra marcadas pelo site não sumirem).
  const fc = filtro?.contestacao
  const regrasC = (fc?.regras || []).filter((regra) => regra.coluna !== col.acao)
  // Se a função mandou as linhas que a planilha esconde agora, segue isso
  // (fica igualzinho ao que aparece na planilha).
  const escondidas = Array.isArray(fc?.escondidas) ? new Set(fc.escondidas) : null
  const passaContestacao = (r, indice) => {
    if (!fc) return true
    if (escondidas) return !escondidas.has(indice)
    const i0 = fc.range?.startRowIndex ?? 0
    const i1 = fc.range?.endRowIndex ?? Infinity
    if (!(indice > i0 && indice < i1)) return false
    try { return regrasC.every((regra) => passaNaRegra(regra, r[regra.coluna])) } catch { return true }
  }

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
      // Só linhas com ACAO = CONTESTACAO (pedido do Brayan, 10/12), mais as
      // que o site já marcou (CONTESTADO / INCONTESTAVEL / SEM FATURA), pra
      // não sumirem da lista depois de marcadas.
      const acao = normTexto(texto)
      if (!['CONTESTACAO', 'CONTESTADO', 'INCONTESTAVEL', 'SEM FATURA'].includes(acao)) return
      if (!passaContestacao(r, indice)) return
      // O resultado fica no RESUMO; se a ACAO já tiver um resultado antigo, usa ele.
      const resumo = pega(r, col.resumo)
      const textoSit = resumo || (acao !== 'CONTESTACAO' ? texto : '')
      contestacao.push({ ...base, situacaoTexto: textoSit, situacao: situacaoContestacao(textoSit) })
    }
  })
  return { fatura, contestacao }
}
