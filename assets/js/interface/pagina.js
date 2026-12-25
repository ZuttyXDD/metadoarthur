/* ==========================================================================
   Interface comum: cabeçalho, menu, voz, entradas em sequência, divisas de
   barras entre as seções, luz que segue o ponteiro.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.pagina = (function () {
  'use strict';
  var B = MDA.base, $ = B.$, $$ = B.$$;

  function cabecalho() {
    var c = $('.cabecalho'), b = $('.abre-menu'), h = document.documentElement; if (!c) return;
    function ver() { c.classList.toggle('solido', scrollY > 30); } ver(); addEventListener('scroll', ver, { passive: true });
    function menu(abre) { h.classList.toggle('menu-aberto', abre); b.setAttribute('aria-expanded', abre ? 'true' : 'false'); b.setAttribute('aria-label', abre ? 'Fechar menu' : 'Abrir menu'); if (abre) { var a = $('.menu a'); setTimeout(function () { a.focus({ preventScroll: true }); }, 60); } }
    b.addEventListener('click', function () { menu(b.getAttribute('aria-expanded') !== 'true'); });
    $$('.menu a').forEach(function (a, i) { a.style.setProperty('--i', i); a.addEventListener('click', function () { menu(false); }); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && h.classList.contains('menu-aberto')) { menu(false); b.focus(); } });
    matchMedia('(min-width: 1061px)').addEventListener('change', function (m) { if (m.matches) menu(false); });
  }

  /* Botão "Ouvir o Arthur" (só a voz) e painel de som do topo (voz, música e efeitos) */
  function som() {
    var V = MDA.voz, S = MDA.sons, bs = $$('[data-som]'), abre = $('[data-abre-som]'), painel = $('.painel-som'), chaves = $$('[data-chave]', painel), tudo = $('[data-tudo]', painel);
    var ler = { voz: function () { return V.ligado; }, musica: function () { return S.musica; }, efeitos: function () { return S.efeitos; } };
    function mudar(q, on) { if (ler[q]() === on) return; if (q === 'voz') V.ligar(on, true); else if (q === 'musica') S.ligarMusica(on); else S.ligarEfeitos(on); }
    function algum() { return V.ligado || S.musica || S.efeitos; }
    /* espera = ligado, mas o navegador ainda segura o som até o primeiro toque */
    function pintar() {
      var on = V.ligado && !V.esperando, espera = V.esperando || S.esperando;
      bs.forEach(function (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.toggleAttribute('data-espera', V.esperando); $('[data-som-rotulo]', b).textContent = on ? 'Voz ligada' : 'Ouvir o Arthur'; });
      abre.toggleAttribute('data-mudo', !algum()); abre.toggleAttribute('data-espera', algum() && espera); abre.toggleAttribute('data-tocando', algum() && !espera);
      chaves.forEach(function (c) { c.setAttribute('aria-checked', ler[c.getAttribute('data-chave')]() ? 'true' : 'false'); }); tudo.textContent = algum() ? 'Desligar tudo' : 'Ligar tudo';
    }
    function abrir(sim) { painel.hidden = !sim; abre.setAttribute('aria-expanded', sim ? 'true' : 'false'); }
    bs.forEach(function (b) { b.addEventListener('click', function () { var on = !V.ligado || V.esperando; V.ligar(on, true); if (on) MDA.dialogos.disparar('som', true); else S.tocar('desligar'); }); });
    abre.addEventListener('click', function () { abrir(painel.hidden); });
    chaves.forEach(function (c) { c.addEventListener('click', function () { var q = c.getAttribute('data-chave'), on = !ler[q](); if (!on) S.tocar('desligar'); mudar(q, on); if (on) S.tocar('ligar'); if (q === 'voz' && on) MDA.dialogos.disparar('som', true); }); });
    tudo.addEventListener('click', function () { var on = !algum(); if (!on) S.tocar('desligar'); ['voz', 'musica', 'efeitos'].forEach(function (q) { mudar(q, on); }); if (on) { S.tocar('ligar'); MDA.dialogos.disparar('som', true); } });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && !painel.hidden) { abrir(false); abre.focus(); } });
    document.addEventListener('pointerdown', function (e) { if (!painel.hidden && !e.target.closest('.som-caixa')) abrir(false); });
    painel.parentNode.addEventListener('focusout', function (e) { if (e.relatedTarget && !painel.parentNode.contains(e.relatedTarget)) abrir(false); });
    B.ouvir('som:mudou', pintar); B.ouvir('sons:mudou', pintar); pintar();
    B.ouvir('som:toque', function () { MDA.dialogos.disparar('som', true); });
  }

  function entradas() {
    $$('.surge').forEach(function (g) { Array.prototype.forEach.call(g.children, function (f, i) { f.style.setProperty('--i', Math.min(i, 8)); }); });
    $$('.linhas').forEach(function (g) { $$(':scope > span', g).forEach(function (f, i) { f.style.setProperty('--i', i); }); });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -9% 0px', threshold: .08 });
    $$('.surge, .linhas').forEach(function (g) { io.observe(g); });
  }

  /* Divisa: as barras da próxima seção sobem conforme a página rola, como um
     equalizador, e reagem à voz do Arthur. */
  function divisas() {
    var lista = $$('.divisa').map(function (el) {
      var n = innerWidth < 700 ? 15 : 30, f = document.createDocumentFragment(), bs = [];
      for (var i = 0; i < n; i++) { var b = document.createElement('i'); f.appendChild(b); bs.push({ el: b, y: B.M(1), i: i, s: (Math.sin(i * 2.37) + Math.sin(i * 5.1 + 1)) / 2, a: null }); }
      el.appendChild(f); return { el: el, bs: bs, vis: false };
    });
    if (!lista.length) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { lista.forEach(function (d) { if (d.el === e.target) d.vis = e.isIntersecting; }); }); }, { rootMargin: '30px' });
    lista.forEach(function (d) { io.observe(d.el); });
    var bd = [0, 0, 0, 0, 0, 0];
    B.aCadaQuadro(function (dt, t) {
      var lidas = false;
      lista.forEach(function (d) {
        if (!d.vis) return; if (!lidas) { MDA.voz.bandas(bd); lidas = true; }
        var r = d.el.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight * .62))), n = d.bs.length;
        d.bs.forEach(function (b) {
          var onda = p * 1.35 - Math.abs(b.i / (n - 1) - .5) * .5, e = Math.max(0, Math.min(1, onda)); e = e * e * (3 - 2 * e);
          var alvo = 1 - e * (.62 + b.s * .24) - (B.pref.reduzir ? 0 : Math.sin(t * 1.3 + b.i * .7) * .025 * e + bd[b.i % 6] * .2 * e);
          if (B.pref.reduzir) b.y.x = 1 - (.62 + b.s * .24); else B.mola(b.y, alvo, 9, .72, dt);
          var y = Math.round(b.y.x * 1000) / 10; if (y !== b.a) { b.a = y; b.el.style.setProperty('--y', y + '%'); }
        });
      });
    }, 5);
  }

  function luz() {
    $$('[data-luz]').forEach(function (sec) {
      var l = document.createElement('div'); l.className = 'luz'; l.setAttribute('aria-hidden', 'true'); sec.insertBefore(l, sec.firstChild);
      var x = B.M(0), y = B.M(0), on = false;
      sec.addEventListener('pointerenter', function (e) { if (e.pointerType === 'touch') return; on = true; var r = sec.getBoundingClientRect(); x.x = e.clientX - r.left; y.x = e.clientY - r.top; l.classList.add('acesa'); });
      sec.addEventListener('pointerleave', function () { on = false; l.classList.remove('acesa'); });
      B.aCadaQuadro(function (dt) { if (!on || B.pref.reduzir) return; var r = sec.getBoundingClientRect(); B.mola(x, B.ponteiro.x - r.left, 6, 1, dt); B.mola(y, B.ponteiro.y - r.top, 6, 1, dt); l.style.transform = 'translate(' + x.x.toFixed(1) + 'px,' + y.x.toFixed(1) + 'px)'; }, 6);
    });
  }

  /* preenche textos marcados com data-campo a partir dos dados */
  function campos() {
    var m = MDA.servicos.metaLocal(), D = MDA.servicos.dados, v = {
      ano: m.ano, nome: m.nome, descricao: m.descricao, valor: B.reais(m.valor, true), arrecadado: B.reais(m.arrecadado, true), falta: B.reais(m.falta, true), porcento: m.porcento + '%',
      porBarra: B.reais(m.porBarra, true), acesas: Math.floor(m.arrecadado / m.porBarra), barras: m.barras
    };
    $$('[data-campo]').forEach(function (el) { var k = el.getAttribute('data-campo'); if (v[k] !== undefined) el.textContent = v[k]; });
    $$('[data-demonstracao]').forEach(function (el) { el.hidden = !m.arrecadadoDemonstracao; });
    $$('[data-acesas]').forEach(function (el) {
      if (v.acesas <= 0) { el.textContent = m.arrecadado > 0 ? 'A primeira de ' + m.barras + ' já começou a acender' : 'São ' + m.barras + ' no total, e a primeira ainda vai acender'; return; }
      var s = document.createElement('strong'); s.textContent = Math.min(v.acesas, m.barras) + ' de ' + m.barras; el.textContent = v.acesas > 1 ? 'Já são ' : 'Já é ';
      el.appendChild(s); el.appendChild(document.createTextNode((v.acesas > 1 ? ' acesas' : ' acesa') + (m.arrecadadoDemonstracao ? ', como demonstração' : '')));
    });
    /* trechos que mudam conforme os apoios estão fechados, abertos ou em teste */
    var modo = MDA.servicos.modo; $$('[data-se]').forEach(function (el) { var q = el.getAttribute('data-se'); el.hidden = !(q === modo || (q === 'aberto' && modo === 'teste')); });
    $$('[data-total-incerto]').forEach(function (el) { el.hidden = !MDA.servicos.totalIncerto; });
    var mail = D.contato && D.contato.email;
    $$('[data-contato]').forEach(function (el) {
      el.textContent = ''; if (mail) { var a = document.createElement('a'); a.href = 'mailto:' + mail; a.textContent = mail; el.appendChild(a); } else el.textContent = 'O contato ainda não foi publicado.';
    });
    return m;
  }
  /* faixa fixa no modo de teste, para ninguém confundir com pagamento de verdade */
  function faixa() { if (MDA.servicos.modo !== 'teste' || !$('#pix')) return; var p = document.createElement('p'); p.className = 'faixa-teste'; p.textContent = 'Modo de teste, sem dinheiro de verdade'; $('main').appendChild(p); function ver() { p.hidden = MDA.servicos.modo !== 'teste' || !$('#pix').hidden; } B.ouvir('meta:mudou', ver); B.ouvir('pix:tela', ver); }   // a tela do Pix tem o próprio aviso
  function iniciar() { campos(); B.ouvir('meta:mudou', campos); faixa(); cabecalho(); som(); entradas(); divisas(); luz(); }
  return { iniciar: iniciar };
})();
