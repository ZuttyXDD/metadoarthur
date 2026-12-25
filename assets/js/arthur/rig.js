/* ==========================================================================
   Arthur — rig 2D em tempo real
   Porte de scripts/engine/rig.py do kit, com a roupa oficial "casual".
   Convenções do original, mantidas:
     - origem (0,0) no chão, entre os pés; y cresce para baixo
     - lado R = direito DO PERSONAGEM (à esquerda da tela)
     - membros: [balanço, abertura, balanço2, abertura2] em graus
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.Rig = (function () {
  'use strict';
  var N = MDA.nucleo, C = MDA.cabeca, HS = C.HS;
  var clamp = N.clamp, lerp = N.lerp, rad = N.rad, INK = N.INK;
  var line = N.line, circ = N.circ, ell = N.ell, rr = N.rr, poly = N.poly, smooth = N.smooth;
  var darker = N.darker, lighter = N.lighter;

  var POSE = {
    ox: 0, oy: 0, dx: 0, dy: 0, rot: 0, lean: 0, tilt: 0, turn: 0, nod: 0, htilt: 0, sq: 0,
    armR: [0, 9, 6, 5], armL: [0, 9, 6, 5], legR: [0, 1, 0, 1], legL: [0, 1, 0, 1], footR: 0, footL: 0,
    handR: 'relax', handL: 'relax', plant: 1,
    /* extras do site: mola do cabelo e achatar/esticar no pulo */
    hair: 0, hairY: 0, sx: 1, sy2: 1
  };
  var FACE = {
    ab: 1, wink: 0, lid: 0, inf: 0, forma: 'normal', iris: 1, gx: 0, gy: 0, verg: 0, esc: 1, sy: 0, sa: 0, sc: 1, sas: 0,
    mw: .30, mh: 0, mc: .35, mt: 0, ml: 0, mx: 0, blush: .55, fx: [], forma_boca: ''
  };

  function seg(L, sw, sp, side) {
    var s = rad(sw), p = rad(sp);
    return [side * L * Math.sin(p), L * Math.cos(p) * Math.cos(s), L * Math.cos(p) * Math.sin(s)];
  }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function unit(a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L = N.hypot(dx, dy) || 1; return [dx / L, dy / L]; }

  function Rig(ficha) {
    this.f = ficha;
    this.b = Object.assign({}, ficha.corpo);
    this.b.head_h = this.b.head_w * HS.RAZAO;
    this.b.neck = this.b.neck || 0;
    this.roupa = ficha.roupas[ficha.roupa_padrao];
    var b = this.b;
    this.legTotal = b.leg_len[0] + b.leg_len[1] + b.shoe_h;
    this.altura = this.legTotal + b.torso_h + b.neck + b.head_h - 6;
    this.lw = b.head_w / 2 * HS.TRACO;
    var rx = b.head_w / 2;
    this._cab = C.caminho(rx, 1 - HS.TRACO / 2);
    this._cabClip = C.caminho(rx, .985);
  }
  Rig.POSE = POSE; Rig.FACE = FACE;

  Rig.prototype = {
    /* ------------------------------------------------------- esqueleto */
    solve: function (pose, yaw) {
      var b = this.b, c = Math.cos(rad(yaw)), s = Math.sin(rad(yaw)), PITCH = .16, J = {}, i, k, sd, a;
      function pr(p) { var zv = p[2] * c - p[0] * s; return [p[0] * c + p[2] * s, p[1] + PITCH * zv, zv]; }
      var legs = {}, lados = [['R', -1], ['L', 1]];
      for (i = 0; i < 2; i++) {
        k = lados[i][0]; sd = lados[i][1]; a = pose['leg' + k];
        var hip = [sd * b.hip_w, 0, 0], kn = add(hip, seg(b.leg_len[0], a[0], a[1], sd)), an = add(kn, seg(b.leg_len[1], a[2], a[3], sd));
        legs[k] = [hip, kn, an];
      }
      var low = Math.max(legs.R[2][1], legs.L[2][1]);
      var hy = (pose.plant ? -(low + b.shoe_h) : -this.legTotal) - pose.dy;
      J.hip_y = hy; J.dx = Math.abs(s) > .3 ? pose.dx * s : pose.dx;
      function desce(q) { var v = pr(q); v[1] += hy; return v; }
      J.legR = legs.R.map(desce); J.legL = legs.L.map(desce);
      var le = rad(pose.lean), ti = rad(pose.tilt);
      var up = [Math.sin(ti), -Math.cos(ti) * Math.cos(le), Math.sin(le)], lat = [Math.cos(ti), Math.sin(ti), 0];
      var th = b.torso_h * (1 - pose.sq * .5);
      J.top = desce([up[0] * th, up[1] * th, up[2] * th]);
      var nk = th + b.neck; J.neck = desce([up[0] * nk, up[1] * nk, up[2] * nk]);
      var shw = b.torso_w / 2 - b.arm_w * .16;
      for (i = 0; i < 2; i++) {
        k = lados[i][0]; sd = lados[i][1]; a = pose['arm' + k];
        var m = th - b.arm_w * .62;
        var o = [up[0] * m + lat[0] * sd * shw, up[1] * m + lat[1] * sd * shw, up[2] * m];
        var el = add(o, seg(b.arm_len[0], a[0], a[1], sd)), wr = add(el, seg(b.arm_len[1], a[2], a[3], sd));
        J['arm' + k] = [desce(o), desce(el), desce(wr)];
      }
      J.ang = Math.atan2(J.top[0], -(J.top[1] - hy)) * 180 / Math.PI;
      J.tlen = N.hypot(J.top[0], J.top[1] - hy);
      return J;
    },

    headPos: function (J, pose) {
      var a = J.ang * .35 + pose.htilt, ry = this.b.head_h / 2;
      return [J.neck[0] + Math.sin(rad(a)) * ry, J.neck[1] + 6 - Math.cos(rad(a)) * ry, a];
    },

    /* -------------------------------------------------------- desenho */
    draw: function (ctx, poseIn, faceIn, yaw, t, op) {
      var pose = Object.assign({}, POSE, poseIn), F = Object.assign({}, FACE, faceIn), g = new N.G(ctx), self = this, b = this.b;
      op = op || {}; yaw = yaw || 0; t = t || 0;
      var J = this.solve(pose, yaw);
      g.lw = this.lw; g.save(); g.translate(J.dx + pose.ox, 0);
      if (op.sombra !== false) {
        var k = clamp(1 - pose.dy / 260, .35, 1), wb = b.torso_w * (pose.plant ? .78 : 1.6);
        g.fill(ell(0, 0, wb * k, 11 * k), op.corSombra || '#1E2036', (op.forcaSombra || .20) * k);
      }
      if (pose.oy) g.translate(0, -pose.oy);
      if (pose.sx !== 1 || pose.sy2 !== 1) g.scale(pose.sx, pose.sy2);
      if (pose.rot) g.rotate(pose.rot, 0, pose.plant ? 0 : J.hip_y);
      var s = Math.sin(rad(yaw)), near = yaw >= 0 ? 'R' : 'L', far = yaw >= 0 ? 'L' : 'R', chin = J.neck[1] - 12;
      function modo(k) {
        var q = J['arm' + k], zc = (q[1][2] + q[2][2]) / 2, high = q[2][1] < chin - 4, dep = b.torso_w * b.prof * .5;
        if (Math.abs(s) > .35 && k === far && zc < dep * (high ? .2 : .35)) return 'back';
        if (zc < -dep * .75) return 'back';
        return high ? 'top' : 'mid';
      }
      var M = { R: modo('R'), L: modo('L') }, hp = this.headPos(J, pose), yh = pose.turn;
      J.head = hp;
      function naCabeca(fn) { g.save(); g.translate(hp[0], hp[1]); g.rotate(hp[2]); fn(); g.restore(); }
      function bracos(m) { if (M[far] === m) self._arm(g, far, J, yaw, pose); if (M[near] === m) self._arm(g, near, J, yaw, pose); }

      naCabeca(function () { self._hairBack(g, yh, pose); });
      bracos('back');
      var zR = J.legR[1][2] + J.legR[2][2], zL = J.legL[1][2] + J.legL[2][2];
      if (zR <= zL) { this._leg(g, 'R', J, yaw, pose); this._leg(g, 'L', J, yaw, pose); }
      else { this._leg(g, 'L', J, yaw, pose); this._leg(g, 'R', J, yaw, pose); }
      this._pelvis(g, J, yaw);
      this._torso(g, J, yaw);
      bracos('mid');
      naCabeca(function () { self._head(g, F, yh, pose, t); });
      bracos('top');
      if (F.fx && F.fx.length) naCabeca(function () { self._fx(g, F.fx, t, op.fxK === undefined ? 1 : op.fxK); });
      g.restore();
      return J;
    },

    /* --------------------------------------------------------- tronco */
    _torsoPath: function (L, yaw, ext) {
      var b = this.b, c = Math.abs(Math.cos(rad(yaw))), s = Math.abs(Math.sin(rad(yaw)));
      var f = Math.max(b.prof, Math.min(1, c + b.prof * s * (c < .5 ? 1 : .45)));
      var w1 = b.torso_w * f / 2, w2 = b.hem_w * f / 2, r = b.torso_w * .30, r2 = b.torso_w * .15, h = ext, p = new Path2D();
      p.moveTo(-w1 + r, -L); p.lineTo(w1 - r, -L); p.quadraticCurveTo(w1, -L, w1 + 1, -L + r);
      p.bezierCurveTo(w1 + 2, -L * .45, w2, -L * .25, w2, h - r2); p.quadraticCurveTo(w2, h, w2 - r2, h); p.lineTo(-w2 + r2, h);
      p.quadraticCurveTo(-w2, h, -w2, h - r2); p.bezierCurveTo(-w2, -L * .25, -w1 - 2, -L * .45, -w1 - 1, -L + r);
      p.quadraticCurveTo(-w1, -L, -w1 + r, -L); p.closePath();
      return p;
    },
    _torso: function (g, J, yaw) {
      var b = this.b, T = this.roupa.cima, L = Math.max(J.tlen, b.torso_h * .75), W = b.torso_w / 2;
      var cy = Math.cos(rad(yaw)), fr = cy > .12, col = T.cor, ext = 8;
      function X(fx) { return Math.sin(Math.asin(clamp(fx, -1, 1)) + rad(yaw)) * W * .80; }
      g.save(); g.translate(0, J.hip_y); g.rotate(J.ang);
      var p = this._torsoPath(L, yaw, ext);
      g.fill(p, col); g.save(); g.clip(p);
      if (fr) {                                       // estampa: equalizador
        g.save(); g.translate(X(0), -L * .52); g.scale(Math.max(.35, cy) * W / 50, W / 50);
        var eq = this.eq || [14, 26, 38, 22, 32, 16];
        for (var i = 0; i < 6; i++) g.fill(rr(-26 + i * 9, 16 - eq[i], 6.4, eq[i], 2), i % 2 ? T.cor3 : T.cor2);
        g.restore();
      }
      g.fill(rr(-W * 3, -L * .32, W * 6, L, 0), INK, .13);
      g.restore(); g.stroke(p);
      if (fr) {
        var x = X(0), q = Math.max(.35, cy);
        g.fill(ell(x, -L, W * .34 * q, 9), this.f.pele.sombra);
        g.stroke(smooth([[x - W * .36 * q, -L + 1], [x, -L + 11], [x + W * .36 * q, -L + 1]], false), T.gola, g.lw * 1.3);
      }
      this._fones(g, L, yaw, W);
      g.restore();
    },
    _fones: function (g, L, yaw, W) {
      var cy = Math.cos(rad(yaw)), c1 = this.f.cor_fones[0], c2 = this.f.cor_fones[1], y = -L + 7, q = Math.max(.45, Math.abs(cy));
      var arco = cy > 0 ? smooth([[-W * .60 * q, y + 6], [-W * .3 * q, y + 12], [W * .3 * q, y + 12], [W * .60 * q, y + 6]], false)
        : smooth([[-W * .60 * q, y - 2], [0, y + 9], [W * .60 * q, y - 2]], false);
      g.stroke(arco, INK, 13); g.stroke(arco, c1, 5.5);
      if (cy <= -.3) return;
      for (var d = -1; d <= 1; d += 2) {
        var a = Math.asin(.5) * d + rad(yaw); if (Math.cos(a) < -.05) continue;
        var x = Math.sin(a) * W, ww = 13 + 5 * Math.abs(Math.cos(a));
        g.shape(rr(x - ww / 2, y + 1, ww, 30, 7), c2, g.lw * .8);
        g.fill(rr(x - ww / 2 + 4, y + 7, ww - 8, 18, 4), c1);
      }
    },

    /* ------------------------------------------------- quadril e pernas */
    _pelvis: function (g, J, yaw) {
      var b = this.b, w = b.hip_w * Math.abs(Math.cos(rad(yaw))) + b.leg_w * .52;
      g.save(); g.translate(0, J.hip_y);
      g.shape(rr(-w, -b.leg_w * .7, w * 2, b.leg_w * 1.05, b.leg_w * .3), this.roupa.baixo.cor); g.restore();
    },
    _leg: function (g, k, J, yaw, pose) {
      var b = this.b, B = this.roupa.baixo, h = J['leg' + k][0], n = J['leg' + k][1], a = J['leg' + k][2], w = b.leg_w, lw = g.lw, sk = w * .74;
      var full = poly([h, n, a], false);
      g.stroke(full, INK, sk + 2 * lw, 1, 'butt'); g.stroke(full, this.f.pele.base, sk, 1, 'butt');
      var m = [lerp(a[0], n[0], .38), lerp(a[1], n[1], .38)], me = line(m[0], m[1], a[0], a[1]);
      g.stroke(me, INK, sk + 2 * lw, 1, 'butt'); g.stroke(me, this.roupa.meias, sk, 1, 'butt');
      var e = [lerp(n[0], a[0], .30), lerp(n[1], a[1], .30)], q = poly([h, n, e], false);
      g.stroke(q, INK, w * 1.06 + 2 * lw, 1, 'butt'); g.stroke(q, B.cor, w * 1.06, 1, 'butt');
      var u = unit(n, e);
      g.stroke(line(e[0] - u[1] * w * .53, e[1] + u[0] * w * .53, e[0] + u[1] * w * .53, e[1] - u[0] * w * .53), INK, lw, 1, 'square');
      var e2 = [e[0] - u[0] * 8, e[1] - u[1] * 8];
      g.stroke(line(e2[0] - u[1] * w * .5, e2[1] + u[0] * w * .5, e2[0] + u[1] * w * .5, e2[1] - u[0] * w * .5), B.cor2, lw * .7, 1, 'butt');
      this._shoe(g, a, yaw, pose['foot' + k]);
    },
    _shoe: function (g, a, yaw, pitch) {
      var b = this.b, S = this.roupa.sapato, h = b.shoe_h, w = b.leg_w, s = Math.sin(rad(yaw)), c = Math.cos(rad(yaw)), sd = s >= 0 ? 1 : -1, as = Math.abs(s);
      var L = lerp(w * 1.24, w * 1.75, as), fwd = s * w * .36, hh = h + 7;
      g.save(); g.translate(a[0], a[1] + h);
      if (pitch) {
        if (as > .3) g.rotate(pitch * sd * Math.min(1, as * 1.4), -sd * L * .1, -h * .2);
        else g.translate(0, -Math.abs(pitch) * .10);
      }
      var x0 = fwd - L / 2, toe = h * .62, heel = h * .5, rL = sd > 0 ? heel : toe, rR = sd > 0 ? toe : heel, p = new Path2D();
      if (as < .25) rL = rR = h * .6;
      if (as > .3 && sd < 0) {
        p.moveTo(x0 + L, -5); p.lineTo(x0 + L, -hh + rR); p.quadraticCurveTo(x0 + L, -hh, x0 + L - rR, -hh); p.lineTo(x0 + L * .52, -hh);
        p.quadraticCurveTo(x0 + L * .02, -hh * .85, x0, -h * .34); p.lineTo(x0, -4); p.quadraticCurveTo(x0, 0, x0 + 5, 0); p.lineTo(x0 + L - 5, 0); p.quadraticCurveTo(x0 + L, 0, x0 + L, -5);
      } else {
        p.moveTo(x0, -5); p.lineTo(x0, -hh + rL); p.quadraticCurveTo(x0, -hh, x0 + rL, -hh);
        if (as > .3) { p.lineTo(x0 + L * .48, -hh); p.quadraticCurveTo(x0 + L * .98, -hh * .85, x0 + L, -h * .34); }
        else { p.lineTo(x0 + L - rR, -hh); p.quadraticCurveTo(x0 + L, -hh, x0 + L, -hh + rR); }
        p.lineTo(x0 + L, -5); p.quadraticCurveTo(x0 + L, 0, x0 + L - 5, 0); p.lineTo(x0 + 5, 0); p.quadraticCurveTo(x0, 0, x0, -5);
      }
      p.closePath();
      g.fill(p, S.cor); g.save(); g.clip(p);
      g.fill(rr(x0 - 4, -h * .34, L + 8, h, 0), S.sola);
      if (c > -.2) { var cx = fwd * 1.1; for (var i = 0; i < 2; i++) g.stroke(line(cx - w * .2, -hh * .66 + i * 5 - 2, cx + w * .2, -hh * .66 + i * 5 - 2), S.sola, 2.4); }
      g.restore(); g.stroke(p); g.restore();
    },

    /* --------------------------------------------------- braços e mãos */
    _arm: function (g, k, J, yaw, pose) {
      var b = this.b, q = J['arm' + k], S = q[0], E = q[1], W = q[2], T = this.roupa.cima, aw = b.arm_w, fw = b.fore_w, skin = this.f.pele.base;
      function fore() { g.capsule(E[0], E[1], W[0], W[1], fw, skin); g.stroke(line(E[0], E[1], W[0], W[1]), skin, fw); }
      function sleeve() {
        g.capsule(S[0], S[1], E[0], E[1], aw, T.cor);
        var u = unit(S, E), d = aw * .22, m = [E[0] + u[0] * d, E[1] + u[1] * d];
        g.save(); g.clip(capPath(S, E, aw)); g.stroke(line(m[0] - u[1] * 40, m[1] + u[0] * 40, m[0] + u[1] * 40, m[1] - u[0] * 40), T.punho, 6, 1, 'butt'); g.restore();
        if (N.hypot(E[0] - S[0], E[1] - S[1]) > aw * .5) {
          var o = aw * .14;
          g.stroke(line(lerp(S[0], E[0], .22) - o, lerp(S[1], E[1], .22), lerp(S[0], E[0], .72) - o, lerp(S[1], E[1], .72)), '#FFFFFF', aw * .2, .26);
        }
      }
      var ang = Math.atan2(W[1] - E[1], W[0] - E[0]) * 180 / Math.PI - 90, fl = N.hypot(W[0] - E[0], W[1] - E[1]);
      if (W[2] > E[2] + 18) { sleeve(); fore(); } else { fore(); sleeve(); }
      var side = (k === 'R' ? -1 : 1) * (Math.cos(rad(yaw)) > -.2 ? 1 : -1);
      if (fl < b.arm_len[1] * .3) ang *= fl / (b.arm_len[1] * .3);
      this._hand(g, W, ang, side, pose['hand' + k]);
    },
    _hand: function (g, W, ang, side, forma) {
      var r = this.b.head_w * .096, sk = this.f.pele.base, lw = g.lw, base = r, fs = [], i, f;
      function dedo(a, L, w, x) { a = rad(a); x = x || 0; return [x * r, 0, x * r + Math.sin(a) * L * r, Math.cos(a) * L * r, (w || .42) * r]; }
      g.save(); g.translate(W[0], W[1]); g.rotate(ang); g.translate(0, r * .55);
      if (forma === 'relax') fs = [dedo(-side * 52, 1.16, .56)];
      else if (forma === 'aberta') { base = r * .92; fs = [-30, -10, 10, 30].map(function (a) { return dedo(a, 1.85, .46); }).concat([dedo(-side * 78, 1.5, .48)]); }
      else if (forma === 'apontar') fs = [dedo(0, 2.1, .5), dedo(-side * 62, 1.05, .5)];
      else if (forma === 'joinha') fs = [dedo(180 - side * 12, 1.9, .58, side * -.3)];
      else if (forma === 'paz') fs = [dedo(-14, 2, .46), dedo(14, 2, .46), dedo(-side * 62, 1, .5)];
      else if (forma === 'segurar') fs = [dedo(-side * 62, 1.12, .52)];
      else if (forma === 'punho') base = r * 1.05;
      for (i = 0; i < fs.length; i++) { f = fs[i]; g.stroke(line(f[0], f[1], f[2], f[3]), INK, f[4] + 2 * lw); }
      g.stroke(circ(0, 0, base), INK, 2 * lw);
      for (i = 0; i < fs.length; i++) { f = fs[i]; g.stroke(line(f[0], f[1], f[2], f[3]), sk, f[4]); }
      g.fill(circ(0, 0, base), sk);
      if (forma === 'punho' || forma === 'segurar' || forma === 'joinha')
        for (i = -1; i <= 1; i++) g.stroke(line(i * .42 * r, r * .25, i * .42 * r, r * .8), darker(this.f.pele.sombra, .25), lw * .55);
      g.restore();
    },

    /* --------------------------------------------------------- cabeça */
    /* Mola do cabelo: o topo atrasa em relação à cabeça, a raiz fica presa. */
    _mola: function (g, pose) {
      if (!pose.hair && !pose.hairY) return;
      var y0 = this.b.head_h * .06, k = Math.tan(rad(pose.hair)), e = 1 + pose.hairY;
      g.c.transform(1, 0, -k, e, k * y0, y0 * (1 - e));
    },
    _hairBack: function (g, yaw, pose) {
      var h = C.cabelo(yaw, this.b.head_w / 2, this.b.head_h / 2), lw = g.lw * .9;
      g.save(); this._mola(g, pose); g.stroke(h.tras, INK, lw * 2); g.fill(h.tras, darker(this.f.cabelo.cor, .14)); g.restore();
    },
    _hairFront: function (g, yaw, pose) {
      var h = C.cabelo(yaw, this.b.head_w / 2, this.b.head_h / 2), c = this.f.cabelo.cor, lw = g.lw * .9, ln = darker(c, .42);
      g.save(); this._mola(g, pose);
      g.stroke(h.frente, INK, lw * 2); g.fill(h.frente, c);
      g.save(); g.clip(h.frente);
      g.stroke(h.brilho, lighter(c, .2), this.b.head_w / 2 * .085, .5); g.stroke(h.linhas, ln, lw * .62, .8); g.restore();
      g.stroke(h.fios, ln, lw * .6, .7); g.restore();
    },
    _head: function (g, F, yaw, pose, t) {
      var b = this.b, rx = b.head_w / 2, ry = b.head_h / 2, f = this.f, skin = f.pele.base, shade = f.pele.sombra, self = this, sd;
      var a = Math.abs(yaw), sg = yaw >= 0 ? 1 : -1, yf = sg * (a <= 90 ? a * .78 : 70.2 + (a - 90) * 1.6), ny = pose.nod * ry * .009;
      function fp(fx, fy) {
        var w = Math.max(.2, C.meiaLargura(fy)) * rx, az = Math.asin(clamp(fx * rx / w, -1, 1)) + rad(yf);
        return [w * Math.sin(az), fy * rx + ny, Math.cos(az)];
      }
      function ear(sd) {
        var az = rad(sd * 90 + yaw), z = Math.cos(az); if (z < -.35) return;
        var r = rx * HS.ORELHA_R, ye = rx * HS.ORELHA_Y - ny * .6, w = r * (z < .3 ? 1 : .92), cx = rx * HS.ORELHA_X * Math.sin(az);
        g.shape(ell(cx, ye, w, r), skin);
        if (z < .3) g.fill(ell(cx - sd * w * .30, ye, w * .42, r * .52), shade, .55);
        else g.stroke(smooth([[cx - w * .1 * sd, ye - r * .5], [cx + w * .38 * sd, ye], [cx - w * .1 * sd, ye + r * .5]], false), darker(shade, .2), g.lw * .55);
      }
      for (sd = -1; sd <= 1; sd += 2) if (Math.cos(rad(sd * 90 + yaw)) < .3) ear(sd);
      // base da cabeça
      g.stroke(this._cab, INK, rx * HS.TRACO * 2); g.fill(this._cab, skin);
      var jw = new Path2D(), q1 = rx * (HS.QUEIXO_Y + .16);
      jw.moveTo(-rx * 1.2, q1); jw.quadraticCurveTo(0, rx * (HS.QUEIXO_Y - .16), rx * 1.2, q1); jw.lineTo(rx * 1.2, rx * 1.5); jw.lineTo(-rx * 1.2, rx * 1.5); jw.closePath();
      g.save(); g.clip(this._cab); g.fill(jw, shade, .30); g.restore();
      g.save(); g.clip(this._cabClip);
      // bochechas
      for (sd = -1; sd <= 1; sd += 2) {
        var c = fp(sd * HS.BOCHECHA[0], HS.BOCHECHA[1]);
        if (c[2] > .1 && F.blush > 0) g.fill(ell(c[0], c[1], rx * HS.BOCHECHA[2] * Math.max(.4, c[2]), rx * HS.BOCHECHA[3]), f.blush, Math.min(.6, .30 * F.blush));
      }
      // nariz
      if (a <= 45) {
        var nz = fp(0, HS.NARIZ_Y), nw = rx * HS.NARIZ_L, nh = rx * HS.NARIZ_H, off = Math.sin(rad(yf)) * nw * .9, nx = nz[0] + off;
        g.stroke(smooth([[nx - nw, nz[1]], [nx - nw * .45, nz[1] + nh * .82], [nx + nw * .45, nz[1] + nh * .82], [nx + nw, nz[1]]], false), darker(shade, .22), rx * HS.NARIZ_TRACO);
      }
      this._mouth(g, F, fp, rx, ry);
      g.restore();
      this._eyes(g, F, fp, rx, yf);
      for (sd = -1; sd <= 1; sd += 2) if (Math.cos(rad(sd * 90 + yaw)) >= .3) ear(sd);
      this._hairFront(g, yaw, pose);
      this._brows(g, F, fp, rx, ry);
    },

    _eyes: function (g, F, fp, rx, yf) {
      var r0 = rx * HS.OLHO_R, lw = g.lw, lo = rx * HS.OLHO_TRACO, skin = this.f.pele.base, shade = this.f.pele.sombra, sd;
      for (sd = -1; sd <= 1; sd += 2) {
        var e = fp(sd * HS.OLHO_X, HS.OLHO_Y); if (e[2] < .16) continue;
        var r = r0 * F.esc, wz = clamp(e[2] * 1.12, .42, 1), ab = F.ab, form = F.forma, p;
        g.save(); g.translate(e[0], e[1]); g.scale(wz, 1);
        if (F.wink && sd === -1) ab = Math.min(ab, 1 - F.wink);
        if (form === 'feliz' || (form === 'pisca_feliz' && sd === -1))
          g.stroke(smooth([[-r * .95, r * .22], [-r * .5, -r * .36], [0, -r * .52], [r * .5, -r * .36], [r * .95, r * .22]], false), INK, lw * 1.15);
        else if (form === 'aperto')
          g.stroke(poly([[sd * r * .75, -r * .5], [-sd * r * .45, 0], [sd * r * .75, r * .5]], false), INK, lw * 1.2);
        else if (form === 'fechado' || ab < .09)
          g.stroke(smooth([[-r * .95, -r * .05], [-r * .5, r * .28], [0, r * .38], [r * .5, r * .28], [r * .95, -r * .05]], false), INK, lw * 1.1);
        else {
          p = circ(0, 0, r);
          g.fill(p, '#FDFAF2'); g.save(); g.clip(p);
          var gx = clamp(F.gx - sd * F.verg, -1.15, 1.15);
          var ix = gx * r * .42 + Math.sin(rad(yf)) * r * .16, iy = F.gy * r * .42;
          var kk = rx * F.iris * (F.esc < 1 ? F.esc : 1);
          g.fill(circ(ix, iy, kk * HS.IRIS_R), this.f.olhos.iris); g.fill(circ(ix, iy, kk * HS.PUPILA_R), '#120C0A');
          var B1 = HS.BRILHO_1, B2 = HS.BRILHO_2;
          g.fill(circ(ix + B1[0] * kk, iy + B1[1] * kk, B1[2] * kk), '#FFFFFF'); g.fill(circ(ix + B2[0] * kk, iy + B2[1] * kk, B2[2] * kk), '#FFFFFF');
          if (ab < .985 || F.lid) {
            var yl = lerp(r * 1.02, -r * 1.05, clamp(ab)), dyy = Math.tan(rad(-F.lid * sd)) * r;
            g.fill(poly([[-r * 1.3, -r * 1.6], [r * 1.3, -r * 1.6], [r * 1.3, yl + dyy], [-r * 1.3, yl - dyy]]), shade);
            g.stroke(line(-r * 1.3, yl - dyy, r * 1.3, yl + dyy), INK, lw);
          }
          if (F.inf > .01) {
            var yi = lerp(r * 1.1, -r * .05, F.inf), lo2 = new Path2D(), li = new Path2D();
            lo2.moveTo(-r * 1.3, r * 1.6); lo2.lineTo(-r * 1.3, yi + r * .4); lo2.quadraticCurveTo(0, yi - r * .4, r * 1.3, yi + r * .4); lo2.lineTo(r * 1.3, r * 1.6); lo2.closePath();
            li.moveTo(-r * 1.3, yi + r * .4); li.quadraticCurveTo(0, yi - r * .4, r * 1.3, yi + r * .4);
            g.fill(lo2, skin); g.stroke(li, INK, lw * .8);
          }
          g.restore(); g.stroke(p, INK, lo);
        }
        g.restore();
      }
    },

    _brows: function (g, F, fp, rx, ry) {
      for (var sd = -1; sd <= 1; sd += 2) {
        var e = fp(sd * HS.OLHO_X, HS.SOBR_Y); if (e[2] < .16) continue;
        var y = e[1] - (ry * .12 * F.sy + F.sas * ry * .08 * (sd > 0 ? 1 : -1)), k = clamp(e[2] * 1.1, .4, 1);
        g.save(); g.translate(e[0], y); g.scale(k, 1); g.rotate(-F.sa * sd);
        g.stroke(smooth(HS.SOBR.map(function (p) { return [sd * p[0] * rx, p[1] * rx * F.sc]; }), false), this.f.sobrancelha.cor, rx * HS.SOBR_TRACO); g.restore();
      }
    },

    _mouth: function (g, F, fp, rx, ry) {
      var m = fp(F.mx, HS.BOCA_Y); if (m[2] < .12) return;
      var w = rx * F.mw, h = ry * F.mh, c = F.mc, k = clamp(m[2] * 1.05, .42, 1), lw = rx * HS.BOCA_TRACO, p;
      g.save(); g.translate(m[0], m[1] - h * .56); g.scale(k, 1);
      if (F.forma_boca === 'onda')
        g.stroke(smooth([[-w, 2], [-w * .5, -5], [0, 3], [w * .5, -5], [w, 2]], false), INK, lw);
      else if (h < ry * .025) {
        var dy = c * w * .62; p = new Path2D(); p.moveTo(-w, -dy * .5); p.quadraticCurveTo(0, dy * 1.1, w, -dy * .5); g.stroke(p, INK, lw * 1.02);
        p = new Path2D(); p.moveTo(-w * .42, dy * .42 + ry * .075); p.quadraticCurveTo(0, dy * .55 + ry * .105, w * .42, dy * .42 + ry * .075);
        g.stroke(p, darker(this.f.pele.sombra, .22), lw * .75, .8);
      } else {
        var cu = c * w * .42; p = new Path2D();
        if (w < rx * .19) p = ell(0, h * .2, Math.max(w, rx * .07), h * .62);
        else if (c < -.1) {
          p.moveTo(-w, h * .6); p.bezierCurveTo(-w * .9, -h * .25, -w * .4, -h * .45, 0, -h * .45); p.bezierCurveTo(w * .4, -h * .45, w * .9, -h * .25, w, h * .6);
          p.quadraticCurveTo(0, h * .32, -w, h * .6); p.closePath();
        } else {
          p.moveTo(-w, -cu); p.quadraticCurveTo(0, cu * .55, w, -cu); p.bezierCurveTo(w * .98, h * .55 - cu * .2, w * .55, h, 0, h);
          p.bezierCurveTo(-w * .55, h, -w * .98, h * .55 - cu * .2, -w, -cu); p.closePath();
        }
        g.fill(p, '#8C2333'); g.save(); g.clip(p);
        if (F.ml > 0) g.fill(ell(0, h * 1.02, w * .66, h * .50 * F.ml + 2), '#F0717B');
        if (F.mt > 0) {
          if (F.mt > 1.2) {
            g.fill(rr(-w * 1.2, -h, w * 2.4, h * 3, 0), '#FFFFFF'); g.stroke(line(-w, h * .32, w, h * .32), INK, lw * .5);
            for (var i = -3; i <= 3; i++) g.stroke(line(i * w * .28, -h, i * w * .28, h * 1.4), INK, lw * .4);
          } else {
            var q = h * .30 * F.mt, d = new Path2D(); d.moveTo(-w * 1.1, -h - cu); d.lineTo(w * 1.1, -h - cu); d.lineTo(w * 1.1, -cu + q); d.quadraticCurveTo(0, cu * .5 + q, -w * 1.1, -cu + q); d.closePath();
            g.fill(d, '#FFFFFF');
          }
        }
        g.restore(); g.stroke(p, INK, lw * .95);
      }
      g.restore();
    },

    /* --------------------------------------------- efeitos ao redor do rosto */
    _fx: function (g, fx, t, k) {
      var rx = this.b.head_w / 2, ry = this.b.head_h / 2, lw = g.lw, c = g.c, ga = c.globalAlpha;
      function texto(s, x, y, tam) {
        c.font = '700 ' + tam + 'px Poppins, "Figtree Variable", sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round';
        c.strokeStyle = INK; c.lineWidth = 14; c.strokeText(s, x, y); c.fillStyle = '#FFD54A'; c.fillText(s, x, y);
      }
      c.globalAlpha = ga * k;
      fx.forEach(function (f) {
        var i, q, x, y, al, p;
        if (f === 'susto') [-62, -40, -18, 18, 40, 62].forEach(function (a, i) {
          a = rad(a - 90); var r1 = rx * 1.36 + 4 * Math.sin(t * 20 + i), r2 = rx * 1.62;
          g.stroke(line(r1 * Math.cos(a), r1 * 1.08 * Math.sin(a), r2 * Math.cos(a), r2 * 1.08 * Math.sin(a)), INK, lw * 1.3);
        });
        else if (f === 'duvida') texto('?', rx * 1.05, -ry * .92 + 4 * Math.sin(t * 4), 62);
        else if (f === 'ideia') texto('!', rx, -ry * .95 - 4 * Math.abs(Math.sin(t * 5)), 66);
        else if (f === 'brilho') [[-1.2, -.8, 1], [1.25, -.5, .8], [1.05, -1.15, .6]].forEach(function (b, i) {
          q = b[2] * (.7 + .3 * Math.sin(t * 7 + i * 2)) * 15; x = b[0] * rx; y = b[1] * ry; p = new Path2D();
          p.moveTo(x, y - q); p.quadraticCurveTo(x, y, x + q, y); p.quadraticCurveTo(x, y, x, y + q); p.quadraticCurveTo(x, y, x - q, y); p.quadraticCurveTo(x, y, x, y - q); p.closePath();
          g.shape(p, '#FFD54A', lw * .8);
        });
        else if (f === 'notas') for (i = 0; i < 3; i++) {
          q = (t * .55 + i / 3) % 1; x = rx * (1.1 + .25 * Math.sin(q * 6 + i)); y = -ry * .5 - q * ry * 1.3; al = Math.min(1, (1 - q) * 2.2, q * 6);
          g.save(); g.translate(x, y); g.scale(.9);
          g.stroke(poly([[-2, 10], [-2, -14], [12, -17], [12, 6]], false), INK, 5, al); g.fill(ell(-7, 11, 7, 5.5), INK, al); g.fill(ell(7, 7, 7, 5.5), INK, al); g.restore();
        }
        else if (f === 'gota') {
          q = (t * 1.2) % 1; y = -ry * .62 + 16 * q; x = rx * .88; p = new Path2D();
          p.moveTo(x, y - 14); p.bezierCurveTo(x + 12, y + 6, x + 9, y + 15, x, y + 15); p.bezierCurveTo(x - 9, y + 15, x - 12, y + 6, x, y - 14); p.closePath();
          g.shape(p, '#9AD8F5', lw);
        }
      });
      c.globalAlpha = ga;
    }
  };

  function capPath(a, b, w) {
    var an = Math.atan2(b[1] - a[1], b[0] - a[0]), r = w / 2, p = new Path2D();
    p.arc(b[0], b[1], r, an - Math.PI / 2, an + Math.PI / 2); p.arc(a[0], a[1], r, an + Math.PI / 2, an + Math.PI * 1.5); p.closePath();
    return p;
  }

  return Rig;
})();
