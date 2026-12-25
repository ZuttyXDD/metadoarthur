/* ==========================================================================
   Arthur — núcleo de desenho (Canvas 2D)
   Porte fiel de scripts/engine/core.py do 2D Animation Studio Kit.
   Mesmas curvas, mesmas cores, mesmas espessuras: o que muda é só o "papel",
   que aqui é um <canvas> desenhado em tempo real no navegador.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.nucleo = (function () {
  'use strict';

  var INK = '#272C46';           // contorno azul-marinho, nunca preto puro
  var TAU = Math.PI * 2;

  /* ---------------------------------------------------------------- números */
  function clamp(v, a, b) { if (a === undefined) { a = 0; b = 1; } return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rad(d) { return d * Math.PI / 180; }
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }

  var EASES = {
    linear: function (t) { return clamp(t); },
    inout: function (t) { t = clamp(t); return t * t * (3 - 2 * t); },
    out: function (t) { t = clamp(t); return 1 - Math.pow(1 - t, 3); },
    in: function (t) { t = clamp(t); return t * t * t; },
    back: function (t) { t = clamp(t) - 1; var s = 1.7; return t * t * ((s + 1) * t + s) + 1; },
    elastic: function (t) { t = clamp(t); return t < 1 ? 1 - Math.cos(t * 4.5 * Math.PI) * Math.exp(-5 * t) : 1; },
    expo: function (t) { t = clamp(t); return t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2; },
    expo_out: function (t) { t = clamp(t); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); },
    expo_in: function (t) { t = clamp(t); return t <= 0 ? 0 : Math.pow(2, 10 * t - 10); },
    hold: function (t) { return t < 1 ? 0 : 1; }
  };

  /* ------------------------------------------------------------------ cores */
  function hex2rgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  var _mix = {};
  function mix(a, b, t) {
    var k = a + b + t;
    if (_mix[k]) return _mix[k];
    var A = hex2rgb(a), B = hex2rgb(b), o = '#';
    for (var i = 0; i < 3; i++) {
      var v = Math.max(0, Math.min(255, Math.round(A[i] + (B[i] - A[i]) * t)));
      o += (v < 16 ? '0' : '') + v.toString(16);
    }
    return (_mix[k] = o.toUpperCase());
  }
  function darker(c, k) { return mix(c, INK, k === undefined ? .15 : k); }
  function lighter(c, k) { return mix(c, '#FFFFFF', k === undefined ? .2 : k); }

  /* --------------------------------------------------------------- caminhos */
  function line(x0, y0, x1, y1) { var p = new Path2D(); p.moveTo(x0, y0); p.lineTo(x1, y1); return p; }
  function circ(x, y, r) { var p = new Path2D(); p.arc(x, y, Math.max(r, .01), 0, TAU); p.closePath(); return p; }
  function ell(x, y, rx, ry) { var p = new Path2D(); p.ellipse(x, y, Math.max(rx, .01), Math.max(ry, .01), 0, 0, TAU); p.closePath(); return p; }
  function rr(x, y, w, h, r) {
    r = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    var p = new Path2D();
    p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.arcTo(x + w, y, x + w, y + r, r);
    p.lineTo(x + w, y + h - r); p.arcTo(x + w, y + h, x + w - r, y + h, r);
    p.lineTo(x + r, y + h); p.arcTo(x, y + h, x, y + h - r, r);
    p.lineTo(x, y + r); p.arcTo(x, y, x + r, y, r); p.closePath();
    return p;
  }
  function poly(pts, close) {
    var p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
    if (close !== false) p.closePath();
    return p;
  }
  /* Curva Catmull-Rom passando por todos os pontos (core.smooth). */
  function smoothInto(p, pts, close) {
    var n = pts.length, k = 1 / 6, lim = close ? n : n - 1;
    p.moveTo(pts[0][0], pts[0][1]);
    for (var i = 0; i < lim; i++) {
      var p0, p1 = pts[i], p2, p3;
      if (close) { p0 = pts[(i - 1 + n) % n]; p2 = pts[(i + 1) % n]; p3 = pts[(i + 2) % n]; }
      else { p0 = pts[Math.max(0, i - 1)]; p2 = pts[i + 1]; p3 = pts[Math.min(n - 1, i + 2)]; }
      p.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k,
        p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]);
    }
    if (close) p.closePath();
    return p;
  }
  function smooth(pts, close) { return smoothInto(new Path2D(), pts, close !== false); }

  /* Mantém todas as peças girando para o mesmo lado, para a união por
     "nonzero" funcionar como a união de formas do Skia. */
  function orient(pts) {
    var a = 0;
    for (var i = 0, n = pts.length; i < n; i++) { var q = pts[(i + 1) % n]; a += pts[i][0] * q[1] - q[0] * pts[i][1]; }
    return a < 0 ? pts.slice().reverse() : pts;
  }

  /* --------------------------------------------------------------- pintura */
  function G(ctx) { this.c = ctx; this.lw = 5; this.ink = INK; }
  G.prototype = {
    save: function () { this.c.save(); },
    restore: function () { this.c.restore(); },
    translate: function (x, y) { this.c.translate(x, y); },
    rotate: function (a, x, y) {
      if (x || y) { this.c.translate(x || 0, y || 0); this.c.rotate(rad(a)); this.c.translate(-(x || 0), -(y || 0)); }
      else this.c.rotate(rad(a));
    },
    scale: function (x, y) { this.c.scale(x, y === undefined ? x : y); },
    clip: function (p) { this.c.clip(p); },
    fill: function (p, col, a) {
      var c = this.c, g = c.globalAlpha;
      if (a !== undefined && a < 1) c.globalAlpha = g * Math.max(0, a);
      c.fillStyle = col; c.fill(p); c.globalAlpha = g;
    },
    stroke: function (p, col, w, a, cap) {
      var c = this.c, g = c.globalAlpha;
      if (a !== undefined && a < 1) c.globalAlpha = g * Math.max(0, a);
      c.strokeStyle = col || this.ink; c.lineWidth = w === undefined ? this.lw : w;
      c.lineCap = cap || 'round'; c.lineJoin = 'round'; c.stroke(p); c.globalAlpha = g;
    },
    shape: function (p, col, lw, a) {
      this.fill(p, col, a); lw = lw === undefined ? this.lw : lw;
      if (lw > 0) this.stroke(p, this.ink, lw, a);
    },
    blob: function (ps, col, lw) {
      var i; lw = lw === undefined ? this.lw : lw;
      if (lw > 0) for (i = 0; i < ps.length; i++) this.stroke(ps[i], this.ink, lw * 2);
      for (i = 0; i < ps.length; i++) this.fill(ps[i], col);
    },
    capsule: function (x0, y0, x1, y1, w, col, lw) {
      lw = lw === undefined ? this.lw : lw;
      var p = line(x0, y0, x1 + (x0 === x1 && y0 === y1 ? .01 : 0), y1);
      this.stroke(p, this.ink, w + 2 * lw); this.stroke(p, col, w);
    }
  };

  return {
    INK: INK, G: G, clamp: clamp, lerp: lerp, rad: rad, hypot: hypot, EASES: EASES,
    mix: mix, darker: darker, lighter: lighter,
    line: line, circ: circ, ell: ell, rr: rr, poly: poly, smooth: smooth, smoothInto: smoothInto, orient: orient
  };
})();
