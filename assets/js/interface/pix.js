/* ==========================================================================
   Tela do Pix: QR Code, copia e cola, espera, confirmação e vencimento.
   O QR Code é desenhado aqui, a partir do código que veio do servidor.
   "Pago" só aparece quando o servidor confirma com o Efí: a página nunca
   decide isso sozinha.

   No celular, abrir o app do banco pode fazer o navegador recarregar a página.
   Por isso o número do pedido fica guardado até fechar a aba, e a tela volta.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.pix = (function () {
  'use strict';
  var B = MDA.base, $ = B.$, S = MDA.servicos, CHAVE = 'mda:pix';
  var caixa = null, atual = null, relogio = 0, desde = 0, falhas = 0, voltaCopiar = 0;

  function guardar(id) { try { if (id) sessionStorage.setItem(CHAVE, S.modo + ':' + id); else sessionStorage.removeItem(CHAVE); } catch (e) { /* modo privado: segue sem guardar */ } }
  function guardado() { try { var v = (sessionStorage.getItem(CHAVE) || '').split(':'); return v[0] === S.modo && /^[a-z0-9]{24}$/.test(v[1] || '') ? v[1] : null; } catch (e) { return null; } }

  /* ----------------------------------------------------------- QR Code */
  var vindo = null;
  function preparar() {
    if (MDA.qrcode) return Promise.resolve(); if (vindo) return vindo;
    vindo = new Promise(function (ok, ruim) {
      var s = document.createElement('script'); s.src = B.raiz + 'assets/js/vendor/qrcode.min.js'; s.onload = ok; s.onerror = function () { vindo = null; ruim(new Error('QR Code')); }; document.head.appendChild(s);
    });
    vindo.catch(function () { /* quem desenha trata a falta */ }); return vindo;
  }
  function desenhar(texto) {
    var lugar = $('.pix__qr', caixa); lugar.textContent = ''; lugar.hidden = false; caixa.classList.remove('sem-qr');
    return preparar().then(function () {
      var g = MDA.qrcode(texto), n = g.length, d = '', y, x, i, NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
      for (y = 0; y < n; y++) for (x = 0; x < n; x = i) { i = x + 1; if (!g[y][x]) continue; while (i < n && g[y][i]) i++; d += 'M' + (x + 4) + ' ' + (y + 4) + 'h' + (i - x) + 'v1h-' + (i - x) + 'z'; }
      s.setAttribute('viewBox', '0 0 ' + (n + 8) + ' ' + (n + 8)); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); p.setAttribute('fill', '#2F1D50'); s.appendChild(p); lugar.appendChild(s);
    }).catch(function () { lugar.hidden = true; caixa.classList.add('sem-qr'); });      // sobra o copia e cola, que basta para pagar
  }

  /* -------------------------------------------------------------- telas */
  function dizer(t) { var e = $('#pix-situacao'); if (e.textContent !== t) e.textContent = t; }
  function mostrar(estado, titulo, quieto) {
    B.$$('[data-pix]', caixa).forEach(function (e) { e.hidden = e.getAttribute('data-pix') !== estado; });
    $('#pix-titulo').textContent = titulo; caixa.setAttribute('data-estado', estado);
    $('#form-apoio').hidden = true; $('.passos').hidden = true; $('.apoiar__intro-linha').hidden = true; caixa.hidden = false; B.emitir('pix:tela');
    if (quieto) return; var r = caixa.getBoundingClientRect();
    if (r.top < 92 || r.top > innerHeight * .4) caixa.scrollIntoView({ block: 'start', behavior: B.pref.reduzir ? 'auto' : 'smooth' });
    $('#pix-titulo').focus({ preventScroll: true });
  }
  function abrir(r, quieto) {
    atual = { id: r.id, valor: r.valor, codigo: r.copiaECola }; desde = Date.now(); falhas = 0; guardar(r.id);
    $('#pix-codigo').value = r.copiaECola; copiado(false); var h = new Date(r.expira);
    $('.pix__prazo', caixa).textContent = isNaN(h) ? '' : 'Vale até ' + h.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.';
    dizer('Esperando o pagamento. Esta tela muda sozinha.'); desenhar(r.copiaECola); mostrar('aguardando', 'Pix de ' + B.reais(r.valor, true), quieto); B.emitir('pix:pronto'); agendar();
  }
  function pagou(valor, quieto) {
    var teste = S.modo === 'teste', id = atual && atual.id; parar(); guardar(null); atual = null;
    return S.atualizar().then(function (m) {
      if (atual && atual.id !== id) return;                                       // a pessoa já abriu outro
      var a = Math.max(0, m.arrecadado - valor), pintar = MDA.apoio.barras($('.pix__barras', caixa)); pintar(a, 0);
      $('.pix__valeu', caixa).textContent = teste ? B.reais(valor, true) + ' entraram no total de teste, sem dinheiro de verdade.' : B.reais(valor, true) + ' entraram na meta. Obrigado por ajudar!';
      $('.pix__total', caixa).textContent = S.totalIncerto ? '' : 'Agora são ' + B.reais(m.arrecadado, true) + ' de ' + B.reais(m.valor, true) + '.';
      mostrar('pago', teste ? 'Pix de teste confirmado' : 'O Pix caiu!', quieto); setTimeout(function () { pintar(a, valor); }, 260);
      B.emitir('pix:pago'); var E = MDA.estacoes; if (E.estado === 'aqui' && !B.pref.reduzir) E.arthur.impulso(560); MDA.dialogos.disparar('pagou', true);
    });
  }
  function venceu() { parar(); guardar(null); atual = null; mostrar('expirado', 'Este Pix venceu'); B.emitir('pix:venceu'); }
  function voltar() {
    parar(); guardar(null); atual = null; caixa.hidden = true; $('#form-apoio').hidden = false; $('.passos').hidden = false; $('.apoiar__intro-linha').hidden = false; B.emitir('pix:tela');
    var i = $('#form-apoio input:checked') || $('#valor-livre'); i.focus({ preventScroll: true }); $('#apoiar').scrollIntoView({ block: 'start', behavior: B.pref.reduzir ? 'auto' : 'smooth' });
  }

  /* ------------------------------------------------- espera a confirmação */
  function parar() { clearTimeout(relogio); relogio = 0; }
  function agendar() { parar(); if (!atual || document.hidden) return; var s = (Date.now() - desde) / 1000; relogio = setTimeout(olhar, s < 180 ? 5000 : s < 600 ? 10000 : 20000); }
  function olhar() {
    parar(); if (!atual) return; var id = atual.id;
    S.apoio(id).then(function (r) {
      if (!atual || atual.id !== id) return; falhas = 0;
      if (r.situacao === 'pago') { pagou(r.valor); return; } if (r.situacao === 'expirado') { venceu(); return; }
      dizer('Esperando o pagamento. Esta tela muda sozinha.'); agendar();
    }).catch(function () {
      if (!atual || atual.id !== id) return; if (++falhas > 1) dizer('Sem conexão com o servidor agora. O código continua valendo, e a tela tenta de novo sozinha.'); agendar();
    });
  }

  /* ------------------------------------------------------------- copiar */
  function copiado(sim) { clearTimeout(voltaCopiar); $('#pix-copiar').textContent = sim ? 'Código copiado' : 'Copiar código'; if (sim) voltaCopiar = setTimeout(copiado, 3000, false); }
  function copiar() {
    var c = $('#pix-codigo'), velho = function () { c.focus(); c.select(); c.setSelectionRange(0, c.value.length); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* fica selecionado para copiar à mão */ } if (ok) copiado(true); else dizer('O navegador não deixou copiar. O código está selecionado: copie por ele.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(c.value).then(function () { copiado(true); }, velho); else velho();
  }

  function iniciar() {
    caixa = $('#pix'); if (!caixa || S.modo === 'fechado') return;
    $('#pix-copiar').addEventListener('click', copiar); $('#pix-codigo').addEventListener('focus', function () { this.select(); });
    B.$$('[data-pix-voltar]', caixa).forEach(function (b) { b.addEventListener('click', voltar); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) parar(); else if (atual) olhar(); });   // voltou do app do banco: confere na hora
    var id = guardado(); if (!id) return;
    S.apoio(id).then(function (r) {
      if (atual) return;
      if (r.situacao === 'aguardando' && r.copiaECola) abrir(Object.assign({ id: id }, r), true); else if (r.situacao === 'pago') pagou(r.valor, true); else guardar(null);
    }).catch(function (e) { if (e && e.status === 404) guardar(null); });
  }
  return { iniciar: iniciar, preparar: preparar, abrir: abrir, get aberto() { return !!atual; } };
})();
