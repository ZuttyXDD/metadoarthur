/* ==========================================================================
   Arthur — estações
   Existe um só Arthur na página. Cada seção tem uma "estação" (.estacao) e ele
   pula para a que está mais visível. O canvas mora dentro da estação e rola
   junto com a página, sem tremer.

   <div class="estacao" data-estacao="nome" data-contexto="contexto de fala"
        data-modo="pe | sentado" data-balao="esq | dir | cima"></div>
   A altura dele vem da variável CSS --arthur da estação.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.estacoes = (function () {
  'use strict';
  var B = MDA.base, N = MDA.nucleo, voz = MDA.voz, dlg = MDA.dialogos, clamp = N.clamp;
  var UN_ALT = 440, UN_LARG = 560;      // medidas do quadro, em unidades do rig
  var rig = new MDA.Rig(MDA.arthurDados.ficha), eu = new MDA.Cerebro();
  var lista = [], ativa = null, proxima = null, estado = 'fora', rel = 0, alvos = [], balao, contexto = null, rolY = window.scrollY, rolVel = 0;
  var ganchos = {};                                                 // ganchos[nome] = { aoChegar, aoSair }

  /* ------------------------------------------------------------ montagem */
  function montar(el) {
    var c = document.createElement('canvas'); c.className = 'estacao__tela'; c.setAttribute('aria-hidden', 'true');
    var b = document.createElement('button'); b.type = 'button'; b.className = 'estacao__toque'; b.setAttribute('aria-label', 'Cutucar o Arthur');
    el.appendChild(c); el.appendChild(b);
    var e = { el: el, nome: el.getAttribute('data-estacao'), contexto: el.getAttribute('data-contexto'), modo: el.getAttribute('data-modo') || 'pe', c: c, x: c.getContext('2d'), b: b, a: 0, dpr: 0, limpo: true };
    e.chao = e.modo === 'sentado' ? 112 : 26; e.total = e.chao + 674;
    b.addEventListener('pointerenter', function (ev) { if (ev.pointerType !== 'touch') { eu.hoverAlvo = 1; if (eu.expr === 'sorriso') eu.sentir('feliz', 1.2); } });
    b.addEventListener('pointerleave', function () { eu.hoverAlvo = 0; });
    b.addEventListener('click', cutucar);
    return e;
  }
  function medir(e) {
    var a = parseFloat(getComputedStyle(e.el).getPropertyValue('--arthur')) || e.el.clientHeight || 300, d = Math.min(window.devicePixelRatio || 1, 2);
    if (a === e.a && d === e.dpr) return;
    e.a = a; e.dpr = d; e.esc = a / UN_ALT;
    var w = Math.round(UN_LARG * e.esc), h = Math.round(e.total * e.esc);
    e.w = w; e.h = h; e.c.width = Math.round(w * d); e.c.height = Math.round(h * d);
    e.c.style.width = w + 'px'; e.c.style.height = h + 'px'; e.c.style.bottom = -e.chao * e.esc + 'px'; e.c.style.marginLeft = -w / 2 + 'px';
    e.limpo = true;
  }

  function cutucar() {
    if (estado !== 'aqui') return;
    var id = dlg.disparar('cutucar', true); B.emitir('arthur:cutucar', { id: id });
    if (eu.modoSentado) { eu.susto(1); return; }
    if (id === 'surprise') { eu.susto(1.5); if (!B.pref.reduzir) eu.impulso(560); }
    else if (id === 'tickle') eu.susto(.6);
    else if (id === 'dance' && !B.pref.reduzir) eu.impulso(420);
  }

  /* -------------------------------------------------------------- balão */
  function montarBalao() {
    balao = document.createElement('div'); balao.className = 'balao'; balao.innerHTML = '<p class="balao__texto" aria-hidden="true"></p><p class="so-leitor" role="status"></p>';
    balao.txt = balao.children[0]; balao.sr = balao.children[1]; balao.spans = [];
  }
  function abrirBalao(d) {
    if (!ativa) return;
    if (balao.parentNode !== ativa.el) ativa.el.appendChild(balao);
    balao.txt.textContent = ''; balao.spans = d.palavras.map(function (p, i) {
      if (i) balao.txt.appendChild(document.createTextNode(' '));
      var s = document.createElement('span'); s.textContent = p[0]; s.ini = p[1]; s.fim = p[2]; balao.txt.appendChild(s); return s;
    });
    balao.sr.textContent = 'Arthur diz: ' + d.texto;
    clearTimeout(balao.some); balao.classList.remove('sai'); void balao.offsetWidth; balao.classList.add('aberto');
    ajustarBalao();
  }
  /* mantém o balão inteiro dentro da tela em qualquer largura */
  function ajustarBalao() {
    if (!ativa) return;
    var r = ativa.el.getBoundingClientRect(), c = r.left + r.width / 2, meio = balao.offsetWidth / 2, m = 12, larg = document.documentElement.clientWidth, dx = 0;
    if (c - meio < m) dx = m - (c - meio); else if (c + meio > larg - m) dx = larg - m - (c + meio);
    var tx = innerWidth > 760 && innerWidth / innerHeight >= .82 && ativa.el.parentNode.querySelector('.inicio__texto > p');
    if (tx) { var g = document.createRange(); g.selectNodeContents(tx); dx = Math.max(dx, g.getBoundingClientRect().right + 12 - (c - meio)); }   // na abertura, não cobre o texto ao lado
    dx = clamp(dx, -(meio - 26), meio - 26);                          // o bico continua apontando para ele
    balao.style.setProperty('--dx', Math.round(dx) + 'px');
  }
  function fecharBalao(ja) {
    clearTimeout(balao.some);
    balao.some = setTimeout(function () { balao.classList.add('sai'); balao.classList.remove('aberto'); }, ja ? 0 : 1100);
  }
  B.ouvir('fala:inicio', function (d) {
    var i = dlg.info(d.id); abrirBalao(d);
    eu.sentir(i.expr || 'sorriso', d.dur + .5, i.fx);
    if (i.gesto && !eu.andando) eu.gesto(i.gesto, i.vezes || (i.gesto.indexOf('conversar') === 0 ? Math.max(1, Math.round(d.dur / 2)) : 1));
    if (i.expr === 'piscadela') setTimeout(function () { eu.piscadela(); }, d.dur * 700);
    if (i.olhar) { var el = B.$(i.olhar); if (el) { eu.olharPara(el, Math.min(1.7, d.dur * .55)); } }
  });
  B.ouvir('fala:fim', function (d) { fecharBalao(d.cortada); if (d.cortada) eu.pararGestos(); });

  /* --------------------------------------------- escolher a estação certa */
  function visivel(e) {
    if (!e.el.offsetParent && getComputedStyle(e.el).position !== 'fixed') return 0;
    var r = e.el.getBoundingClientRect(), a = e.a || 1, topo = r.bottom - a, v = Math.min(innerHeight, r.bottom) - Math.max(64, topo);
    var h = Math.min(innerWidth, r.right) - Math.max(0, r.left);
    return h < r.width * .4 ? 0 : clamp(v / a, 0, 1);
  }
  var tEscolha = 0;
  function escolher(dt) {
    tEscolha -= dt; if (tEscolha > 0) return; tEscolha = .12;
    var m = null, mv = .42; lista.forEach(function (e) { e.vis = visivel(e); if (e.vis > mv) { mv = e.vis; m = e; } });
    if (!m) { if (ativa && ativa.vis < .05 && voz.falando) voz.parar(); return; }
    if (m === ativa || m === proxima) return;
    if (ativa && ativa.vis > .3 && m.vis < ativa.vis + .22) return;
    trocar(m);
  }
  function trocar(e) {
    if (ganchos[ativa && ativa.nome] && ganchos[ativa.nome].aoSair) ganchos[ativa.nome].aoSair();
    if (voz.falando && ativa) voz.parar();
    proxima = e;
    if (!ativa || ativa.vis < .06) chegar(); else { estado = 'saindo'; rel = 0; }
  }
  function limpar(e) { if (e && !e.limpo) { e.x.setTransform(1, 0, 0, 1, 0, 0); e.x.clearRect(0, 0, e.c.width, e.c.height); e.limpo = true; } if (e) e.el.classList.remove('com-arthur'); }
  function chegar() {
    limpar(ativa); ativa = proxima; proxima = null; medir(ativa); contexto = ativa.contexto; ativa.el.classList.add('com-arthur');
    eu.modoSentado = eu.sentado = ativa.modo === 'sentado'; eu.andando = null; eu.yawAlvo = 0; eu.yaw.x = 0; eu.altura.x = eu.altura.v = 0; eu.gestos = []; eu.hoverAlvo = 0;
    var g = ganchos[ativa.nome]; if (g && g.aoChegar) g.aoChegar(eu, ativa);
    estado = B.pref.reduzir ? 'aqui' : 'chegando'; rel = 0;
    if (estado === 'aqui') pousou(); else { eu.sentir('feliz', 1.1); if (!eu.sentado) eu.gesto('comemorar', 1, .75); }
  }
  function pousou() {
    estado = 'aqui'; var g = ganchos[ativa.nome], esta = ativa;
    if (g && g.aoPousar && g.aoPousar(eu, ativa) === false) return;       // a estação cuida da fala sozinha
    setTimeout(function () { if (ativa === esta && estado === 'aqui') falarDaSecao(); }, 420);
  }
  var primeira = true;
  function falarDaSecao() {
    if (primeira) {
      primeira = false; var volta = B.ler('visita') === '1'; B.salvar('visita', '1');
      if (contexto === 'entrada') {
        dlg.disparar(volta ? 'retorno' : 'entrada');
        var esta = ativa; setTimeout(function () { if (ativa === esta && !voz.falando) dlg.disparar('apresentacao', true); }, 8200);
        return;
      }
    }
    if (contexto && contexto !== 'entrada') dlg.disparar(contexto);
  }

  /* --------------------------------------------------------- cada quadro */
  function deslocamento(dt) {
    rel += dt;
    if (estado === 'chegando') {
      var u = rel / .66, y;                                          // surge de trás da estação e pousa
      if (u < .56) y = N.lerp(-480, 78, N.EASES.out(u / .56)); else y = N.lerp(78, 0, N.EASES.in((u - .56) / .3));
      if (u >= .86) { y = 0; eu.estica.v -= 4.6; B.emitir('arthur:pousou'); pousou(); }
      eu.estica.x = clamp(1 + (u < .5 ? .08 * (1 - u * 2) : 0), 1, 1.1);
      return y;
    }
    if (estado === 'saindo') {
      var s = rel / .4; if (s >= 1) { chegar(); return -480; }
      return s < .32 ? N.lerp(0, 46, N.EASES.out(s / .32)) : N.lerp(46, -480, N.EASES.in((s - .32) / .68));
    }
    return 0;
  }

  function quadro(dt) {
    var ry = window.scrollY; rolVel += (((ry - rolY) / Math.max(dt, .001)) - rolVel) * (1 - Math.exp(-dt * 9)); rolY = ry;
    escolher(dt);
    if (!ativa) return;
    if (ativa.vis < .02 && estado === 'aqui') return;                // fora da tela: não gasta nada
    var e = ativa, x = e.x, y = deslocamento(dt); if (ativa !== e) { e = ativa; x = e.x; }
    var r = e.c.getBoundingClientRect(), esc = e.esc, cab = eu.cabPos || [0, -340];
    var q = eu.atualizar(dt, { cabeca: { x: r.left + r.width / 2 + cab[0] * esc, y: r.bottom - (e.chao - cab[1]) * esc }, escala: esc, alvos: alvos, rolagem: rolVel });
    q.pose.oy = (q.pose.oy || 0) + y; rig.eq = eu.eq;
    var k = e.esc * e.dpr; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, e.c.width, e.c.height); e.limpo = false;
    x.setTransform(k, 0, 0, k, e.c.width / 2, e.c.height - e.chao * k);
    x.save();
    if (y < 0) { x.beginPath(); x.rect(-UN_LARG, -e.total, UN_LARG * 2, e.total + 7); x.clip(); }
    if (eu.sentado) x.translate(0, rig.b.leg_len[1] + rig.b.shoe_h - 4);              // sentado: o quadril fica na borda
    var J = rig.draw(x, q.pose, q.rosto, q.yaw, q.t, { sombra: y >= 0 && !eu.sentado, forcaSombra: .26, corSombra: '#1C1236', fxK: q.fxK });
    x.restore();
    eu.cabPos = [J.head[0], J.head[1] - q.pose.oy]; eu.J = J;
    /* legenda: marca a palavra que está sendo dita */
    var f = voz.atual; if (f && balao.spans.length) for (var i = 0; i < balao.spans.length; i++) { var s = balao.spans[i], on = f.t >= s.ini - .03 && f.t < (balao.spans[i + 1] ? balao.spans[i + 1].ini : s.fim + .1); if (on !== s.on) { s.on = on; s.className = on ? 'dita' : ''; } }
  }

  /* ----------------------------------------------- reações aos elementos */
  function ligarElementos() {
    var ult = null, tNav = 0;
    document.addEventListener('pointerover', function (ev) {
      if (ev.pointerType === 'touch' || !ev.target.closest) return;
      var el = ev.target.closest('[data-arthur]'); if (el === ult) return; ult = el; if (!el || estado !== 'aqui') return;
      var tipo = el.getAttribute('data-arthur');
      eu.olharPara(el, 1.5);
      if (voz.falando) return;
      if (tipo === 'curioso') { eu.sentir('curioso', 1.5); if (performance.now() - tNav > 1500) { tNav = performance.now(); if (B.ponteiro.vel < 900 && dlg.desdeUltima > 12) dlg.disparar('curiosidade'); } }
      else if (tipo === 'feliz') { eu.sentir('feliz', 1.6); }
      else if (tipo === 'encantado') { eu.sentir('encantado', 1.6, ['brilho']); }
      else if (tipo === 'surpresa') { eu.sentir('surpresa', 1.1); eu.susto(.5); }
    });
    document.addEventListener('focusin', function (ev) { var el = ev.target.closest && ev.target.closest('[data-arthur]'); if (el && estado === 'aqui') eu.olharPara(el, 1.8); });
    B.ouvir('arthur:agito', function () { dlg.disparar('mouse'); });
    /* parado na página: puxa conversa, no máximo duas vezes */
    var mexeu = performance.now(); ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchmove'].forEach(function (n) { addEventListener(n, function () { mexeu = performance.now(); }, { passive: true }); });
    setInterval(function () {
      if (document.hidden || estado !== 'aqui') return;
      var a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) return;
      if (performance.now() - mexeu > 21000 && dlg.desdeUltima > 18) dlg.disparar('ocioso');
      else if (performance.now() - mexeu > 9000 && !voz.falando && !eu.gestos.length && !eu.andando && Math.random() < .22) eu.gesto(['olhar_ao_redor', 'cocar_cabeca', 'escutar', 'parado_animado'][Math.floor(Math.random() * 4)], 1);
    }, 1500);
  }
  function atualizarAlvos() {
    alvos = B.$$('[data-arthur-alvo]').filter(function (el) { var r = el.getBoundingClientRect(); return r.bottom > 40 && r.top < innerHeight - 40 && r.width; });
  }

  function iniciar() {
    lista = B.$$('.estacao').map(montar); if (!lista.length) return;
    montarBalao(); lista.forEach(medir); ligarElementos(); dlg.iniciar();
    setInterval(atualizarAlvos, 900); atualizarAlvos();
    addEventListener('resize', function () { lista.forEach(medir); if (balao.classList.contains('aberto')) ajustarBalao(); }, { passive: true });
    B.aCadaQuadro(quadro, 20);
  }

  return {
    iniciar: iniciar, arthur: eu, rig: rig, medir: function () { lista.forEach(medir); },
    gancho: function (nome, g) { ganchos[nome] = g; },
    get contexto() { return contexto; }, get ativa() { return ativa; }, get estado() { return estado; }, falarDaSecao: falarDaSecao
  };
})();
