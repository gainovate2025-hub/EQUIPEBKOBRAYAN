import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

// Assistente sem IA (Brayan, 03/12/2026): entende perguntas prontas e
// responde com os dados do painel. Nada sai do site.
// responder(texto) devolve { texto, link?: { to, label }, copiar? }.
export const normalizar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export default function Chat({ saudacao, sugestoes, responder }) {
  const [msgs, setMsgs] = useState([{ de: 'bot', texto: saudacao }])
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const [copiado, setCopiado] = useState(-1)
  const fim = useRef(null)

  useEffect(() => { fim.current?.scrollIntoView({ block: 'nearest' }) }, [msgs, pensando])

  async function perguntar(p) {
    const q = p.trim()
    if (!q || pensando) return
    setTexto('')
    setMsgs((m) => [...m, { de: 'eu', texto: q }])
    setPensando(true)
    let r
    try {
      r = await responder(q)
    } catch (e) {
      r = { texto: `Não consegui consultar agora. ${e.message || ''}` }
    }
    setMsgs((m) => [...m, { de: 'bot', ...r }])
    setPensando(false)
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
          <div key={i} className={`max-w-[85%] whitespace-pre-wrap break-words rounded-lg2 px-4 py-2.5 text-sm ${m.de === 'eu' ? 'self-end bg-sidebar text-white' : 'self-start bg-paper text-ink'}`}>
            {m.texto}
            {(m.link || m.copiar) && (
              <div className="mt-2 flex flex-wrap gap-2">
                {m.link && <Link className="btn-ghost btn-sm" to={m.link.to}>{m.link.label}</Link>}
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
      <form className="flex gap-2 border-t border-line p-4" onSubmit={(e) => { e.preventDefault(); perguntar(texto) }}>
        <input className="field-input min-w-0 flex-1" aria-label="Sua pergunta" placeholder="Escreva sua pergunta" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button type="submit" className="btn-primary" disabled={pensando || !texto.trim()}>Enviar</button>
      </form>
    </div>
  )
}
