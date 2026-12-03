import { CAMPOS_RELATORIO as CAMPOS } from '../../lib/relatorioEquipe'

export const dataBR = (iso) => iso.split('-').reverse().join('/')
export const diaSemana = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long' })

// Na impressão (Salvar em PDF) sai só a folha do relatório.
const ESTILO = `
.folha{background:#fff;color:#1a1a1a;font:14px/1.45 Arial,Helvetica,sans-serif;max-width:820px;width:100%;margin:0 auto;padding:24px;border:1px solid #d5d9df}
.folha .cab{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;border-bottom:2px solid #1f3a5f;padding-bottom:8px;margin-bottom:18px}
.folha .cab b{font-size:20px}.folha .cab span{font-size:13px;color:#555b63}
.folha h2{font-size:14px;font-weight:bold;text-transform:uppercase;margin:22px 0 6px}
.folha .rolagem{overflow-x:auto}
.folha table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.folha th,.folha td{border:1px solid #b9bec6;padding:6px 10px;text-align:center}
.folha th{background:#1f3a5f;color:#fff;font-size:13px}
.folha td:first-child{text-align:left;font-weight:bold}
.folha .prod tbody tr:nth-child(even) td{background:#f2f4f7}
.folha tfoot td{background:#e3e8ef;font-weight:bold}
.folha .imp{background:#c0281f;color:#fff;border-radius:6px;padding:14px 18px;margin-bottom:18px}
.folha .imp p{font-size:20px;line-height:1.3;white-space:pre-wrap}
.folha .tempo{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}
.folha .prints{display:flex;flex-wrap:wrap;gap:12px}.folha .prints img{max-width:100%;max-height:420px;border:1px solid #b9bec6;break-inside:avoid}.folha .tempo>div{flex:1 1 280px}
.folha .calc td{font-weight:normal}.folha .calc td:last-child{text-align:right}.folha .calc tfoot td{font-weight:bold}
.folha input{width:72px;text-align:center;border:1px solid #b9bec6;border-radius:4px;padding:4px}
@media print{
 body *{visibility:hidden}
 .folha,.folha *{visibility:visible;-webkit-print-color-adjust:exact;print-color-adjust:exact}
 .folha{position:absolute;left:0;top:0;max-width:none;border:0;padding:0}
}`

// Folha branca do relatório. Usada na tela Relatório da equipe e no chat.
export default function FolhaRelatorio({ data, rel, editando = false, mudar }) {
  const { linhas, importante, observacoes, minutos, prints } = rel
  const visiveis = editando ? linhas : linhas.filter((l) => CAMPOS.some(([c]) => l[c]))
  const total = (c) => linhas.reduce((s, l) => s + (l[c] || 0), 0)
  const maximo = minutos > 0 ? Math.floor(360 / minutos) : '-'
  return (
    <>
      <style>{ESTILO}</style>
          <div className="folha">
            <div className="cab"><b>Relatório diário · Equipe BKO</b><span>Data: {dataBR(data)} ({diaSemana(data)})</span></div>
            {importante && <div className="imp" role="note"><strong>IMPORTANTE</strong><p>{importante}</p></div>}
            <h2 style={{ marginTop: 0 }}>Produção por BKO</h2>
            {visiveis.length === 0 ? <p>Nada lançado nesse dia.</p> : (
              <div className="rolagem">
                <table className="prod">
                  <thead><tr><th>BKO</th>{CAMPOS.map(([c, t]) => <th key={c}>{t}</th>)}</tr></thead>
                  <tbody>
                    {visiveis.map((l) => (
                      <tr key={l.nome}>
                        <td>{l.nome}</td>
                        {CAMPOS.map(([c, t]) => (
                          <td key={c}>
                            {editando
                              ? <input inputMode="numeric" aria-label={`${t} de ${l.nome}`} value={l[c] || ''} placeholder="0" onChange={(e) => mudar(l.nome, c, e.target.value)} />
                              : l[c] || '-'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr><td>Total</td>{CAMPOS.map(([c]) => <td key={c}>{total(c)}</td>)}</tr></tfoot>
                </table>
              </div>
            )}
            <h2>Tempo de atendimento</h2>
            <div className="tempo">
              <div>
                <p style={{ marginBottom: 10 }}>Uma contestação leva em média <b>{minutos} minutos</b>.</p>
                <table className="calc">
                  <tbody>
                    <tr><td>Tempo no escritório</td><td>7 h</td></tr>
                    <tr><td>Almoço</td><td>- 1 h</td></tr>
                    <tr><td>Tempo de trabalho</td><td>6 h = 360 min</td></tr>
                    <tr><td>Tempo por contestação</td><td>{minutos} min</td></tr>
                  </tbody>
                  <tfoot><tr><td>Máximo por pessoa (360 ÷ {minutos})</td><td>{maximo}</td></tr></tfoot>
                </table>
              </div>
            </div>
            {prints.length > 0 && <><h2>Prints</h2><div className="prints">{prints.map((p, i) => <img key={i} src={p} alt={`Print ${i + 1}`} />)}</div></>}
            {observacoes && <><h2>Observações</h2><p style={{ whiteSpace: 'pre-wrap' }}>{observacoes}</p></>}
          </div>
    </>
  )
}
