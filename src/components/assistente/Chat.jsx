import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Paperclip, X } from 'lucide-react'
import { lerImagem } from '../../lib/relatorioEquipe'

// Assistente sem IA (Brayan, 03/12/2026): entende perguntas prontas e
// responde com os dados do painel. Nada sai do site.
// responder(texto, prints) devolve { texto, link?, copiar?, acao?: { label, fazer } }.
// comPrints: deixa anexar (ou colar) imagens.

export default function Chat({ saudacao, sugestoes, responder, comPrints = false, dica = 'Escreva sua pergunta' }) {
  const [msgs, setMsgs] = useState([{ de: 'bot', texto: saudacao }])
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const [copiado, setCopiado] = useState(-1)
  const [prints, setPrints] = useState([])
  const [erro, setErro] = useState('')
  const fim = useRef(null)

  useEffect(() => { fim.current?.scrollIntoView({ block: 'nearest' }) }, [msgs, pensando])

  async function perguntar(p) {
    const q = p.trim()
    if ((!q && !prints.length) || pensando) return
    const enviados = prints
    setTexto('')
    setPrints([])
    setMsgs((m) => [...m, { de: 'eu', texto: q, prints: enviados }])
    setPensando(true)
    let r
    try {
      r = await responder(q, enviados)
    } catch (e) {
      r = { texto: `Não consegui consultar agora. ${e.message || ''}` }
    }
    setMsgs((m) => [...m, { de: 'bot', ...r }])
    setPensando(false)
  }

  async function agir(acao, i) {
    if (pensando) return
    setPensando(true)
    let r
    try {
      r = await acao.fazer()
      // Depois de feito, o botão some.
      setMsgs((m) => m.map((x, k) => (k === i ? { ...x, acao: null } : x)))
    } catch (e) {
      r = { texto: `Não consegui salvar. ${e.message || ''}` }
    }
    setMsgs((m) => [...m, { de: 'bot', ...r }])
    setPensando(false)
  }

  async function anexar(arquivos) {
    setErro('')
    try {
      const novas = await Promise.all([...arquivos].filter((f) => f.type.startsWith('image/')).map(lerImagem))
      setPrints((ps) => [...ps, ...novas])
    } catch {
      setErro('Não consegui abrir essa imagem.')
    }
  }

  function aoColar(e) {
    const imgs = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'))
    if (!comPrints || !imgs.length) return
    e.preventDefault()
    anexar(imgs)
  }

  async function copiar(t, i) {
    try {
      await navigator.clipboard.writeText(t)
      setCopiado(i)
    } catch { setCopiado(-1) }
  }

  return (
    <div className="card flex flex-col" style={{ height: 'min(70vh, 680px)', minHeight: 420 }}>
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`${m.cartao ? 'w-full' : 'max-w-[85%]'} whitespace-pre-wrap break-words rounded-lg2 px-4 py-2.5 text-sm ${m.de === 'eu' ? 'self-end bg-brand-600 text-white' : 'self-start bg-paper text-ink'}`}>
            {m.texto}
            {m.cartao && <div className="mt-3 whitespace-normal">{m.cartao}</div>}
            {m.prints?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">{m.prints.map((p, k) => <img key={k} src={p} alt="Print" className="max-h-32 rounded-md" />)}</div>
            )}
            {(m.link || m.copiar || m.acao) && (
              <div className="mt-2 flex flex-wrap gap-2">
                {m.acao && <button type="button" className="btn-primary btn-sm" disabled={pensando} onClick={() => agir(m.acao, i)}>{m.acao.label}</button>}
                {m.link && <Link className="btn-ghost btn-sm" to={m.link.to} state={m.link.state}>{m.link.label}</Link>}
                {m.copiar && <button type="button" className="btn-ghost btn-sm" onClick={() => copiar(m.copiar, i)}>{copiado === i ? 'Copiado' : 'Copiar'}</button>}
              </div>
            )}
          </div>
        ))}
        {pensando && <p className="text-sm text-muted">Consultando…</p>}
        <div ref={fim} />
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
        {sugestoes.map((s) => <button key={s} type="button" className="btn-ghost btn-sm" disabled={pensando} onClick={() => perguntar(s)}>{s}</button>)}
      </div>
      {(prints.length > 0 || erro) && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 pt-3">
          {prints.map((p, k) => (
            <span key={k} className="relative">
              <img src={p} alt="Print para enviar" className="h-16 rounded-md" />
              <button type="button" aria-label="Tirar print" className="absolute -right-2 -top-2 rounded-full border border-line bg-surface p-1 text-ink" onClick={() => setPrints((ps) => ps.filter((_, n) => n !== k))}><X size={12} /></button>
            </span>
          ))}
          {erro && <p className="text-sm text-bad-text">{erro}</p>}
        </div>
      )}
      <form className="flex items-end gap-2 border-t border-line p-4" onSubmit={(e) => { e.preventDefault(); perguntar(texto) }}>
        {comPrints && (
          <label className="btn-ghost cursor-pointer" title="Anexar print">
            <Paperclip size={18} aria-hidden /><span className="sr-only">Anexar print</span>
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { anexar(e.target.files); e.target.value = '' }} />
          </label>
        )}
        <textarea
          className="field-input min-w-0 flex-1 resize-none"
          rows={Math.min(6, Math.max(1, texto.split('\n').length))}
          aria-label="Sua mensagem"
          placeholder={dica}
          value={texto}
          onPaste={aoColar}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            perguntar(texto)
          }}
        />
        <button type="submit" className="btn-primary" disabled={pensando || (!texto.trim() && !prints.length)}>Enviar</button>
      </form>
    </div>
  )
}
