import { AlertTriangle, Download, Info } from 'lucide-react'
import Secao from '../components/ui/Secao'

// Tela "Erros" (08/12/2026): erros conhecidos dos sistemas e como corrigir.
// O primeiro é o Portal Parcelamento voltando pra tela de início ao confirmar
// a fatura. Causa: o Chrome guarda uma resposta antiga do Portal ("vá pro
// início") e passa a usar ela sozinho. A extensão "Portal Parcelamento sem
// travar" põe um número único no endereço a cada troca de tela, então o
// Chrome sempre pergunta ao Portal de verdade. Estudo completo em
// relatorios/estudo-portal-parcelamento.md.

const ZIP = `${import.meta.env.BASE_URL}downloads/extensao-portal-sem-travar.zip`

export default function Erros() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">Erros conhecidos dos sistemas e como resolver.</p>

      <Secao titulo="Portal Parcelamento volta pra tela de início" icone={AlertTriangle}>
        <div className="flex flex-col gap-4 text-sm text-ink">
          <p>
            Ao clicar em <b>Confirmar</b> na fatura, o Portal volta pro início em vez de abrir a tela de envio
            (Impressão / SMS / E-mail). Acontece em qualquer PC e com qualquer matrícula.
          </p>
          <p>
            <b>Por quê:</b> o Chrome guarda uma resposta antiga do Portal dizendo &quot;vá pro início&quot; e passa a usar
            ela sem perguntar ao Portal.
          </p>

          <div>
            <a href={ZIP} download className="btn-primary inline-flex items-center gap-2 px-6">
              <Download size={16} /> Baixar extensão de correção
            </a>
          </div>

          <div>
            <p className="mb-1 font-semibold">Como instalar (uma vez só):</p>
            <ol className="ml-5 list-decimal space-y-1">
              <li>Baixe o arquivo acima e descompacte (clique duas vezes no .zip).</li>
              <li>
                No Chrome, abra <b>chrome://extensions</b> e ligue o <b>Modo do desenvolvedor</b> (canto de cima, à
                direita).
              </li>
              <li>
                Clique em <b>Carregar sem compactação</b> e escolha a pasta <b>extensao-portal-sem-travar</b>.
              </li>
              <li>Feche e abra de novo a aba do Portal Parcelamento.</li>
            </ol>
          </div>

          <p className="tim-info">
            <Info size={17} className="mt-0.5 shrink-0 text-brand-500" />
            <span>
              A extensão só corrige esse erro: não pega pedido, não envia fatura e não lê nada seu. Sem extensão dá pra
              resolver na hora com <b>Ctrl+Shift+Del</b> → marcar só <b>&quot;Imagens e arquivos armazenados em
              cache&quot;</b> → Limpar (não desloga), mas o erro pode voltar.
            </span>
          </p>
        </div>
      </Secao>
    </div>
  )
}
