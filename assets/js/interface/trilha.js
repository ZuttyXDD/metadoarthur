/* ==========================================================================
   Trilha: a barra de progresso.
   São 46 barrinhas com física de mola. O Arthur entra pelo começo, anda até a
   porcentagem atual e as barrinhas acendem debaixo dos pés dele. Passar o
   mouse ou o dedo faz cócegas; quando ele fala, elas viram equalizador.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.trilha = (function () {
  'use strict';
  var B = MDA.base, N = MDA.nucleo, SOBRA = 60;
  function iniciar() {
    var raiz = B.$('.trilha'); if (!raiz) return;
    var barra = B.$('#barra'), cv = B.$('canvas', barra), x = cv.getContext('2d'), placa = B.$('.placa'), est = B.$('.estacao', raiz), m = MDA.servicos.metaLocal();
    var n = m.barras, bs = [], W = 0, H = 0, d = 1, i, feito = false, pos = 0, fim = 0, andar = null, vis = false, cocega = 0, bd = [0, 0, 0, 0, 0, 0], quieto = 0, posA = -1, yA = B.M(0), entrou = false, parou = 0;   // parou = fração até onde ele já andou
    for (i = 0; i < n; i++) bs.push({ h: B.M(0), luz: 0, on: false });
    var total = 0;                                                               // barrinhas acesas, com fração
    function contar() {
      var c = MDA.dialogos.contextos.progresso; m = MDA.servicos.metaLocal(); total = m.arrecadado / m.porBarra; fim = Math.max(0, m.fracao) * W; quieto = 0;
      barra.setAttribute('aria-valuenow', m.porcento); barra.setAttribute('aria-valuetext', m.porcento + '%: ' + B.reais(m.arrecadado, true) + ' de ' + B.reais(m.valor, true) + (m.arrecadadoDemonstracao ? ', valor de demonstração' : ''));
      c.falas = m.arrecadado > 0 ? ['progress', 'progress_2'] : ['progress_2']; c.saco = [];   // sem avanço ainda, ele não diz que avançou
    }
    contar();
    /* entrou dinheiro com a página aberta: ele anda o pedaço que falta (agora, ou quando voltar à trilha) */
    B.ouvir('meta:mudou', function () {
      contar(); if (!feito || !W) return; if (B.pref.reduzir || fim - pos < 12) { pos = fim; parou = m.fracao; return; }
      feito = false; var E = MDA.estacoes; if (E.ativa && E.ativa.nome === 'progresso' && E.estado === 'aqui') partir(true);
    });

    function medir() {
      var r = barra.getBoundingClientRect(); W = r.width; H = r.height; d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * d); cv.height = Math.round((H + SOBRA) * d);
      fim = Math.max(0, m.fracao) * W; if (feito || !andar) pos = feito ? fim : Math.min(parou, m.fracao) * W; quieto = 0;
    }
    function altura(px) { var u = px / W * n; return H * (.66 + .15 * Math.sin(u * .34 + .5) + .07 * Math.sin(u * .87)); }
    function cor(l, u) { return l > .01 ? N.mix('#E3D9F7', N.mix('#8E7BC8', '#4B3278', Math.min(1, Math.round(u * 24) / 24)), Math.round(l * 16) / 16) : '#E3D9F7'; }

    B.aCadaQuadro(function (dt, t) {
      if (!vis || !W) return;
      var E = MDA.estacoes, aqui = E.ativa && E.ativa.nome === 'progresso', eu = E.arthur, passo = W / n, i, falando = MDA.voz.falando;
      if (andar) {
        pos += andar.v * dt;
        if (pos >= fim) { pos = fim; andar = null; feito = true; parou = m.fracao; B.emitir('trilha:chegou'); eu.andando = null; eu.pes = 1; eu.yawAlvo = 0; eu.sentir('encantado', 2.2, ['brilho']); if (!B.pref.reduzir) eu.gesto('comemorar', 2); setTimeout(function () { if (E.ativa && E.ativa.nome === 'progresso' && !MDA.voz.falando) MDA.dialogos.disparar('progresso', true); }, 1300); }
      }
      if (falando && aqui) MDA.voz.bandas(bd); else for (i = 0; i < 6; i++) bd[i] = 0;
      var acesas = feito ? total : pos / passo, p = B.ponteiro, r = null, mexe = false;
      if (p.dentro && performance.now() - p.quando < 120) { r = barra.getBoundingClientRect(); mexe = p.y > r.top - 24 && p.y < r.bottom + 14 && p.x > r.left - 10 && p.x < r.right + 10 && p.vel > 60; }
      if (mexe) { cocega += Math.min(p.vel, 2600) / 2600 * dt * 2.1; if (cocega > 1) { cocega = -2; if (aqui && feito) MDA.dialogos.disparar('cocegas', true); } } else cocega += (0 - cocega) * dt * .7;
      var esc = E.ativa && aqui ? E.ativa.esc : .5, pe = 46 * esc, soma = 0, qt = 0, energia = 0;
      for (i = 0; i < n; i++) {
        var b = bs[i], c = (i + .5) * passo, alvo = entrou ? altura(c) : 6;
        if (aqui && Math.abs(c - pos) < pe) alvo -= Math.min(9, H * .07);                      // o peso do Arthur afunda a barrinha
        else if (falando && aqui) alvo += bd[i % 6] * H * .22;
        if (mexe) { var k = (c - (p.x - r.left)) / (passo * 2.6); b.h.v += Math.exp(-k * k) * Math.min(p.vel, 1800) * dt * 6.5 * (Math.abs(c - pos) < pe && aqui ? .12 : 1); }
        var on = i < Math.floor(acesas + .0001); if (on && !b.on && !B.pref.reduzir) { b.h.v += H * 2.1; if (andar && aqui) B.emitir('trilha:acendeu', { i: i, de: Math.max(6, total) }); } b.on = on;
        b.luz += ((on ? 1 : i < acesas ? acesas - i : 0) - b.luz) * (1 - Math.exp(-dt * 12));
        if (B.pref.reduzir) { b.h.x = alvo; b.h.v = 0; } else B.mola(b.h, alvo, 13, .34, dt);
        b.h.x = Math.max(4, Math.min(H + SOBRA - 4, b.h.x)); energia += Math.abs(b.h.v);
        if (Math.abs(c - pos) < pe) { soma += b.h.x; qt++; }
      }
      var chao = qt ? soma / qt : altura(pos); B.mola(yA, chao, 26, 1, dt); if (B.pref.reduzir) yA.x = chao;
      var esq = Math.max(est.offsetWidth * .32, Math.min(W - est.offsetWidth * .32, pos));      // não deixa ele sair da tela no 0% e no 100%
      est.style.transform = 'translate(' + (esq - est.offsetWidth / 2).toFixed(1) + 'px,' + (-yA.x).toFixed(1) + 'px)';
      var pw = placa.offsetWidth, lado = esq + pe * 2.9 + pw < W ? esq + pe * 2.9 : esq - pe * 2.9 - pw;
      placa.style.transform = 'translate(' + lado.toFixed(1) + 'px,' + (-H * .98 - 14).toFixed(1) + 'px)';
      var q = Math.floor(acesas / n * 100 + .0001); if (feito) q = m.porcento; if (q !== posA) { posA = q; placa.textContent = q + '%'; }
      if (energia < .4 && !falando && !andar) { if (++quieto > 24) return; } else quieto = 0;                     // tudo parado: não redesenha
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H + SOBRA); var lb = passo * .68, base = H + SOBRA;
      for (i = 0; i < n; i++) {
        var h = bs[i].h.x, x0 = i * passo + (passo - lb) / 2, rr = Math.min(lb / 2, 9);
        x.fillStyle = cor(bs[i].luz, i / Math.max(1, total)); x.beginPath(); x.moveTo(x0, base); x.lineTo(x0, base - h + rr); x.arcTo(x0, base - h, x0 + rr, base - h, rr); x.lineTo(x0 + lb - rr, base - h); x.arcTo(x0 + lb, base - h, x0 + lb, base - h + rr, rr); x.lineTo(x0 + lb, base); x.closePath(); x.fill();
      }
    }, 12);

    new IntersectionObserver(function (es) { vis = es[es.length - 1].isIntersecting; if (vis) { quieto = 0; entrou = true; } }, { rootMargin: '60px' }).observe(raiz);
    if (window.ResizeObserver) new ResizeObserver(medir).observe(barra); else addEventListener('resize', medir); medir();

    function pronta() { feito = true; pos = fim; parou = m.fracao; quieto = 0; }
    var espera = 0;
    function partir(calado) {
      var eu = MDA.estacoes.arthur; if (!calado) MDA.dialogos.disparar('meta', true);
      clearInterval(espera); espera = setInterval(function () {
        if (!MDA.estacoes.ativa || MDA.estacoes.ativa.nome !== 'progresso') { clearInterval(espera); pronta(); return; }
        if (MDA.voz.falando) return; clearInterval(espera);
        var esc = MDA.estacoes.ativa.esc, passada = 1.6 * 157 * esc, v = Math.max(110, Math.min((fim - pos) / 1.7, passada * 1.75));
        andar = { v: v }; eu.pararGestos(); eu.andando = { dir: 1, ritmo: v / passada, w: 0 }; eu.yawAlvo = 42; eu.sentir('feliz', 20);
      }, 160);
    }
    MDA.estacoes.gancho('progresso', {
      aoPousar: function () {
        if (B.pref.reduzir || feito || fim - pos < 12) { pronta(); return; }                    // segue a fala normal da seção
        partir(parou > 0); return false;
      },
      aoSair: function () { if (andar) { andar = null; MDA.estacoes.arthur.andando = null; MDA.estacoes.arthur.yawAlvo = 0; } if (entrou) pronta(); }
    });
  }
  return { iniciar: iniciar };
})();
