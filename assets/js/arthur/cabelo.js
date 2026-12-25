/* ==========================================================================
   Arthur — forma da cabeça e cabelo
   Porte de headshape.py e hair.py (estilo "arthur") do kit.
   O cabelo é um conjunto de mechas presas a uma esfera, então a cabeça pode
   girar de verdade: cada ângulo gera o desenho certo, sem trocar de imagem.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.cabeca = (function () {
  'use strict';
  var N = MDA.nucleo, clamp = N.clamp, lerp = N.lerp, rad = N.rad;

  /* Medidas oficiais. Unidade: metade da largura da cabeça. */
  var TOPO = .81, BASE = 1.0212, N_TOPO = 2.7853, N_BASE = 2.2995, AF_TOPO = .1338, AF_BASE = -.0733;
  var RY = (TOPO + BASE) / 2, DY = TOPO - RY;
  var HS = {
    RAZAO: RY,
    OLHO_X: .4325, OLHO_Y: .17 + DY, OLHO_R: .277, OLHO_TRACO: .049,
    IRIS_R: .164, PUPILA_R: .0905,
    BRILHO_1: [.0563, -.0623, .0605], BRILHO_2: [-.053, .0589, .0247],
    SOBR: [[-.228, -.007], [-.09, -.052], [.06, -.055], [.225, .026]],
    SOBR_Y: -.238 + DY, SOBR_TRACO: .108,
    NARIZ_Y: .42 + DY, NARIZ_L: .0675, NARIZ_H: .046, NARIZ_TRACO: .032,
    BOCA_Y: .755 + DY, BOCA_TRACO: .059,
    ORELHA_X: .98, ORELHA_Y: .2125 + DY, ORELHA_R: .17,
    BOCHECHA: [.62, .56 + DY, .29, .125],
    QUEIXO_Y: .85 + DY, TRACO: .062
  };

  function sgn(v) { return v < 0 ? -1 : 1; }
  function pt(t) {
    var c = Math.cos(t), s = Math.sin(t), up = s < 0;
    var n = up ? N_TOPO : N_BASE, b = up ? TOPO : BASE, j = up ? AF_TOPO : AF_BASE;
    var x = sgn(c) * Math.pow(Math.abs(c), 2 / n), y = sgn(s) * Math.pow(Math.abs(s), 2 / n);
    return [x * (1 - j * Math.pow(Math.abs(y), 1.6)), y * b + DY];
  }
  var PTS = [], i;
  for (i = 0; i < 720; i++) PTS.push(pt(i / 720 * 2 * Math.PI));

  /* raio(ang): distância do centro até o contorno, por tabela */
  var POL = PTS.map(function (p) { return [Math.atan2(p[1], p[0]), Math.sqrt(p[0] * p[0] + p[1] * p[1])]; })
    .sort(function (a, b) { return a[0] - b[0]; });
  var TAB = [], k = 0;
  for (i = 0; i <= 720; i++) {
    var a = -Math.PI + i * 2 * Math.PI / 720;
    while (k < POL.length - 2 && POL[k + 1][0] < a) k++;
    TAB.push(POL[k][1] + (POL[k + 1][1] - POL[k][1]) * clamp((a - POL[k][0]) / ((POL[k + 1][0] - POL[k][0]) || 1)));
  }
  function raio(ang) {
    var T = 2 * Math.PI, q = (((ang + Math.PI) % T) + T) % T / T * 720, j = Math.floor(q);
    return TAB[j] + (TAB[Math.min(720, j + 1)] - TAB[j]) * (q - j);
  }
  var LARG = [];
  for (i = 0; i <= 200; i++) {
    var yy = -RY + i * 2 * RY / 200, m = 0;
    for (var q = 0; q < 720; q++) if (Math.abs(PTS[q][1] - yy) < .012 && PTS[q][0] > m) m = PTS[q][0];
    LARG.push(m);
  }
  function meiaLargura(y) {
    var q = clamp((y + RY) / (2 * RY) * 200, 0, 199.999), j = Math.floor(q);
    return LARG[j] + (LARG[j + 1] - LARG[j]) * (q - j);
  }
  function caminho(a, k) {
    var p = []; k = k || 1;
    for (var j = 0; j < 720; j += 15) p.push([PTS[j][0] * a * k, PTS[j][1] * a * k]);
    return N.smooth(p);
  }

  /* ------------------------------------------------------------- cabelo */
  function wrap(a) { return ((a + 180) % 360 + 360) % 360 - 180; }

  function Cabelo(yaw, rx, ry) {
    this.yaw = yaw; this.rx = rx; this.ry = ry;
    this.back = []; this.front = []; this.lines = []; this.deco = [];
  }
  Cabelo.prototype = {
    pt: function (az, el, r) {
      var a = rad(az + this.yaw), e = rad(el), u = Math.cos(e) * Math.sin(a), v = -Math.sin(e);
      var h = Math.sqrt(u * u + v * v), f = Math.atan2(v, u), q = h * (r === undefined ? 1 : r) * this.rx * (h ? raio(f) : 1);
      return [q * Math.cos(f), q * Math.sin(f), Math.cos(e) * Math.cos(a)];
    },
    cap: function (front, side, nape, vol, top) {
      var fw = 55, self = this, pts = [], s, e, u, v, f, q;
      function hl(az) {
        var a = Math.abs(wrap(az));
        if (a < fw) return front - 5 * Math.pow(a / fw, 2);
        if (a < 80) return lerp(front - 5, side, N.EASES.inout((a - fw) / (80 - fw)));
        if (a < 102) return side;
        if (a < 135) return lerp(side, nape, N.EASES.inout((a - 102) / 33));
        return nape;
      }
      for (s = -90; s <= 90; s += 9) {
        e = rad(hl(s - self.yaw)); u = Math.cos(e) * Math.sin(rad(s)); v = -Math.sin(e);
        f = Math.atan2(v, u); q = Math.sqrt(u * u + v * v) * self.rx * raio(f);
        pts.push([q * Math.cos(f) * (Math.abs(s) > 60 ? vol : 1), q * Math.sin(f)]);
      }
      var L = pts[pts.length - 1], F = pts[0];
      var a1 = Math.atan2(-L[1], L[0]), a0 = Math.atan2(-F[1], -F[0]), n = 18;
      for (var i = 1; i < n; i++) {
        f = lerp(a1, Math.PI - a0, i / n);
        q = self.rx * raio(-f) * (vol + (top - vol) * Math.max(0, Math.sin(f)));
        pts.push([q * Math.cos(f), -q * Math.sin(f)]);
      }
      this.front.push(pts);
    },
    curl: function (ax, ay, bx, by, w, turn, hook, tip, seg) {
      var n = 12, L = N.hypot(bx - ax, by - ay) || 1, th0 = Math.atan2(by - ay, bx - ax) - rad(turn) * .5;
      var x = ax, y = ay, c = [[x, y, th0]], i, t, th;
      for (i = 1; i <= n; i++) {
        t = i / n; th = th0 + rad(turn) * t + rad(hook) * Math.pow(Math.max(0, (t - .55) / .45), 1.6);
        x += Math.cos(th) * L / n; y += Math.sin(th) * L / n; c.push([x, y, th]);
      }
      if (seg) {
        var i0 = Math.floor(seg[0] * n), i1 = Math.max(Math.floor(seg[1] * n), i0 + 2), q = seg[2];
        return c.slice(i0, i1 + 1).map(function (p) { return [p[0] - Math.sin(p[2]) * w * q, p[1] + Math.cos(p[2]) * w * q]; });
      }
      var le = [], ri = [];
      for (i = 0; i <= n; i++) {
        t = i / n; th = c[i][2];
        var hw = w * .5 * lerp(1, tip, Math.pow(t, 1.5)) * (.8 + .3 * Math.sin(Math.PI * Math.min(1, t * 1.2)));
        if (i === n) hw *= .55;
        le.push([c[i][0] - Math.sin(th) * hw, c[i][1] + Math.cos(th) * hw]);
        ri.push([c[i][0] + Math.sin(th) * hw, c[i][1] - Math.cos(th) * hw]);
      }
      var z = c[n];
      return le.concat([[z[0] + Math.cos(z[2]) * w * tip * .3, z[1] + Math.sin(z[2]) * w * tip * .3]], ri.reverse());
    },
    wave: function (a1, e1, r1, a2, e2, r2, w, turn, hook, tip, edge) {
      var A = this.pt(a1, e1, r1), B = this.pt(a2, e2, r2), z = (A[2] + B[2]) / 2;
      var p = this.curl(A[0], A[1], B[0], B[1], w, turn, hook, tip);
      if (z > -.12) {
        this.front.push(p);
        if (edge) this.lines.push(this.curl(A[0], A[1], B[0], B[1], w, turn, hook, tip, [.38, .97, edge]));
      } else this.back.push(p);
    },
    ball: function (az, el, r, raioBola) {
      var p = this.pt(az, el, r);
      (p[2] < -.05 ? this.back : this.front).push({ x: p[0], y: p[1], r: raioBola });
    },
    strand: function (pts) {
      var self = this, q = pts.map(function (p) { return self.pt(p[0], p[1], p[2]); });
      if (Math.min(q[0][2], q[1][2], q[2][2]) > .02) this.deco.push(q);
    }
  };

  /* st_arthur: curto a médio, ondulado, volumoso, franja irregular */
  function estiloArthur(h) {
    var W = h.rx, i, a, sg;
    h.cap(42, 4, -34, 1.05, 1.13);
    for (i = 0, a = -180; a < 180; a += 30, i++) {
      var ab = Math.abs(a);
      h.ball(a + 8, 58, 1.03, W * (i % 2 ? .27 : .23));
      if (ab >= 60) h.ball(a + (a > 0 ? 4 : -4), 34, 1, W * (i % 2 ? .21 : .25));
      if (ab >= 100) h.ball(a + 4, 8, .98, W * (i % 2 ? .21 : .18));
      if (ab >= 150) { h.ball(a - 4, -14, .97, W * (i % 2 ? .18 : .2)); h.ball(a + 9, -30, .94, W * .15); }
    }
    [[-58, 62, -80, 52, 1.36, .32, -30, -60], [-22, 70, -40, 76, 1.42, .34, -40, -70], [22, 74, 30, 76, 1.42, .34, 30, 70],
     [54, 60, 74, 50, 1.34, .30, 30, 60], [178, 62, 160, 70, 1.36, .36, 30, 50], [128, 52, 120, 44, 1.32, .32, 20, 60],
     [-132, 52, -124, 44, 1.32, .32, -20, -60]].forEach(function (m) {
      h.wave(m[0], m[1], 1, m[2], m[3], m[4], W * m[5], m[6], m[7], .22, 0);
    });
    for (sg = -1; sg <= 1; sg += 2) {
      h.wave(sg * 70, 40, 1.05, sg * 80, 9, 1.08, W * .30, sg * 40, sg * 50, .3, 0);
      h.wave(sg * 96, 34, 1.05, sg * 98, 8, 1.07, W * .32, sg * -40, sg * -40, .35, .3);
      h.wave(sg * 128, 26, 1.03, sg * 130, -30, 1.04, W * .34, sg * 40, sg * 60, .3, .3);
      h.wave(sg * 158, 26, 1.03, sg * 156, -38, 1.03, W * .36, sg * -40, sg * -60, .3, -.3);
    }
    [[36, 64, 60, 31, .38, 50, 45, .30], [-40, 66, -62, 28, .38, -50, -45, -.30], [16, 70, 38, 30, .36, 55, 70, .30],
     [-16, 70, -38, 33, .36, -45, -60, -.30], [-2, 72, 14, 33, .34, 50, 60, .28], [2, 74, -14, 27, .35, -55, -80, -.30]].forEach(function (m) {
      h.wave(m[0], m[1], 1.10, m[2], m[3], 1.06, W * m[4], m[5], m[6], .34, m[7]);
    });
    [[[-60, 56, 1.06], [-42, 64, 1.08], [-20, 60, 1.08]], [[20, 58, 1.08], [44, 62, 1.08], [62, 50, 1.06]],
     [[110, 40, 1.05], [125, 48, 1.06], [145, 42, 1.05]], [[-110, 40, 1.05], [-125, 48, 1.06], [-145, 42, 1.05]],
     [[168, 20, 1.04], [180, 28, 1.05], [-168, 18, 1.04]]].forEach(function (s) { h.strand(s); });
  }

  /* Junta todas as formas em um só Path2D (união por "nonzero"). */
  function juntar(formas) {
    var p = new Path2D();
    formas.forEach(function (f) {
      if (Array.isArray(f)) N.smoothInto(p, N.orient(f), true);
      else { p.moveTo(f.x + f.r, f.y); p.arc(f.x, f.y, f.r, 0, Math.PI * 2); p.closePath(); }
    });
    return p;
  }
  function juntarLinhas(ls) {
    var p = new Path2D();
    ls.forEach(function (l) { N.smoothInto(p, l, false); });
    return p;
  }

  var cache = new Map(), PASSO = .5;
  function cabelo(yaw, rx, ry) {
    var key = Math.round(wrap(yaw) / PASSO), v = cache.get(key);
    if (v) { cache.delete(key); cache.set(key, v); return v; }
    var h = new Cabelo(key * PASSO, rx, ry); estiloArthur(h);
    v = {
      frente: juntar(h.front), tras: juntar(h.back), linhas: juntarLinhas(h.lines), fios: juntarLinhas(h.deco),
      brilho: N.smooth([[-rx * .72, -ry * .52], [-rx * .5, -ry * .82], [-rx * .12, -ry * .99]], false)
    };
    cache.set(key, v);
    if (cache.size > 160) cache.delete(cache.keys().next().value);
    return v;
  }

  return { HS: HS, raio: raio, meiaLargura: meiaLargura, caminho: caminho, wrap: wrap, cabelo: cabelo };
})();
