/* ==========================================================================
   Base do site: relógio único de animação, ponteiro, preferências e utilidades.
   Todo movimento do site passa por este relógio. Assim ele para sozinho quando
   a aba fica escondida e nunca existem dois laços de animação brigando.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.base = (function () {
  'use strict';
  var html = document.documentElement;

  /* ------------------------------------------------------------ preferências */
  var mqMov = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mqFino = window.matchMedia('(hover: hover) and (pointer: fine)');
  var pref = { reduzir: mqMov.matches, mouse: mqFino.matches };
  function ouvirMq(mq, fn) { if (mq.addEventListener) mq.addEventListener('change', fn); else mq.addListener(fn); }
  ouvirMq(mqMov, function () { pref.reduzir = mqMov.matches; html.classList.toggle('reduzir', pref.reduzir); emitir('mda:movimento'); });
  ouvirMq(mqFino, function () { pref.mouse = mqFino.matches; });
  html.classList.toggle('reduzir', pref.reduzir);

  /* ---------------------------------------------------------------- eventos */
  function emitir(nome, det) { document.dispatchEvent(new CustomEvent(nome, { detail: det || {} })); }
  function ouvir(nome, fn) { document.addEventListener(nome, function (e) { fn(e.detail, e); }); }

  /* ----------------------------------------------------------------- memória */
  function ler(k) { try { return localStorage.getItem('mda:' + k); } catch (e) { return null; } }
  function salvar(k, v) { try { localStorage.setItem('mda:' + k, v); } catch (e) { /* modo privado: segue sem guardar */ } }

  /* ----------------------------------------------------------------- relógio */
  var fila = [], rodando = false, ultimo = 0, tempo = 0, id = 0;
  function quadro(agora) {
    id = 0; if (!rodando) return;
    var dt = Math.min(.05, Math.max(0, (agora - ultimo) / 1000)); ultimo = agora; tempo += dt;
    for (var i = 0; i < fila.length; i++) fila[i].fn(dt, tempo, agora);
    id = requestAnimationFrame(quadro);
  }
  function ligar() { if (rodando || document.hidden || !fila.length) return; rodando = true; ultimo = performance.now(); id = requestAnimationFrame(quadro); }
  function desligar() { rodando = false; if (id) cancelAnimationFrame(id); id = 0; }
  document.addEventListener('visibilitychange', function () { if (document.hidden) desligar(); else ligar(); });
  /* ordem: número menor roda antes (lógica 0, 3D 10, desenho 20) */
  function aCadaQuadro(fn, ordem) {
    var o = { fn: fn, ordem: ordem || 0 };
    fila = fila.concat(o).sort(function (a, b) { return a.ordem - b.ordem; }); ligar();
    return function () { fila = fila.filter(function (q) { return q !== o; }); if (!fila.length) desligar(); };
  }

  /* ----------------------------------------------------------------- ponteiro */
  var pt = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, vel: 0, dentro: false, quando: -1e9, toque: false, _x: innerWidth / 2, _y: innerHeight / 2 };
  function mover(e) {
    pt.x = e.clientX; pt.y = e.clientY; pt.toque = e.pointerType === 'touch';
    pt.dentro = true; pt.quando = performance.now();
  }
  addEventListener('pointermove', mover, { passive: true });
  addEventListener('pointerdown', mover, { passive: true });
  html.addEventListener('pointerleave', function () { pt.dentro = false; });
  /* no celular, rolar a página cancela o ponteiro: seguimos o dedo pelo touchmove */
  addEventListener('touchmove', function (e) {
    var t = e.touches[0]; if (!t) return;
    pt.x = t.clientX; pt.y = t.clientY; pt.toque = true; pt.dentro = true; pt.quando = performance.now();
  }, { passive: true });
  aCadaQuadro(function (dt) {
    if (dt <= 0) return;
    var vx = (pt.x - pt._x) / dt, vy = (pt.y - pt._y) / dt, k = 1 - Math.exp(-dt * 12);
    pt._x = pt.x; pt._y = pt.y; pt.vx += (vx - pt.vx) * k; pt.vy += (vy - pt.vy) * k; pt.vel = Math.sqrt(pt.vx * pt.vx + pt.vy * pt.vy);
  }, -10);

  /* ---------------------------------------------------------------- formatos */
  var fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var fmt0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  function reais(centavos, curto) { return (curto && centavos % 100 === 0 ? fmt0 : fmt).format(centavos / 100).replace(/\u00a0/g, ' '); }

  /* -------------------------------------------------------------------- molas */
  /* Mola amortecida, estável em qualquer taxa de quadros. z = 1 não balança. */
  function mola(s, alvo, w, z, dt) {
    if (!(alvo === alvo)) return s.x;                              // alvo inválido nunca contamina a mola
    var n = Math.max(1, Math.ceil(dt / .009)), h = dt / n;
    for (var i = 0; i < n; i++) { s.v += (w * w * (alvo - s.x) - 2 * z * w * s.v) * h; s.x += s.v * h; }
    return s.x;
  }
  function M(x) { return { x: x || 0, v: 0 }; }

  return {
    raiz: html.getAttribute('data-raiz') || '', pref: pref, emitir: emitir, ouvir: ouvir, ler: ler, salvar: salvar,
    aCadaQuadro: aCadaQuadro, ponteiro: pt, reais: reais, mola: mola, M: M,
    $: function (s, r) { return (r || document).querySelector(s); },
    $$: function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); },
    web: /^https?:/.test(location.protocol)
  };
})();
