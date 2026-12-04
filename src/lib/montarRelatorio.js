// Entende o relatório escrito no chat, sem IA. Ex.: "Maria 10 faturas,
// Pedro 5. Aviso: Lucas sem WhatsApp". Devolve o que achou.
export const normalizar = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// Acha a pessoa pelo nome mais completo escrito no trecho.
export function acharPessoas(q, team) {
  const palavras = q.split(/[^a-z0-9]+/)
  const pontos = team.map((p) => [p, normalizar(p.name).split(/\s+/).filter((n) => palavras.includes(n)).length])
  const max = Math.max(0, ...pontos.map(([, n]) => n))
  if (!max) return []
  const achados = pontos.filter(([, n]) => n === max).map(([p]) => p)
  const exato = achados.filter((p) => normalizar(p.name).split(/\s+/).length === max)
  return exato.length ? exato : achados
}

function tipoDe(t) {
  if (/contesta|custcode/.test(t)) return 'contestacoes'
  if (/reagend/.test(t)) return 'reagendamentos'
  if (/fatura|comprovante/.test(t)) return 'comprovantes'
  return null
}

export function entenderRelatorio(texto, team) {
  const r = { valores: [], importante: '', observacoes: '', duvidas: [] }
  const resto = []
  for (const linha of texto.split(/\n+|\.\s+(?=\D)/)) {
    const m = linha.match(/^\s*(aviso|importante|obs(?:erva[cç][aã]o|erva[cç][oõ]es)?)\s*[:\-]\s*(.+)$/i)
    if (!m) resto.push(linha)
    else if (/^obs/i.test(m[1])) r.observacoes = [r.observacoes, m[2].trim()].filter(Boolean).join('\n')
    else r.importante = [r.importante, m[2].trim()].filter(Boolean).join('\n')
  }

  let tipoTitulo = null
  for (const linha of resto) {
    const limpa = normalizar(linha)
      .replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ')
      .replace(/\bdia \d{1,2}\b/g, ' ')
      .replace(/\b\d+([.,]\d+)? ?(h|hs|horas?|min|minutos?)\b/g, ' ')
    // Cada trecho: "diego 13 faturas" ou "3 reagendamentos".
    const trechos = limpa.split(/[,;]|\se\s|\s\+\s/).map((t) => t.trim()).filter(Boolean)
    let pessoa = null
    let tipo = tipoTitulo
    for (const t of trechos) {
      const numeros = [...t.matchAll(/\b\d{1,4}\b/g)].map((x) => Number(x[0]))
      const pessoas = acharPessoas(t, team)
      const tp = tipoDe(t)
      if (!numeros.length) {
        if (tp && !pessoas.length) { tipo = tp; tipoTitulo = tp }
        else if (pessoas.length === 1) { pessoa = pessoas[0]; if (tp) tipo = tp }
        continue
      }
      // Linha de cabeçalho/total, ex.: "Contestações: 80" (o mesmo formato
      // que o relatório gera). Define o tipo das linhas seguintes; o número
      // é só a soma, então ignora e segue — assim dá pra colar um relatório
      // pronto de volta e só editar os números.
      if (tp && !pessoas.length) { tipo = tp; tipoTitulo = tp; pessoa = null; continue }
      if (pessoas.length > 1) { r.duvidas.push(`"${t}": serve para ${pessoas.map((p) => p.name).join(' ou ')}`); pessoa = null; continue }
      if (pessoas.length) pessoa = pessoas[0]
      else if (!pessoa) { r.duvidas.push(`"${t}": não achei a pessoa`); continue }
      // Nome novo que não é da equipe: não joga o número em quem veio antes.
      else if (t.replace(/\d+|contesta\w*|custcodes?|reagend\w*|faturas?|comprovantes?|de|fez|fiz|mais|ja|hoje|ontem|tambem|:|-/g, ' ').trim()) {
        r.duvidas.push(`"${t}": não achei a pessoa`)
        pessoa = null
        continue
      }
      const pares = [...t.matchAll(/(\d{1,4})\s*(?:de\s+)?(contesta\w*|custcodes?|reagend\w*|faturas?|comprovantes?)/g)]
      if (pares.length) {
        for (const p of pares) { tipo = tipoDe(p[2]); r.valores.push({ nome: pessoa.name, campo: tipo, valor: Number(p[1]) }) }
      } else if (numeros.length === 1 && (tp || tipo)) {
        tipo = tp || tipo
        r.valores.push({ nome: pessoa.name, campo: tipo, valor: numeros[0] })
      } else r.duvidas.push(`"${t}": é fatura, contestação ou reagendamento?`)
    }
  }
  return r
}
