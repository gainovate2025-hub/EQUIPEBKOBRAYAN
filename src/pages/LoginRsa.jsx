import { useEffect, useRef, useState } from 'react'
import { KeyRound, Loader2, Copy, Check, AlertTriangle, Info } from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { supabase } from '../lib/supabaseClient'
import Secao from '../components/ui/Secao'
import CampoTim from '../components/ui/CampoTim'

// Gerador de código do RSA (04/12/2026).
// O código é gerado no servidor a partir do seed (Edge Function
// login-rsa-codigo). As extensões (P2B, Crivo, Portal) já pegam o código
// sozinhas e fazem o login — ninguém digita nada. Esta tela é só um atalho
// pra ver o código de uma matrícula na hora (conferência / login manual de
// emergência). Não pede chave nenhuma: como a pessoa já está logada no
// painel, o servidor libera pelo próprio login (manda o token da sessão).

const CHAVE_MATRICULA = 'login_rsa_matricula'

function lerSalvo(chave) {
  try {
    return localStorage.getItem(chave) || ''
  } catch {
    return ''
  }
}

export default function LoginRsa() {
  const { profile } = useAuth()
  const [matricula, setMatricula] = useState(() => lerSalvo(CHAVE_MATRICULA))
  const [estado, setEstado] = useState(null) // null | 'gerando' | { erro } | { codigo, expira }
  const [faltam, setFaltam] = useState(0)
  const [copiado, setCopiado] = useState(false)
  const temporizador = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_MATRICULA, matricula)
    } catch {}
  }, [matricula])

  // Conta regressiva até o código trocar.
  useEffect(() => {
    if (!estado?.codigo) return undefined
    const tic = () => setFaltam(Math.max(0, Math.round((estado.expira - Date.now()) / 1000)))
    tic()
    const id = setInterval(tic, 1000)
    return () => clearInterval(id)
  }, [estado])

  useEffect(() => () => clearTimeout(temporizador.current), [])

  async function puxar(e) {
    e?.preventDefault()
    if (!matricula.trim()) return setEstado({ erro: 'Informe a matrícula.' })
    clearTimeout(temporizador.current)
    setCopiado(false)
    setEstado('gerando')
    try {
      const { data } = await supabase.auth.getSession()
      const token = data?.session?.access_token
      if (!token) return setEstado({ erro: 'Sua sessão expirou. Entre de novo no painel.' })
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/login-rsa-codigo`, {
        method: 'POST',
        headers: {
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ matricula: matricula.trim() }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg =
          res.status === 401 ? 'Não autorizado (entre de novo no painel).'
          : res.status === 404 ? 'Essa matrícula não está cadastrada no servidor do RSA.'
          : res.status === 429 ? 'Muitos pedidos seguidos. Espere um pouco.'
          : j.error || 'Não deu pra gerar o código agora.'
        return setEstado({ erro: msg })
      }
      const expira = Date.now() + (Number(j.expira_em_s) || 0) * 1000
      setEstado({ codigo: j.codigo, expira })
      // Já puxa o próximo sozinho quando este vencer (fica sempre válido).
      temporizador.current = setTimeout(() => puxar(), Math.max(1000, expira - Date.now() + 500))
    } catch {
      setEstado({ erro: 'Sem conexão com o servidor. Tente de novo.' })
    }
  }

  async function copiar() {
    if (!estado?.codigo) return
    try {
      await navigator.clipboard.writeText(estado.codigo)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1500)
    } catch {}
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        As extensões (P2B, Crivo e Portal) já entram sozinhas no sistema — ninguém digita código. Esta tela é só um atalho
        pra ver o código de uma matrícula na hora (conferência ou login manual de emergência).
      </p>

      <Secao titulo="Gerar código do RSA" icone={KeyRound}>
        <form onSubmit={puxar} className="flex flex-col gap-3">
          <CampoTim label="Matrícula" obrigatorio>
            <input
              className="field-input max-w-xs"
              placeholder="Ex: T1234567"
              value={matricula}
              onChange={(e) => setMatricula(e.target.value.trim())}
            />
          </CampoTim>
          <button type="submit" className="btn-primary self-start px-6" disabled={estado === 'gerando'}>
            {estado === 'gerando' ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
            Puxar código
          </button>
        </form>

        {estado?.codigo && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg border border-good-border bg-good-bg px-5 py-4">
            <span className="font-mono text-4xl font-bold tracking-widest text-good-text">{estado.codigo}</span>
            <button type="button" onClick={copiar} className="btn-ghost px-3">
              {copiado ? <Check size={16} /> : <Copy size={16} />}
              {copiado ? 'Copiado' : 'Copiar'}
            </button>
            <span className="text-sm font-semibold text-good-text">
              {faltam > 0 ? `troca em ${faltam}s` : 'trocando…'}
            </span>
          </div>
        )}
        {estado?.erro && (
          <p className="tim-alert mt-4">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {estado.erro}
          </p>
        )}

        <p className="tim-info mt-4">
          <Info size={17} className="mt-0.5 shrink-0 text-brand-500" />
          Não precisa digitar chave: como você já está logado no painel, é só clicar em "Puxar código". O código troca a
          cada minuto; esta tela já puxa o próximo sozinha.
        </p>
      </Secao>

      {!profile && <p className="text-sm text-muted">Carregando…</p>}
    </div>
  )
}
