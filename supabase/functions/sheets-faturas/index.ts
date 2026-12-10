// Edge Function: sheets-faturas
// Conecta no Google Sheets (planilha "Controle de fatura") pra ler e
// escrever dados — usa uma conta de serviço do Google (credencial guardada
// só aqui, nunca no navegador) pra autenticar.
//
// Rode no ambiente do Supabase (Deno).
//
// Deploy:
//   supabase functions deploy sheets-faturas
//
// Precisa da secret GOOGLE_SERVICE_ACCOUNT_JSON configurada (o conteúdo
// INTEIRO do arquivo .json baixado na conta de serviço do Google Cloud) —
// veja instruções de onde colar isso no painel do Supabase.

import { createClient } from 'jsr:@supabase/supabase-js@2'

// Planilha padrão ("Controle de fatura") — cada módulo (fatura/
// contestação) pode apontar pra outra planilha via config, mandando o
// spreadsheetId no corpo da chamada; sem isso, cai nessa aqui.
const SPREADSHEET_ID_PADRAO = '1F7mJZUAE85F_k0s4cX66DI0ERtY10CaGLuJnpCa48qk'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function resposta(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function base64Url(bytes) {
  let binario = ''
  for (const b of new Uint8Array(bytes)) binario += String.fromCharCode(b)
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlDeTexto(texto) {
  return base64Url(new TextEncoder().encode(texto))
}

// Importa a chave privada (formato PEM, vem dentro do JSON da conta de
// serviço) pra poder assinar o JWT — o Google exige RS256.
async function importarChavePrivada(pem) {
  const corpo = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s/g, '')
  const binario = Uint8Array.from(atob(corpo), (c) => c.charCodeAt(0))
  return crypto.subtle.importKey(
    'pkcs8',
    binario.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  )
}

// Fluxo padrão do Google pra conta de serviço: monta um JWT assinado e
// troca ele por um token de acesso (válido por 1h) — sem isso não dá pra
// chamar a API do Sheets.
async function pegarTokenDeAcesso(contaServico) {
  const agora = Math.floor(Date.now() / 1000)
  const header = { alg: 'RS256', typ: 'JWT' }
  const claim = {
    iss: contaServico.client_email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: agora,
    exp: agora + 3600,
  }
  const semAssinar = `${base64UrlDeTexto(JSON.stringify(header))}.${base64UrlDeTexto(JSON.stringify(claim))}`
  const chave = await importarChavePrivada(contaServico.private_key)
  const assinatura = await crypto.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    chave,
    new TextEncoder().encode(semAssinar)
  )
  const jwt = `${semAssinar}.${base64Url(assinatura)}`

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  })
  if (!resp.ok) throw new Error(`Google OAuth ${resp.status}: ${await resp.text()}`)
  const dados = await resp.json()
  return dados.access_token
}

async function lerIntervalo(token, spreadsheetId, intervalo) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(intervalo)}`
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!resp.ok) throw new Error(`Sheets API ${resp.status}: ${await resp.text()}`)
  const dados = await resp.json()
  return dados.values || []
}

async function escreverIntervalo(token, spreadsheetId, intervalo, valor) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(intervalo)}?valueInputOption=USER_ENTERED`
  const resp = await fetch(url, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ range: intervalo, values: [[valor]] }),
  })
  if (!resp.ok) throw new Error(`Sheets API ${resp.status}: ${await resp.text()}`)
}

// Mesmo jeito do site (src/lib/api.js): aceita o link inteiro ou só o ID.
function extrairSpreadsheetId(urlOuId) {
  const texto = (urlOuId || '').trim()
  const match = texto.match(/\/d\/([a-zA-Z0-9-_]+)/)
  return match ? match[1] : texto
}

// Papéis que usam as telas ligadas à planilha (Faturas do BKO e a
// configuração do supervisor). Operação e cadastro não usam.
const PAPEIS_PERMITIDOS = ['supervisor', 'lider', 'bko']
// Operação e cadastro só mexem na planilha de vendas (10/11/2026): a ficha
// salva em "Consulta CNPJ e venda" entra numa linha nova dela.
const PAPEIS_SO_VENDAS = ['operacao', 'cadastro']

async function listarAbas(token, spreadsheetId) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!resp.ok) throw new Error(`Sheets API ${resp.status}: ${await resp.text()}`)
  const dados = await resp.json()
  return (dados.sheets || []).map((s) => s.properties.title)
}

// ---------- Tela "Casos" (migration_088, 09/12/2026) ----------
// A planilha é sempre a mesma; o supervisor escolhe a aba e o nome do filtro
// (visualização com filtro) em planilha_modulos_config, modulo "casos".

function letraColuna(indice) {
  let letra = ''
  let n = indice + 1
  while (n > 0) {
    const r = (n - 1) % 26
    letra = String.fromCharCode(65 + r) + letra
    n = Math.floor((n - 1) / 26)
  }
  return letra
}

const normTexto = (t) => String(t ?? '').replace(/\s+/g, ' ').trim().toUpperCase()
const normCust = (t) => String(t ?? '').replace(/\s/g, '').replace(/^\.+/, '')

// Colunas pelo nome do cabeçalho. CUSTCODE e OBS aparecem mais de uma vez:
// vale a ÚLTIMA (CUSTCODE = AB, OBS = a do fim, depois do PROTOCOLO).
function colunasCasos(cabecalho) {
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

// Regras do filtro (visualização) pelo nome, na aba escolhida.
async function lerFiltroView(token, spreadsheetId, aba, nome) {
  const campos = 'sheets(properties(title),basicFilter(range,criteria,filterSpecs),filterViews(title,range,criteria,filterSpecs))'
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=${encodeURIComponent(campos)}`
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!resp.ok) throw new Error(`Sheets API ${resp.status}: ${await resp.text()}`)
  const dados = await resp.json()
  const folha = (dados.sheets || []).find((s) => normTexto(s.properties?.title) === normTexto(aba))
  if (!folha) throw new Error(`Não achei a aba ${aba} na planilha.`)
  const fv = (folha.filterViews || []).find((f) => normTexto(f.title) === normTexto(nome))
  if (!fv) {
    const existentes = (folha.filterViews || []).map((f) => f.title).join(', ') || 'nenhum'
    throw new Error(`Não achei o filtro "${nome}" na aba ${aba}. Filtros dessa aba: ${existentes}.`)
  }
  // Contestação (10/12): o filtro normal da aba (o funil no cabeçalho).
  // Manda também quais linhas a planilha está escondendo AGORA (o Google não
  // reesconde linha editada depois do filtro, então as regras sozinhas não batem).
  let escondidas = null
  if (folha.basicFilter) {
    try {
      const r2 = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?ranges=${encodeURIComponent(`'${folha.properties.title}'!A:A`)}&fields=${encodeURIComponent('sheets(data(rowMetadata(hiddenByFilter)))')}`,
        { headers: { Authorization: `Bearer ${token}` } })
      if (r2.ok) {
        const meta = (await r2.json())?.sheets?.[0]?.data?.[0]?.rowMetadata || []
        escondidas = []
        meta.forEach((m, i) => { if (m?.hiddenByFilter) escondidas.push(i) })
      }
    } catch { escondidas = null }
  }
  return { ...regrasDoFiltro(fv), contestacao: folha.basicFilter ? { ...regrasDoFiltro(folha.basicFilter), escondidas } : null }
}

function regrasDoFiltro(f) {
  const regras = []
  for (const spec of f.filterSpecs || []) {
    regras.push({ coluna: spec.columnIndex, ...spec.filterCriteria })
  }
  for (const [coluna, criterio] of Object.entries(f.criteria || {})) {
    if (!regras.some((r) => r.coluna === Number(coluna))) regras.push({ coluna: Number(coluna), ...criterio })
  }
  return { range: f.range || {}, regras }
}

function agoraSP() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date()).map((x) => [x.type, x.value]))
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`
}

async function gravarVarios(token, spreadsheetId, dados) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`
  const resp = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: dados }),
  })
  if (!resp.ok) throw new Error(`Sheets API ${resp.status}: ${await resp.text()}`)
}

// Cor da célula da situação (igual a planilha, que pinta à mão):
// verde = pagou / contestado, amarelo = não atendeu / sem fatura,
// laranja = promessa e aguardando comprovante, vermelho = recusa / incontestável.
// Cores iguais às da coluna RESUMO DO ATENDIMENTO (print do Brayan, 10/12):
// verde 34A853 (pago), amarelo FFFF00 (não atendeu), laranja claro FBBC04
// (aguardando comprovante), laranja FF6D01 (promessa), vermelho EA4335 (recusa).
const hex = (h) => ({ red: parseInt(h.slice(0, 2), 16) / 255, green: parseInt(h.slice(2, 4), 16) / 255, blue: parseInt(h.slice(4, 6), 16) / 255 })
const CORES = {
  verde: hex('34A853'),
  amarelo: hex('FFFF00'),
  laranjaClaro: hex('FBBC04'),
  laranja: hex('FF6D01'),
  vermelho: hex('EA4335'),
  azul: hex('4A86E8'), // contestação pendente ("CONTESTACAO"), igual à planilha
  branco: hex('FFFFFF'),
}
function corDaSituacao(texto) {
  const t = normTexto(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (!t) return CORES.branco
  // Ordem importa: "PROMESSA DE PAGAMENTO" tem "PAGA" no meio.
  if (t.includes('COMPROVANTE')) return CORES.laranjaClaro
  if (t === 'CONTESTACAO') return CORES.azul
  if (t.includes('PROMESSA')) return CORES.laranja
  if (t.includes('RECUS') || t.includes('INCONTEST') || t.includes('NAO CONTESTADA')) return CORES.vermelho
  if (t.includes('NAO ATENDEU') || t.includes('NAO RESPOND') || t.includes('SEM FATURA')) return CORES.amarelo
  if (t.includes('PAGA') || t.includes('PAGO') || t.includes('CONTESTAD')) return CORES.verde
  return null
}

async function pintarCelula(token, spreadsheetId, aba, linha, coluna, cor) {
  const meta = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties(sheetId,title)`,
    { headers: { Authorization: `Bearer ${token}` } })
  if (!meta.ok) throw new Error(`Sheets API ${meta.status}: ${await meta.text()}`)
  const folhas = (await meta.json()).sheets || []
  const folha = folhas.find((s) => normTexto(s.properties.title) === normTexto(aba))
  if (!folha) return `não achei a aba ${aba} (tem: ${folhas.map((s) => s.properties.title).join(', ')})`
  const range = { sheetId: folha.properties.sheetId, startRowIndex: linha - 1, endRowIndex: linha, startColumnIndex: coluna, endColumnIndex: coluna + 1 }
  const enviar = async (req) => {
    const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: [req] }),
    })
    return r.ok ? '' : `Sheets API ${r.status}: ${(await r.text()).slice(0, 300)}`
  }
  // Lê a cor que ficou na célula (pra conferir).
  const lerCor = async () => {
    const intervalo = encodeURIComponent(`'${folha.properties.title}'!${letraColuna(coluna)}${linha}`)
    const campos = encodeURIComponent('sheets(data(rowData(values(userEnteredFormat(backgroundColor,backgroundColorStyle)))))')
    const r2 = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?ranges=${intervalo}&fields=${campos}`,
      { headers: { Authorization: `Bearer ${token}` } })
    const f = (await r2.json())?.sheets?.[0]?.data?.[0]?.rowData?.[0]?.values?.[0]?.userEnteredFormat || {}
    return f.backgroundColorStyle?.rgbColor || (f.backgroundColorStyle?.themeColor ? { tema: f.backgroundColorStyle.themeColor } : f.backgroundColor || {})
  }
  // O Google troca uma cor igual à do tema pelo nome do tema (ex.: verde 34A853 = ACCENT4).
  const TEMA = { ACCENT1: '4285F4', ACCENT2: 'EA4335', ACCENT3: 'FBBC04', ACCENT4: '34A853', ACCENT5: 'FF6D01', ACCENT6: '46BDC6' }
  const igual = (a0) => { const a = a0?.tema && TEMA[a0.tema] ? hex(TEMA[a0.tema]) : a0; return igualRgb(a) }
  const igualRgb = (a) => a && a.red !== undefined && Math.abs((a.red ?? 0) - cor.red) < 0.02 && Math.abs((a.green ?? 0) - cor.green) < 0.02 && Math.abs((a.blue ?? 0) - cor.blue) < 0.02
  // 1º jeito: repeatCell com as duas cores (a normal e a "do tema").
  let erro = await enviar({ repeatCell: {
    range,
    cell: { userEnteredFormat: { backgroundColorStyle: { rgbColor: cor } } },
    fields: 'userEnteredFormat.backgroundColorStyle',
  } })
  if (erro) return erro
  let ficou = await lerCor()
  if (igual(ficou)) return `ok v6 (linha ${linha}, coluna ${letraColuna(coluna)})`
  // 2º jeito: updateCells só nessa célula.
  erro = await enviar({ updateCells: {
    range,
    rows: [{ values: [{ userEnteredFormat: { backgroundColorStyle: { rgbColor: cor }, backgroundColor: cor } }] }],
    fields: 'userEnteredFormat.backgroundColorStyle,userEnteredFormat.backgroundColor',
  } })
  if (erro) return erro
  const ficou2 = await lerCor()
  if (igual(ficou2)) return `ok v6 jeito2 (linha ${linha}, coluna ${letraColuna(coluna)})`
  return `não pegou v6: pedi ${JSON.stringify(cor)}, ficou ${JSON.stringify(ficou)} / ${JSON.stringify(ficou2)}`
}

// Grava um caso: acha a linha pelo CUSTCODE (coluna AB) — confere a linha que
// o site mandou e, se mudou (alguém mexeu na planilha), procura de novo.
// Casos que já tinham BKO antes da regra contam a partir de 10/12/2026 (fim do dia).
const INICIO_PRAZO = '2026-12-10T23:59:00-03:00'

// Soma 3 dias úteis (seg a sex, horário de SP; feriado não conta).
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

async function gravarCaso(token, spreadsheetId, aba, corpo, nomeBko, extras = null) {
  const { tipo, linha, custcode, valores = {} } = corpo
  if (tipo !== 'fatura' && tipo !== 'contestacao') throw new Error('Tipo de planilha inválido.')
  const alvo = normCust(custcode)
  if (!alvo) throw new Error('Caso sem CustCode: não dá pra gravar.')
  const [cabecalho = []] = await lerIntervalo(token, spreadsheetId, `${aba}!1:1`)
  const col = colunasCasos(cabecalho)
  if (col.custcode < 0) throw new Error('Não achei a coluna CUSTCODE na aba.')
  const letraCust = letraColuna(col.custcode)

  let linhaCerta = 0
  if (Number(linha) > 1) {
    const [[naLinha] = []] = await lerIntervalo(token, spreadsheetId, `${aba}!${letraCust}${linha}`)
    if (normCust(naLinha) === alvo) linhaCerta = Number(linha)
  }
  if (!linhaCerta) {
    const coluna = await lerIntervalo(token, spreadsheetId, `${aba}!${letraCust}:${letraCust}`)
    const achadas = []
    coluna.forEach((r, i) => { if (i > 0 && normCust(r[0]) === alvo) achadas.push(i + 1) })
    if (achadas.length === 0) throw new Error(`Não achei o CustCode ${custcode} na aba ${aba}.`)
    if (achadas.length > 1) throw new Error(`O CustCode ${custcode} aparece em ${achadas.length} linhas da aba ${aba} (${achadas.join(', ')}). Arrume na planilha.`)
    linhaCerta = achadas[0]
  }

  // Como a linha estava antes (pro histórico).
  const [linhaAntes = []] = await lerIntervalo(token, spreadsheetId, `${aba}!A${linhaCerta}:${letraColuna(cabecalho.length + 5)}${linhaCerta}`)
  const dados = []
  const mudancas = []
  const nomeCampo = Object.fromEntries(Object.entries(col).map(([k, v]) => [v, k]))
  const por = (indice, valor) => {
    if (indice < 0 || valor === undefined) return
    const novo = String(valor).slice(0, 500)
    const velho = String(linhaAntes[indice] ?? '')
    dados.push({ range: `${aba}!${letraColuna(indice)}${linhaCerta}`, values: [[novo]] })
    if (velho !== novo) mudancas.push({ campo: nomeCampo[indice] || letraColuna(indice), antes: velho, depois: novo })
  }
  let carimbo = null
  // "Pegar caso" (10/12): marca que esse BKO está fazendo. Confere na planilha
  // AGORA se outro BKO já pegou, pra dois não fazerem o mesmo caso.
  // O caso fica com quem pegou por 3 dias úteis (casos_pegos, migration_090);
  // depois disso outro BKO pode pegar.
  if (valores.pegar) {
    const atual = String(linhaAntes[col.bko] ?? '').trim()
    const outro = atual && normTexto(atual) !== normTexto(nomeBko)
    // Prazo de 3 dias úteis só na planilha de fatura (Brayan, 10/12); na
    // contestação o caso continua com quem pegou.
    if (outro && tipo !== 'fatura') throw new Error(`Esse caso já está com ${atual}. Escolha outro.`)
    if (outro && extras?.admin) {
      const { data: pego } = await extras.admin.from('casos_pegos').select('bko_nome, pegou_em').eq('custcode', alvo).maybeSingle()
      {
        // Sem registro (caso que já tinha BKO antes da regra): conta a partir de 10/12/2026.
        const desde = pego && normTexto(pego.bko_nome) === normTexto(atual) ? new Date(pego.pegou_em) : new Date(INICIO_PRAZO)
        const ate = mais3DiasUteis(desde)
        if (Date.now() < ate.getTime()) {
          throw new Error(`Esse caso está com ${atual} até ${ate.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}. Escolha outro.`)
        }
      }
    }
    if (!atual || outro) por(col.bko, nomeBko)
    if (dados.length) await gravarVarios(token, spreadsheetId, dados)
    if (extras?.admin && (!atual || outro)) {
      await extras.admin.from('casos_pegos').upsert({ custcode: alvo, bko_nome: nomeBko, user_id: extras.userId, pegou_em: new Date().toISOString() })
    }
    return { linha: linhaCerta, bko: nomeBko, mudancas, custcodeAchado: alvo, pintura: 'sem situação' }
  }
  // Troca só do nome do BKO (10/12): grava o nome escolhido em BKO TRATANDO e mais nada.
  if (valores.bko !== undefined) {
    por(col.bko, String(valores.bko).trim())
    if (dados.length) await gravarVarios(token, spreadsheetId, dados)
    return { linha: linhaCerta, bko: String(valores.bko).trim(), mudancas, custcodeAchado: alvo, pintura: 'sem situação' }
  }
  if (tipo === 'fatura') {
    por(col.resumo, valores.situacao)
    por(col.obs, valores.obs)
  } else {
    carimbo = { data: agoraSP(), bko: nomeBko }
    por(col.data, carimbo.data)
    por(col.bko, carimbo.bko)
    por(col.resumo, valores.situacao) // resultado da contestação vai no RESUMO (a ACAO não muda)
    por(col.protocolo, valores.protocolo)
    por(col.obs, valores.obs)
  }
  if (dados.length) await gravarVarios(token, spreadsheetId, dados)
  // Pinta a célula da situação com a cor certa (o resultado volta em "pintura").
  let pintura = 'sem situação'
  if (valores.situacao !== undefined) {
    const colunaSit = col.resumo
    const cor = corDaSituacao(valores.situacao)
    if (colunaSit < 0) pintura = 'coluna da situação não achada'
    else if (!cor) pintura = 'situação sem cor'
    else pintura = await pintarCelula(token, spreadsheetId, aba, linhaCerta, colunaSit, cor)
  }
  // Fatura paga (10/12): devolve os dados do caso pra salvar em casos_pagos.
  let pago = null
  const sitPaga = normTexto(valores.situacao).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const ehPaga = tipo === 'fatura' && !sitPaga.includes('PROMESSA') && (sitPaga.includes('PAGA') || sitPaga.includes('PAGO'))
  // Contestação contestada (10/12, migration_090) também fica salva.
  const ehContestada = tipo === 'contestacao' && sitPaga.includes('CONTESTAD') && !sitPaga.includes('NAO CONTESTADA') && !sitPaga.includes('INCONTEST')
  if (ehPaga || ehContestada) {
    const pegaA = (i) => (i >= 0 ? String(linhaAntes[i] ?? '').trim() : '')
    pago = {
      tipo: ehPaga ? 'paga' : 'contestada',
      protocolo: valores.protocolo !== undefined ? String(valores.protocolo) : pegaA(col.protocolo),
      situacao: String(valores.situacao),
      forma: sitPaga.includes('BOLETO') ? 'BOLETO' : sitPaga.includes('PIX') ? 'PIX' : '',
      cliente: pegaA(col.cliente), cnpj: pegaA(col.cnpj), telefone: pegaA(col.telefone),
      valor: pegaA(col.valor), vencimento: pegaA(col.vencimento),
    }
  }
  return { linha: linhaCerta, ...carimbo, mudancas, custcodeAchado: alvo, pintura, pago }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    // Só usuário autenticado no site pode chamar essa função.
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: userError } = await callerClient.auth.getUser()
    if (userError || !user) {
      return resposta({ error: 'Não autenticado.' }, 401)
    }

    // Confere o papel de quem chama (10/11/2026). Antes qualquer conta
    // logada (até operação/cadastro) podia ler e escrever em QUALQUER
    // planilha que a conta de serviço do Google tivesse acesso, mandando
    // o spreadsheetId que quisesse.
    const admin = createClient(supabaseUrl, serviceKey)
    const { data: perfil } = await admin
      .from('profiles')
      .select('role, name')
      .eq('id', user.id)
      .single()
    if (!perfil || (!PAPEIS_PERMITIDOS.includes(perfil.role) && !PAPEIS_SO_VENDAS.includes(perfil.role))) {
      return resposta({ error: 'Seu usuário não tem acesso à planilha.' }, 403)
    }

    const contaServicoTexto = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON')
    if (!contaServicoTexto) {
      return resposta({ error: 'GOOGLE_SERVICE_ACCOUNT_JSON não configurado.' }, 500)
    }
    const contaServico = JSON.parse(contaServicoTexto)
    const token = await pegarTokenDeAcesso(contaServico)

    const corpo = await req.json()
    const { action, intervalo, valor, spreadsheetId } = corpo
    const idPlanilha = spreadsheetId || SPREADSHEET_ID_PADRAO

    // Tela "Casos": regras do filtro e gravar um caso (só BKO e supervisão).
    if (action === 'casos_filtro' || action === 'casos_gravar') {
      if (!PAPEIS_PERMITIDOS.includes(perfil.role)) {
        return resposta({ error: 'Seu usuário não tem acesso aos casos.' }, 403)
      }
      const { data: cfg, error: erroCfg } = await admin
        .from('planilha_modulos_config')
        .select('aba_nome, filtro_nome, sheet_url')
        .eq('modulo', 'casos')
        .maybeSingle()
      if (erroCfg) return resposta({ error: erroCfg.message }, 500)
      if (!cfg?.aba_nome) return resposta({ error: 'A aba dos casos não está configurada (rode a migration_088).' }, 400)
      const idCasos = extrairSpreadsheetId(cfg.sheet_url) || SPREADSHEET_ID_PADRAO
      if (action === 'casos_filtro') {
        if (!cfg.filtro_nome) return resposta({ error: 'O supervisor ainda não escolheu o filtro da planilha de fatura.' }, 400)
        const filtro = await lerFiltroView(token, idCasos, cfg.aba_nome, cfg.filtro_nome)
        return resposta({ filtro })
      }
      const r = await gravarCaso(token, idCasos, cfg.aba_nome, corpo, normTexto(perfil.name), { admin, userId: user.id })
      // Histórico de 30 dias (se a tabela não existir ainda, não trava a gravação).
      const { mudancas, custcodeAchado, pago, ...resto } = r
      // Fatura paga: salva pra sempre (migration_089). Não trava se a tabela não existir.
      if (pago) {
        try {
          await admin.from('casos_pagos').upsert({
            custcode: custcodeAchado, ...pago, linha: r.linha, aba: cfg.aba_nome,
            user_id: user.id, bko_nome: perfil.name, atualizado_em: new Date().toISOString(),
          }, { onConflict: 'custcode,vencimento,tipo' })
        } catch { /* tabela ainda não criada */ }
      }
      // Anota o resultado da pintura no histórico (pra conferir a cor).
      if (corpo.valores?.situacao !== undefined) {
        mudancas.push({ campo: 'pintura', antes: '', depois: String(r.pintura || '') })
      }
      if (mudancas.length) {
        await admin.from('casos_historico').insert(mudancas.map((m) => ({
          user_id: user.id, bko_nome: perfil.name, aba: cfg.aba_nome, tipo: corpo.tipo,
          linha: r.linha, custcode: custcodeAchado, ...m,
        })))
        await admin.from('casos_historico').delete().lt('criado_em', new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString())
      }
      return resposta({ ok: true, ...resto })
    }

    // Listar abas é usado só na tela de Configurações do supervisor, ANTES
    // de salvar a planilha nova (pra escolher a aba). Por isso aceita
    // qualquer planilha, mas só pro supervisor.
    if (action === 'listar_abas') {
      if (perfil.role !== 'supervisor') {
        return resposta({ error: 'Só o supervisor pode configurar a planilha.' }, 403)
      }
      const abas = await listarAbas(token, idPlanilha)
      return resposta({ abas })
    }

    // Ler/escrever: só na planilha + aba que o supervisor configurou em
    // planilha_modulos_config (sheet_url em branco = planilha padrão).
    if (action === 'ler' || action === 'escrever') {
      const { data: modulos, error: erroModulos } = await admin
        .from('planilha_modulos_config')
        .select('modulo, aba_nome, sheet_url')
      if (erroModulos) return resposta({ error: erroModulos.message }, 500)
      const soVendas = PAPEIS_SO_VENDAS.includes(perfil.role)
      const permitido = (modulos || []).some((m) => {
        if (soVendas && m.modulo !== 'vendas') return false
        const idDoModulo = extrairSpreadsheetId(m.sheet_url) || SPREADSHEET_ID_PADRAO
        return m.aba_nome && idDoModulo === idPlanilha && String(intervalo || '').startsWith(`${m.aba_nome}!`)
      })
      if (!permitido) {
        return resposta({ error: 'Essa planilha ou aba não está configurada no painel.' }, 403)
      }
    }

    if (action === 'ler') {
      if (!intervalo) return resposta({ error: 'Falta o intervalo (ex: NomeDaAba!A1:Z100).' }, 400)
      const valores = await lerIntervalo(token, idPlanilha, intervalo)
      return resposta({ valores })
    }

    if (action === 'escrever') {
      if (!intervalo || valor === undefined) {
        return resposta({ error: 'Falta o intervalo e/ou o valor.' }, 400)
      }
      await escreverIntervalo(token, idPlanilha, intervalo, valor)
      return resposta({ ok: true })
    }

    return resposta({ error: 'action desconhecida (use listar_abas, ler, escrever, casos_filtro ou casos_gravar).' }, 400)
  } catch (err) {
    return resposta({ error: String(err?.message || err) }, 500)
  }
})
