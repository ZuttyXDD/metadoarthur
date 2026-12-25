/* ==========================================================================
   Serviços: a única porta entre a interface e os dados.
   O texto e a meta vêm de data/meta.js. O total do Pix vem do servidor.

   Três modos:
     fechado  nada é cobrado; a página só mostra a prévia
     aberto   apoio.aberto = true em data/meta.js, com o servidor em Produção
     teste    endereço com ?pix=teste, com o servidor em Homologação

   O servidor diz em que ambiente está. Se não combinar com o modo, os apoios
   ficam fechados: código de teste nunca aparece como se fosse de verdade.

   Regra de segurança: nenhuma chave, certificado ou credencial entra aqui.
   O navegador só pede; quem fala com o Efí Bank é o servidor.
   ========================================================================== */
window.MDA = window.MDA || {};
window.MDA_CONFIG = window.MDA_CONFIG || {};

MDA.servicos = (function () {
  'use strict';
  var D = window.MDA_DADOS, A = D.apoio, C = window.MDA_CONFIG, api = C.api !== undefined ? C.api : A.servidor || null;
  var modo = !api ? 'fechado' : /[?&]pix=teste(&|$)/.test(location.search) ? 'teste' : A.aberto ? 'aberto' : 'fechado';
  var doPix = 0, carregou = modo === 'fechado', falhou = false;

  function pedir(caminho, op) {
    var corta = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (corta) corta.abort(); }, 25000);
    return fetch(api.replace(/\/$/, '') + caminho, Object.assign({ cache: 'no-store', credentials: 'omit', signal: corta ? corta.signal : undefined }, op)).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok) return j; var e = new Error('Resposta ' + r.status); e.status = r.status; e.situacao = j.situacao; throw e;
      });
    }).then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
  }
  /* completa a meta com os números que a interface usa */
  function preparar() {
    var m = Object.assign({}, D.meta), p; m.arrecadado += doPix; if (modo === 'teste') m.arrecadadoDemonstracao = true;
    p = m.valor > 0 ? Math.max(0, m.arrecadado / m.valor) : 0;
    return Object.assign(m, { fracao: Math.min(1, p), porcento: Math.floor(p * 100 + 1e-9), porBarra: m.valor / m.barras, falta: Math.max(0, m.valor - m.arrecadado) });
  }
  function fechar() { modo = 'fechado'; doPix = 0; carregou = true; falhou = false; MDA.base.emitir('meta:mudou'); }

  /* Busca no servidor quanto já entrou por Pix. Nunca soma nada no navegador. */
  function atualizar() {
    if (modo === 'fechado') return Promise.resolve(preparar());
    return pedir('/meta').then(function (r) {
      if (!Number.isInteger(r.arrecadado) || r.arrecadado < 0 || typeof r.arrecadadoDemonstracao !== 'boolean') throw new Error('Total estranho');
      if (r.arrecadadoDemonstracao !== (modo === 'teste')) { fechar(); return preparar(); }
      var novo = r.arrecadado !== doPix || !carregou || falhou; doPix = r.arrecadado; carregou = true; falhou = false;
      if (novo) MDA.base.emitir('meta:mudou'); return preparar();
    }).catch(function () { if (!carregou && !falhou) { falhou = true; MDA.base.emitir('meta:mudou'); } return preparar(); });
  }
  return {
    dados: D,
    get modo() { return modo; },
    /* true enquanto o total do Pix não puder ser mostrado com certeza */
    get totalIncerto() { return falhou; },
    metaLocal: preparar,
    /* nomes de quem autorizou, escritos à mão em data/meta.js; o Pix não traz nome nenhum para o site */
    apoiadores: function () { return Promise.resolve(D.apoiadores); },
    atualizar: atualizar,
    /* Cria a cobrança no servidor. Fechado, a resposta honesta é "indisponível": nada é cobrado nem simulado. */
    apoiar: function (centavos) {
      if (modo === 'fechado') return Promise.resolve({ situacao: 'indisponivel' });
      return pedir('/apoios', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valor: centavos }) }).then(function (r) {
        if ((r.ambiente === 'homologacao') !== (modo === 'teste')) { fechar(); return { situacao: 'indisponivel' }; }
        if (r.situacao === 'aguardando' && (r.valor !== centavos || !/^[a-z0-9]{24}$/.test(r.id || '') || !/^0002/.test(r.copiaECola || ''))) throw new Error('Cobrança estranha');
        return r;
      });
    },
    /* Pergunta ao servidor como está uma cobrança já criada. */
    apoio: function (id) { return pedir('/apoios/' + id); }
  };
})();
