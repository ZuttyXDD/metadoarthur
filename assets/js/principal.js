/* ==========================================================================
   Partida do site. A ordem importa:
     1. interface e dados   (a página já funciona)
     2. Arthur              (leve, só Canvas 2D)
     3. cenas 3D            (baixadas depois, se o aparelho aguentar)
   ========================================================================== */
(function () {
  'use strict';
  var B = MDA.base, $ = B.$;
  MDA.pagina.iniciar(); MDA.sons.iniciar(); MDA.album.iniciar(); MDA.trilha.iniciar(); MDA.apoio.iniciar(); MDA.pix.iniciar();
  MDA.servicos.atualizar();                                      // com os apoios abertos, busca o total do Pix

  /* ------------------------------------------- preço de referência da meta */
  (function () {
    var el = $('[data-preco]'), p = MDA.servicos.dados.meta.preco; if (!el || !p) return;
    el.textContent = 'Preço de referência: ' + B.reais(p.valor) + (p.forma ? ' ' + p.forma : '') + ', pesquisado em ' + p.pesquisa + '. Pode mudar. ';
    if (p.link) { var a = document.createElement('a'); a.href = p.link; a.target = '_blank'; a.rel = 'noopener nofollow'; a.textContent = 'Ver o anúncio no ' + p.loja; el.appendChild(a); }
    el.hidden = false;
  })();

  /* ----------------------------------------------- foto ou modelo 3D */
  (function () {
    var v = $('.vitrine'); if (!v) return; var f = MDA.servicos.dados.meta.foto, t = $('.troca'), bs = B.$$('button', t), img = $('.vitrine__foto img'), cap = $('.vitrine__foto figcaption');
    if (!f) { t.hidden = true; return; }                         // sem foto fica só o 3D; sem WebGL aparece a ilustração fixa
    img.src = B.raiz + f.arquivo; img.width = f.largura; img.height = f.altura; img.alt = f.alternativo; cap.textContent = '';
    if (f.link) { var a = document.createElement('a'); a.href = f.link; a.rel = 'noopener'; a.target = '_blank'; a.textContent = f.credito; cap.appendChild(a); } else cap.textContent = f.credito || '';
    function marcar() { var b = bs.filter(function (q) { return q.getAttribute('aria-pressed') === 'true'; })[0]; t.style.setProperty('--x', b.offsetLeft + 'px'); t.style.setProperty('--w', b.offsetWidth + 'px'); }
    bs.forEach(function (b, i) { b.addEventListener('click', function () { bs.forEach(function (q) { q.setAttribute('aria-pressed', q === b ? 'true' : 'false'); }); v.classList.toggle('mostra-foto', i === 1); marcar(); }); });
    marcar(); if (document.fonts) document.fonts.ready.then(marcar); addEventListener('resize', marcar);
  })();

  /* ------------------------------- imagem de reserva do palco de abertura
     Aparece antes do 3D carregar e fica no lugar dele quando não há WebGL.
     O pódio da imagem é alinhado ao mesmo ponto que a câmera 3D usa. */
  var palco = $('.inicio__palco'), estIni = $('.inicio .estacao'), reserva = $('.inicio__reserva');
  var FOTO = { larga: { w: 1920, h: 1080, px: .585, py: .8, a: .482 }, media: { w: 1200, h: 1460, px: .5435, py: .8, a: .2907 }, alta: { w: 900, h: 1700, px: .3, py: .8425, a: .3285 } };
  function alinhar() {
    if (!palco || palco.classList.contains('viva')) return; var W = palco.clientWidth, H = palco.clientHeight, alto = W / H < .82, forma = alto ? 'alta' : W / H < 1.34 ? 'media' : 'larga', f = FOTO[forma], imgs = B.$$('img', reserva);
    var X = (alto ? .3 : forma === 'media' ? f.px : Math.min(.585, 1 - 5.2 / (8.5 * W / H))) * W, Y = (alto ? .8425 : .8) * H, k = 1, tx = $('.inicio__texto'), n;
    for (n = 0; n < 3; n++) {
      k = Math.max(X / (f.px * f.w), (W - X) / ((1 - f.px) * f.w), Y / (f.py * f.h), (H - Y) / ((1 - f.py) * f.h));
      if (alto) Y = Math.max(.8425 * H, Math.min(.972 * H, tx.offsetTop + tx.offsetHeight + 14 + f.a * f.h * k));   // não cobre os botões
    }
    imgs.forEach(function (i) { var e = i.getAttribute('data-forma') === forma; i.hidden = !e; if (e) { i.style.width = f.w * k + 'px'; i.style.height = f.h * k + 'px'; i.style.left = X - f.px * f.w * k + 'px'; i.style.top = Y - f.py * f.h * k + 'px'; } });
    var A = f.a * f.h * k; estIni.style.setProperty('--arthur', A.toFixed(1) + 'px'); estIni.style.transform = 'translate(' + (X - A / 2).toFixed(1) + 'px,' + (Y - A).toFixed(1) + 'px)'; if (MDA.estacoes.ativa) MDA.estacoes.medir();
  }
  if (palco) { alinhar(); addEventListener('resize', alinhar); }

  /* --------------------------------------------------------------- partida */
  function com3d() {
    if (!$('.palco3d')) return;
    MDA.cena3d.iniciar().then(function (ok) {
      if (!ok) { document.documentElement.classList.add('sem3d'); alinhar(); return; }
      if (palco) MDA.cenas.inicio(palco, $('canvas', palco), estIni);
      var t = $('#palco-tablet'); if (t) MDA.cenas.tablet(t, $('canvas', t));
      var m = $('#palco-medalha'); if (m) MDA.cenas.medalha(m, $('canvas', m), $('.premio__toque'));
    });
  }
  var fontes = document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('800 20px Parkinsans'), document.fonts.load('600 20px Figtree'), document.fonts.load('600 20px Poppins')]), new Promise(function (r) { setTimeout(r, 1500); })]) : Promise.resolve();
  fontes.catch(function () { }).then(function () {
    MDA.estacoes.iniciar();
    if ('requestIdleCallback' in window) requestIdleCallback(com3d, { timeout: 900 }); else setTimeout(com3d, 200);
  });
})();
