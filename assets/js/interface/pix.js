/* ==========================================================================
   Tela do Pix: QR Code, copia e cola, espera, confirmação e vencimento.
   O QR Code é desenhado aqui, a partir do código que veio do servidor.
   "Pago" só aparece quando o servidor confirma com o Efí: a página nunca
   decide isso sozinha.

   No celular, abrir o app do banco pode fazer o navegador recarregar a página.
   Por isso o número do pedido fica guardado até fechar a aba, e a tela volta.

   O pedido para entrar no mural aparece antes e depois do pagamento: quem paga
   e não volta para cá também consegue entrar.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.pix = (function () {
  'use strict';
  var B = MDA.base, $ = B.$, S = MDA.servicos, CHAVE = 'mda:pix';
  var caixa = null, atual = null, relogio = 0, desde = 0, falhas = 0, voltaCopiar = 0, feito = null, pedido = null;                 // feito = Pix já pago nesta tela; pedido = nome enviado para o mural

  function guardar(id, visto) { try { if (id) sessionStorage.setItem(CHAVE, S.modo + ':' + id + (visto ? ':visto' : '')); else sessionStorage.removeItem(CHAVE); } catch (e) { /* modo privado: segue sem guardar */ } }
  function guardado() { try { var v = (sessionStorage.getItem(CHAVE) || '').split(':'); return v[0] === S.modo && /^[a-z0-9]{24}$/.test(v[1] || '') ? { id: v[1], visto: v[2] === 'visto' } : null; } catch (e) { return null; } }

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
    $('#form-apoio').hidden = true; $('.passos').hidden = true; $('.apoiar__intro-linha').hidden = true; caixa.hidden = false; mural(estado); B.emitir('pix:tela');
    if (quieto) return; var r = caixa.getBoundingClientRect();
    if (r.top < 92 || r.top > innerHeight * .4) caixa.scrollIntoView({ block: 'start', behavior: B.pref.reduzir ? 'auto' : 'smooth' });
    $('#pix-titulo').focus({ preventScroll: true });
  }
  function abrir(r, quieto) {
    feito = null; pedido = r.mural || null; atual = { id: r.id, valor: r.valor, codigo: r.copiaECola }; desde = Date.now(); falhas = 0; guardar(r.id);
    $('#pix-codigo').value = r.copiaECola; copiado(false); var h = new Date(r.expira);
    $('.pix__prazo', caixa).textContent = isNaN(h) ? '' : 'Vale até ' + h.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.';
    dizer('Esperando o pagamento. Esta tela muda sozinha.'); desenhar(r.copiaECola); mostrar('aguardando', 'Pix de ' + B.reais(r.valor, true), quieto); B.emitir('pix:pronto'); agendar();
  }
  function pagou(id, r, quieto, visto) {
    var valor = r.valor, teste = S.modo === 'teste'; parar(); guardar(id, true); atual = null; feito = id; if (r.mural) pedido = Object.assign({ escolha: pedido && pedido.escolha }, r.mural);
    return S.atualizar().then(function (m) {
      if (atual || feito !== id) return;                                          // a pessoa já saiu desta tela
      var a = Math.max(0, m.arrecadado - valor), pintar = MDA.apoio.barras($('.pix__barras', caixa)); pintar(a, 0);
      $('.pix__valeu', caixa).textContent = teste ? B.reais(valor, true) + ' entraram no total de teste, sem dinheiro de verdade.' : B.reais(valor, true) + ' entraram na meta. Obrigado por ajudar!';
      $('.pix__total', caixa).textContent = S.totalIncerto ? '' : 'Agora são ' + B.reais(m.arrecadado, true) + ' de ' + B.reais(m.valor, true) + '.';
      mostrar('pago', teste ? 'Pix de teste confirmado' : 'O Pix caiu!', quieto); setTimeout(function () { pintar(a, valor); }, 260);
      if (visto) return; B.emitir('pix:pago'); var E = MDA.estacoes; if (E.estado === 'aqui' && !B.pref.reduzir) E.arthur.impulso(560); MDA.dialogos.disparar('pagou', true);
    });
  }
  function venceu() { parar(); guardar(null); atual = pedido = null; mostrar('expirado', 'Este Pix venceu'); B.emitir('pix:venceu'); }
  function voltar() {
    parar(); guardar(null); atual = feito = pedido = null; $('#mural-nome').value = ''; caixa.hidden = true; $('#form-apoio').hidden = false; $('.passos').hidden = false; $('.apoiar__intro-linha').hidden = false; B.emitir('pix:tela');
    var i = $('#form-apoio input:checked') || $('#valor-livre'); i.focus({ preventScroll: true }); $('#apoiar').scrollIntoView({ block: 'start', behavior: B.pref.reduzir ? 'auto' : 'smooth' });
  }

  /* ------------------------------------------------- espera a confirmação */
  function parar() { clearTimeout(relogio); relogio = 0; }
  function agendar() { parar(); if (!atual || document.hidden) return; var s = (Date.now() - desde) / 1000; relogio = setTimeout(olhar, s < 180 ? 5000 : s < 600 ? 10000 : 20000); }
  function olhar() {
    parar(); if (!atual) return; var id = atual.id;
    S.apoio(id).then(function (r) {
      if (!atual || atual.id !== id) return; falhas = 0;
      if (r.situacao === 'pago') { pagou(id, r); return; } if (r.situacao === 'expirado') { venceu(); return; }
      dizer('Esperando o pagamento. Esta tela muda sozinha.'); agendar();
    }).catch(function () {
      if (!atual || atual.id !== id) return; if (++falhas > 1) dizer('Sem conexão com o servidor agora. O código continua valendo, e a tela tenta de novo sozinha.'); agendar();
    });
  }

  /* -------------------------------------------------------------- mural */
  function mural(estado) {
    var f = $('#pix-mural'), p = $('#mural-pedido'), pago = estado === 'pago', serve = pago || estado === 'aguardando'; f.hidden = !serve || !!pedido; p.hidden = !serve || !pedido;
    $('#mural-ajuda').textContent = (pago ? '' : 'Dá para escrever agora, antes de ir para o banco. ') + 'O nome fica público no site, e o valor não aparece. Use só o primeiro nome ou um apelido. Nome impróprio vira Anônimo.';
    if (!pedido) return; if (pago) { guardar(null); B.emitir('mural:mudou'); }                // pagou e já pediu: não precisa voltar a esta tela
    var anon = pedido.nome === 'Anônimo', escolha = pedido.escolha, t = pago ? (anon ? 'Pronto! Você já está no mural como Anônimo.' : 'Pronto, ' + pedido.nome + '! Seu nome já está no mural.') : (anon ? 'Combinado! Quando o Pix cair, você aparece no mural como Anônimo.' : 'Combinado, ' + pedido.nome + '! Quando o Pix cair, seu nome aparece no mural.');
    if (anon && !escolha) t += pedido.aparece === 'verificando' ? ' O nome que você escreveu ainda está sendo verificado, e troca sozinho em alguns minutos.' : ' O nome que você escreveu não passou na verificação automática.';
    p.textContent = t; if (pago) { var a = document.createElement('a'); a.href = '#apoiadores'; a.textContent = 'Ver o mural'; p.appendChild(document.createTextNode(' ')); p.appendChild(a); }
  }
  function enviar(nome) {
    var er = $('#mural-erro'), c = $('#mural-nome'), bs = B.$$('#pix-mural button'), id = atual ? atual.id : feito; if (!id || bs[0].disabled) return;
    function falha(t) { er.textContent = t; c.setAttribute('aria-invalid', t ? 'true' : 'false'); if (t) c.focus(); }
    if (nome !== null) { var n = Array.from(nome).length; if (n < 2 || n > 24) { falha('Escreva de 2 a 24 letras.'); B.emitir('apoio:erro'); return; } }
    falha(''); bs.forEach(function (b) { b.disabled = true; });
    S.pedirMural(id, nome).then(function (m) {
      if ((atual ? atual.id : feito) !== id) return; pedido = m; pedido.escolha = nome === null; mural(caixa.getAttribute('data-estado')); B.emitir('mural:pediu');
    }).catch(function (e) {
      falha(e && e.situacao === 'nome_invalido' ? 'Use só letras, números e emoji, sem link nem arroba.' : e && e.situacao === 'muitos_pedidos' ? 'Foram muitas tentativas. Espere um minuto.' : 'Não deu para guardar o nome agora. Tente de novo em instantes.');
    }).then(function () { bs.forEach(function (b) { b.disabled = false; }); });
  }

  /* ------------------------------------------------------------- copiar */
  function copiado(sim) { clearTimeout(voltaCopiar); $('#pix-copiar').textContent = sim ? 'Código copiado' : 'Copiar código'; if (sim) voltaCopiar = setTimeout(copiado, 3000, false); }
  function copiar() {
    var c = $('#pix-codigo'), velho = function () { c.focus(); c.select(); c.setSelectionRange(0, c.value.length); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* fica selecionado para copiar à mão */ } if (ok) copiado(true); else dizer('O navegador não deixou copiar. O código está selecionado: copie por ele.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(c.value).then(function () { copiado(true); }, velho); else velho();
  }

  function iniciar() {
    caixa = $('#pix'); if (!caixa || S.modo === 'fechado') return;
    $('#pix-mural').addEventListener('submit', function (e) { e.preventDefault(); enviar($('#mural-nome').value.replace(/\s+/g, ' ').trim()); }); $('#mural-anonimo').addEventListener('click', function () { enviar(null); }); $('#pix-copiar').addEventListener('click', copiar); $('#pix-codigo').addEventListener('focus', function () { this.select(); });
    B.$$('[data-pix-voltar]', caixa).forEach(function (b) { b.addEventListener('click', voltar); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) parar(); else if (atual) olhar(); });   // voltou do app do banco: confere na hora
    var g = guardado(), id = g && g.id; if (!id) return;
    S.apoio(id).then(function (r) {
      if (atual || feito) return;
      if (r.situacao === 'aguardando' && r.copiaECola) abrir(Object.assign({ id: id }, r), true); else if (r.situacao === 'pago') pagou(id, r, true, g.visto); else guardar(null);
    }).catch(function (e) { if (e && e.status === 404) guardar(null); });
  }
  return { iniciar: iniciar, preparar: preparar, abrir: abrir, get aberto() { return !!atual; } };
})();
