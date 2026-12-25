/* ==========================================================================
   Serviços: a única porta entre a interface e os dados.
   O texto e a meta vêm de data/meta.js. O total do Pix vem do servidor.

   Três modos:
     fechado  ninguém paga; o total e o mural continuam aparecendo
     aberto   apoio.aberto = true em data/meta.js, com o servidor em Produção
     teste    endereço com ?pix=teste, só com o servidor em Homologação

   O servidor diz em que ambiente está. Se ele estiver em teste e a página não,
   os apoios ficam fechados e nada do que é teste aparece. Com o servidor em
   Produção, ?pix=teste não faz efeito nenhum.

   Regra de segurança: nenhuma chave, certificado ou credencial entra aqui.
   O navegador só pede; quem fala com o Efí Bank é o servidor.
   ========================================================================== */
window.MDA = window.MDA || {};
window.MDA_CONFIG = window.MDA_CONFIG || {};

MDA.servicos = (function () {
  'use strict';
  var D = window.MDA_DADOS, A = D.apoio, C = window.MDA_CONFIG, api = C.api !== undefined ? C.api : A.servidor || null;
  var modo = !api ? 'fechado' : /[?&]pix=teste(&|$)/.test(location.search) ? 'teste' : A.aberto ? 'aberto' : 'fechado';
  var doPix = 0, carregou = !api, falhou = false, confia = false;     // confia = o ambiente do servidor combina com o da página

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
  function fechar() { modo = 'fechado'; doPix = 0; carregou = true; falhou = confia = false; MDA.base.emitir('meta:mudou'); }

  /* Busca no servidor quanto já entrou por Pix. Nunca soma nada no navegador. */
  function atualizar() {
    if (!api) return Promise.resolve(preparar());
    return pedir('/meta').then(function (r) {
      if (!Number.isInteger(r.arrecadado) || r.arrecadado < 0 || typeof r.arrecadadoDemonstracao !== 'boolean') throw new Error('Total estranho');
      if (r.arrecadadoDemonstracao && modo !== 'teste') { fechar(); return preparar(); }
      var era = modo; if (!r.arrecadadoDemonstracao && modo === 'teste') modo = A.aberto ? 'aberto' : 'fechado'; confia = true;
      var novo = era !== modo || r.arrecadado !== doPix || !carregou || falhou; doPix = r.arrecadado; carregou = true; falhou = false;
      if (novo) MDA.base.emitir('meta:mudou'); return preparar();
    }).catch(function () { if (!carregou && !falhou) { falhou = true; MDA.base.emitir('meta:mudou'); } return preparar(); });
  }
  return {
    dados: D,
    get modo() { return modo; },
    /* true enquanto o total do Pix não puder ser mostrado com certeza */
    get totalIncerto() { return falhou; },
    metaLocal: preparar,
    /* Todo mundo do mural: os nomes escritos em data/meta.js e os de quem apoiou e quis aparecer, vindos do servidor.
       completo = false quando o servidor não respondeu e pode faltar gente. */
    apoiadores: function () {
      var daqui = D.apoiadores.slice(); if (!api) return Promise.resolve({ nomes: daqui, completo: true });
      return atualizar().then(function () {
        if (!confia) return { nomes: daqui, completo: !falhou };
        return pedir('/apoiadores').then(function (l) { if (!Array.isArray(l)) throw new Error('Mural estranho'); return { nomes: daqui.concat(l.filter(function (x) { return x && typeof x.nome === 'string'; })), completo: true }; });
      }).catch(function () { return { nomes: daqui, completo: false }; });
    },
    /* Entra no mural com o nome escrito ou, sem nome, como "Anônimo". Vale quando o Pix cai.
       O servidor verifica o nome: se for impróprio, a pessoa aparece como "Anônimo". */
    pedirMural: function (id, nome) { return pedir('/apoios/' + id + '/mural', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(nome === null ? { anonimo: true } : { nome: nome }) }).then(function (r) { return r.mural; }); },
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
