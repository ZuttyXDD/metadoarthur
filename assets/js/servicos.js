/* ==========================================================================
   Serviços: a única porta entre a interface e os dados.
   Hoje tudo vem de data/meta.js. Quando o Cloudflare Worker existir, basta
   preencher MDA_CONFIG.api (veja docs/INTEGRACAO-EFI.md): a interface não muda.

   Regra de segurança: nenhuma chave, certificado ou credencial entra aqui.
   O navegador só pede; quem fala com o Efí Bank é o servidor.
   ========================================================================== */
window.MDA = window.MDA || {};
window.MDA_CONFIG = window.MDA_CONFIG || { api: null };

MDA.servicos = (function () {
  'use strict';
  var D = window.MDA_DADOS, api = window.MDA_CONFIG.api;

  function pedir(caminho, op) {
    return fetch(api.replace(/\/$/, '') + caminho, Object.assign({ headers: { 'Content-Type': 'application/json' } }, op)).then(function (r) {
      if (!r.ok) throw new Error('Resposta ' + r.status); return r.json();
    });
  }
  /* completa a meta com os números que a interface usa */
  function preparar(m) {
    var p = m.valor > 0 ? Math.max(0, m.arrecadado / m.valor) : 0;
    return Object.assign({}, m, { fracao: Math.min(1, p), porcento: Math.floor(p * 100), porBarra: m.valor / m.barras, falta: Math.max(0, m.valor - m.arrecadado) });
  }
  return {
    dados: D,
    /* leitura imediata, para a página já nascer preenchida */
    metaLocal: function () { return preparar(D.meta); },
    /* leitura do servidor quando ele existir; sem servidor, devolve a local */
    meta: function () {
      if (!api) return Promise.resolve(preparar(D.meta));
      return pedir('/meta').then(function (r) { return preparar(Object.assign({}, D.meta, r)); }).catch(function () { return preparar(D.meta); });
    },
    apoiadores: function () { return api ? pedir('/apoiadores').catch(function () { return D.apoiadores; }) : Promise.resolve(D.apoiadores); },
    /* Início de um apoio. Enquanto não houver servidor, a resposta honesta é "indisponível":
       nada é cobrado e nada é simulado. */
    apoiar: function (centavos) {
      if (!api || !D.apoio.aberto) return Promise.resolve({ situacao: 'indisponivel' });
      return pedir('/apoios', { method: 'POST', body: JSON.stringify({ valor: centavos }) });
    }
  };
})();
