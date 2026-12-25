/* ==========================================================================
   Arthur — animações por quadros-chave
   Porte de scripts/engine/anims.py: lê os canais do kit e devolve a pose em
   qualquer instante, com as mesmas curvas de aceleração.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.movimento = (function () {
  'use strict';
  var EASES = MDA.nucleo.EASES, clamp = MDA.nucleo.clamp;

  function mixv(a, b, t) {
    if (Array.isArray(a)) return typeof a[0] === 'number' ? a.map(function (x, i) { return x + (b[i] - x) * t; }) : (t < .5 ? a : b);
    if (typeof a === 'number') return a + (b - a) * t;
    return t < .5 ? a : b;
  }
  function cat(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
  }
  /* u = fase: ciclos (loop) ou 0..1 com trava no fim. Só devolve os canais que a animação controla. */
  function amostra(a, u) {
    var loop = !!a.loop, out = {}; u = loop ? ((u % 1) + 1) % 1 : clamp(u);
    for (var ch in a.canais) {
      var ks = a.canais[ch], v, i, n = ks.length;
      if (n === 1 || typeof ks[0][1] === 'string') {
        v = ks[0][1]; for (i = 0; i < n; i++) if (u >= ks[i][0]) v = ks[i][1];
        out[ch] = v; continue;
      }
      i = 0; while (i < n - 1 && u >= ks[i + 1][0]) i++;
      if (i === n - 1) { out[ch] = ks[n - 1][1]; continue; }
      var k0 = ks[i], k1 = ks[i + 1], t = (u - k0[0]) / Math.max(1e-6, k1[0] - k0[0]);
      if (loop && (a.interp || 'suave') === 'suave') {
        var km = i > 0 ? ks[i - 1] : ks[n - 2], kp = i + 2 < n ? ks[i + 2] : ks[1];
        out[ch] = Array.isArray(k0[1]) ? k0[1].map(function (x, j) { return cat(km[1][j], x, k1[1][j], kp[1][j], t); }) : cat(km[1], k0[1], k1[1], kp[1], t);
      } else out[ch] = mixv(k0[1], k1[1], EASES[k1[2] || 'inout'](t));
    }
    return out;
  }
  function mistura(base, sobre, w) {
    if (w <= 0) return base;
    var r = Object.assign({}, base);
    for (var k in sobre) r[k] = w >= 1 || r[k] === undefined ? sobre[k] : mixv(r[k], sobre[k], w);
    return r;
  }
  return { amostra: amostra, mistura: mistura, mixv: mixv };
})();
