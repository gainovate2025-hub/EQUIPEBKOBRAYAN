// Conserta a "volta pro início" do Portal Parcelamento (08/12/2026).
// Causa: o navegador guarda uma resposta antiga do Portal que diz "tela de
// envio → vá pro início" e passa a usar essa resposta sem perguntar ao Portal.
// Solução: quando o Portal manda ir pra outra tela, a extensão põe um número
// único no fim do endereço (?_nc=...). Assim o navegador sempre pergunta ao
// Portal de verdade. Roda na própria página (world MAIN), em qualquer uso do
// Portal neste Chrome, com ou sem pedido do site.
(() => {
  const comNumero = (url) => {
    try {
      const u = new URL(url, location.href)
      if (u.origin !== location.origin || !/\/appSgr\/.*\.xhtml$/.test(u.pathname)) return url
      u.searchParams.set('_nc', Date.now())
      return u.pathname + u.search + u.hash
    } catch { return url }
  }
  function consertar() {
    const rp = window.PrimeFaces && PrimeFaces.ajax && PrimeFaces.ajax.ResponseProcessor
    if (!rp || rp.__envioCache) return !!rp
    const original = rp.doRedirect
    rp.doRedirect = function (node) {
      try { window.location.assign(comNumero(node.getAttribute('url'))) } catch { return original.apply(this, arguments) }
    }
    rp.__envioCache = true
    return true
  }
  if (!consertar()) {
    let n = 0
    const t = setInterval(() => { if (consertar() || ++n > 40) clearInterval(t) }, 250)
  }
})()
