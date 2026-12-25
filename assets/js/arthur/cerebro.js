/* ==========================================================================
   Arthur — cérebro
   Junta tudo o que faz ele parecer vivo e devolve, a cada quadro, a pose e o
   rosto que o rig desenha:
     olhar      os olhos chegam antes, a cabeça vem depois, o corpo por último
     piscar     intervalos irregulares, piscada dupla, piscada na virada do olhar
     respirar   base "parado" do kit, com balanço de peso
     reagir     mouse rápido, mouse perto do rosto, hover, clique, rolagem
     expressar  mistura contínua entre as 28 expressões do kit
     falar      a boca vem da voz; o corpo gesticula junto
   Nada muda de valor de uma vez: tudo passa por molas.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.Cerebro = (function () {
  'use strict';
  var N = MDA.nucleo, B = MDA.base, D = MDA.arthurDados, Mv = MDA.movimento, clamp = N.clamp, lerp = N.lerp, mola = B.mola, M = B.M;
  var FACE0 = MDA.Rig.FACE;
  var NUM = ['lid', 'inf', 'iris', 'esc', 'sy', 'sa', 'sc', 'sas', 'mw', 'mh', 'mc', 'mt', 'ml', 'mx', 'blush'];
  var BOCA = { mw: 1, mh: 1, mc: 1, mt: 1, ml: 1 };
  function ale(a, b) { return a + Math.random() * (b - a); }

  function Cerebro() {
    this.t = 0;
    this.expr = 'sorriso'; this.exprAte = 0; this.forma = 'normal'; this.fx = []; this.fxK = 0; this.fxAlvo = [];
    this.face = Object.assign({}, FACE0, D.expressoes.sorriso);
    this.olho = { x: M(), y: M() }; this.cab = { yaw: M(), nod: M(), tilt: M() }; this.corpo = { tilt: M(), lean: M() };
    this.verg = M(); this.cabelo = M(); this.cabeloY = M(); this.surto = M(); this.altura = M(); this.estica = M(1);
    this.alvo = { x: 0, y: 0 }; this.interesse = null; this.passeio = { x: 0, y: 0, ate: 0 }; this.micro = { x: 0, y: 0, ate: 0 };
    this.pisca = { t: 1.2, k: 0, fase: -1, dupla: false }; this.wink = M();
    this.gestos = []; this.fase = Math.random(); this.agito = 0; this.tedio = 0;
    this.yaw = M(); this.yawAlvo = 0; this.andando = null; this.passo = 0; this.eq = [14, 26, 38, 22, 32, 16];
    this.bandas = [0, 0, 0, 0, 0, 0]; this.sentado = false; this.hover = 0; this.hoverAlvo = 0; this.ultYaw = 0;
  }

  Cerebro.prototype = {
    /* -------------------------------------------------------- comandos */
    sentir: function (expr, dur, fx) {
      if (!D.expressoes[expr]) return;
      this.expr = expr; this.exprAte = dur ? this.t + dur : Infinity;
      if (fx) { this.fxAlvo = fx; this.fxAte = this.t + (dur || 2); }
    },
    humor: function (expr) { this.exprBase = expr; if (this.exprAte === Infinity) this.expr = expr; },
    /* gesto do kit por cima da pose. vezes = quantos ciclos, para animações em laço */
    gesto: function (nome, vezes, peso, rapidez) {
      var a = D.corpo[nome]; if (!a || (B.pref.reduzir && nome !== 'acenar')) return;
      this.gestos.forEach(function (g) { g.sair = true; });
      this.gestos.push({ a: a, nome: nome, t: 0, w: 0, peso: peso || 1, dur: a.duracao / (rapidez || 1), total: a.duracao / (rapidez || 1) * (a.loop ? (vezes || 1) : 1), sair: false });
    },
    pararGestos: function () { this.gestos.forEach(function (g) { g.sair = true; }); },
    olharPara: function (el, dur) { this.interesse = el ? { el: el, ate: this.t + (dur || 1.6) } : null; },
    piscar: function () { if (this.pisca.fase < 0) this.pisca.fase = 0; },
    piscadela: function () { this.winkAte = this.t + .5; },
    susto: function (forca) { this.surto.v += 9 * (forca || 1); this.piscar(); },
    /* pulo vertical: impulso em unidades do rig por segundo */
    impulso: function (v) { this.altura.v += v; },

    /* ----------------------------------------------------------- olhar */
    _olhar: function (dt, op) {
      var pt = B.ponteiro, t = this.t, agora = performance.now(), c = op.cabeca, x = 0, y = 0, self = this, modo;
      function vetor(px, py) {
        var dx = px - c.x, dy = py - c.y, K = op.escala * 330;              // K = distância que já conta como "bem ao lado"
        x = dx / Math.sqrt(dx * dx + K * K); y = dy / Math.sqrt(dy * dy + K * K * .8);
        return Math.sqrt(dx * dx + dy * dy) / (op.escala * 77);              // distância em "meias cabeças"
      }
      var perto = 9, recente = agora - pt.quando < (pt.toque ? 1500 : 4200);
      if (this.interesse && (t > this.interesse.ate || !this.interesse.el.isConnected)) this.interesse = null;
      if (this.interesse) {
        var r = this.interesse.el.getBoundingClientRect(); vetor(r.left + r.width / 2, r.top + Math.min(r.height / 2, 160)); modo = 'elemento';
      } else if (this.andando) { x = this.andando.dir * .75; y = .05; modo = 'andar'; }
      else if (pt.dentro && recente && !op.ignorarPonteiro) { perto = vetor(pt.x, pt.y); modo = 'ponteiro'; }
      else {
        modo = 'passeio';
        if (t > this.passeio.ate) {
          var s = Math.random(), alvos = op.alvos || [];
          if (s < .5) { this.passeio.x = 0; this.passeio.y = .04; this.passeio.el = null; this.passeio.ate = t + ale(1.6, 3.4); }          // olha para o visitante
          else if (s < .8 && alvos.length) { this.passeio.el = alvos[Math.floor(Math.random() * alvos.length)]; this.passeio.ate = t + ale(1, 2.2); }
          else { this.passeio.el = null; this.passeio.x = ale(-.8, .8); this.passeio.y = ale(-.5, .35); this.passeio.ate = t + ale(.7, 1.8); }
        }
        if (this.passeio.el && this.passeio.el.isConnected) { var q = this.passeio.el.getBoundingClientRect(); vetor(q.left + q.width / 2, q.top + q.height / 2); }
        else { x = this.passeio.x; y = this.passeio.y; }
        /* rolando a página: os olhos acompanham o movimento */
        y = clamp(y + clamp((op.rolagem || 0) / 2600, -.5, .5), -1, 1);
      }
      /* falando, ele alterna entre o alvo e o visitante */
      if (MDA.voz.falando && modo !== 'elemento') { var v = .5 + .5 * Math.sin(t * 1.1); x *= lerp(.45, 1, v); y *= lerp(.4, 1, v); }
      if (t > this.micro.ate) { this.micro.x = ale(-.045, .045); this.micro.y = ale(-.035, .035); this.micro.ate = t + ale(.35, 1.7); }
      this.modo = modo; this.perto = perto;

      var salto = Math.abs(x - this.alvo.x) + Math.abs(y - this.alvo.y);
      if (salto > .85 && Math.random() < .7) this.piscar();                  // pessoas piscam quando viram o olhar
      this.alvo.x = x; this.alvo.y = y;

      var fraco = B.pref.reduzir ? .35 : 1;
      mola(this.cab.yaw, clamp(x * 24, -21, 21) * fraco, 6.2, .82, dt);
      mola(this.cab.nod, clamp(y * 11, -8, 9) * fraco, 6.6, .85, dt);
      mola(this.cab.tilt, (x * 3.4 + (this.expr === 'curioso' || this.expr === 'confuso' ? 6 : 0)) * fraco, 4.6, .8, dt);
      mola(this.corpo.tilt, x * 1.9 * fraco, 3.4, .9, dt);
      /* os olhos completam o que a cabeça ainda não virou */
      var jaX = this.cab.yaw.x / 24, jaY = this.cab.nod.x / 11;
      mola(this.olho.x, clamp(x * .95 + (x - jaX) * .55 + this.micro.x, -1.1, 1.1), 27, 1, dt);
      mola(this.olho.y, clamp(y * .92 + (y - jaY) * .5 + this.micro.y, -1, 1), 27, 1, dt);
      mola(this.verg, modo === 'ponteiro' ? clamp((1.9 - perto) * .3, 0, .34) : 0, 14, 1, dt);   // mouse no nariz: fica vesgo
    },

    /* --------------------------------------------------------- reações */
    _reagir: function (dt) {
      var pt = B.ponteiro;
      if (this.modo === 'ponteiro' && !pt.toque) {
        this.agito = Math.max(0, this.agito + (clamp(pt.vel / 2600, 0, 1.4) - .32) * dt * 1.5);
        if (pt.vel > 2400 && this.perto < 3.2 && this.t > (this.naoSusto || 0)) { this.naoSusto = this.t + 5; this.susto(.8); }   // passou voando na frente dele
        if (this.agito > 2.3) { this.agito = 0; this.sentir('desconfiado', 2.4); B.emitir('arthur:agito'); }
      } else this.agito = Math.max(0, this.agito - dt);
      mola(this.surto, 0, 9, .55, dt);
      this.hover += (this.hoverAlvo - this.hover) * (1 - Math.exp(-dt * 9));
    },

    /* ---------------------------------------------------------- piscar */
    _piscar: function (dt) {
      var p = this.pisca;
      if (this.forma === 'pisca_feliz' || (D.expressoes[this.expr] || {}).forma === 'pisca_feliz') { if (p.fase < 0) p.t = Math.max(p.t, .6); }   // já está piscando um olho
      if (p.fase < 0) { p.t -= dt; if (p.t <= 0) p.fase = 0; return 1; }
      p.fase += dt / .17;
      if (p.fase >= 1) { p.fase = -1; if (!p.dupla && Math.random() < .16) { p.dupla = true; p.t = .07; } else { p.dupla = false; p.t = ale(1.7, 5.2); } return 1; }
      var a = Mv.mixv(1, 0, clamp(p.fase / .42)), b = clamp((p.fase - .58) / .42);
      return p.fase < .58 ? a : N.EASES.out(b);
    },

    /* ------------------------------------------------------------ rosto */
    _rosto: function (dt, ab) {
      var f = this.face, self = this;
      if (this.t > this.exprAte) { this.expr = this.exprBase || 'sorriso'; this.exprAte = Infinity; }
      var alvo = Object.assign({}, FACE0, D.expressoes[this.expr]), k = 1 - Math.exp(-dt / .075), fala = MDA.voz.boca();
      /* troca de forma do olho (aberto, aperto, arco) escondida numa piscada */
      if (alvo.forma !== this.forma) { if (this.pisca.fase < 0) { this.pisca.fase = .2; } if (ab < .25) this.forma = alvo.forma; }
      NUM.forEach(function (c) {
        if (fala && BOCA[c]) return;
        var v = alvo[c]; if (typeof v !== 'number') v = FACE0[c];
        f[c] += (v - f[c]) * k;
      });
      if (fala) {
        var kb = 1 - Math.exp(-dt / .022), alegre = alvo.mc > .3 ? .12 : 0;
        f.mw += (fala.mw * (this.expr === 'gargalhada' || this.expr === 'encantado' ? 1.08 : 1) - f.mw) * kb; f.mh += (fala.mh - f.mh) * kb; f.mc += (fala.mc + alegre - f.mc) * kb; f.mt += (fala.mt - f.mt) * kb; f.ml += (fala.ml - f.ml) * kb;
        this.enfase = lerp(this.enfase || 0, fala.energia, 1 - Math.exp(-dt / .09));
      } else this.enfase = lerp(this.enfase || 0, 0, k);
      var s = this.surto.x, sai = Object.assign({}, f);
      sai.forma = this.forma; sai.forma_boca = fala ? '' : alvo.forma_boca || '';
      sai.ab = Math.min(alvo.ab === undefined ? 1 : lerp(1, alvo.ab, 1), ab);
      sai.esc = f.esc * (1 + clamp(s, -.4, 1) * .13); sai.iris = f.iris * (1 - clamp(s, 0, 1) * .12) * (1 + this.hover * .07);
      sai.sy = f.sy + clamp(s, -.5, 1.2) * .7 + (this.enfase || 0) * .38 + this.hover * .15 - this.alvo.y * .22;
      sai.blush = f.blush + this.hover * .5;
      mola(this.wink, this.winkAte > this.t ? 1 : 0, 26, 1, dt); sai.wink = Math.max(clamp(this.wink.x), alvo.wink || 0);
      sai.gx = this.olho.x.x + (Math.abs(alvo.gx) > .2 ? alvo.gx * .5 : 0); sai.gy = this.olho.y.x + (Math.abs(alvo.gy) > .2 ? alvo.gy * .5 : 0); sai.verg = this.verg.x;
      if (this.fxAte && this.t > this.fxAte) { this.fxAlvo = []; this.fxAte = 0; }
      if (this.fxAlvo.length) { if (this.fx !== this.fxAlvo && this.fxK < .05) this.fx = this.fxAlvo; }
      this.fxK += ((this.fxAlvo.length && this.fx === this.fxAlvo ? 1 : 0) - this.fxK) * (1 - Math.exp(-dt / .09));
      sai.fx = this.fxK > .03 ? this.fx : [];
      return sai;
    },

    /* ------------------------------------------------------------- corpo */
    _corpo: function (dt) {
      var t = this.t, base = this.sentado ? D.corpo.sentado : D.corpo.parado, parado = B.pref.reduzir, i, g;
      if (!parado) this.fase += dt / base.duracao;
      var pose = Mv.amostra(base, this.fase);
      if (this.andando) {
        this.passo += dt * this.andando.ritmo; var an = Mv.amostra(D.corpo.andar_feliz, this.passo);
        this.andando.w += (1 - this.andando.w) * (1 - Math.exp(-dt * 11)); pose = Mv.mistura(pose, an, this.andando.w);
      } else if (this.pes) { this.pes *= Math.exp(-dt * 12); if (this.pes < .01) this.pes = 0; else pose = Mv.mistura(pose, Mv.amostra(D.corpo.andar_feliz, this.passo), this.pes); }
      for (i = 0; i < this.gestos.length; i++) {
        g = this.gestos[i]; g.t += dt; if (g.t > g.total - (g.a.loop ? .16 : 0)) g.sair = true;
        g.w += ((g.sair ? 0 : g.peso) - g.w) * (1 - Math.exp(-dt / (g.sair ? .085 : .07)));
        if (this.sentado) { var c = Mv.amostra(g.a, g.t / g.dur); delete c.legR; delete c.legL; delete c.dy; delete c.footR; delete c.footL; pose = Mv.mistura(pose, c, g.w); }
        else pose = Mv.mistura(pose, Mv.amostra(g.a, g.t / g.dur), g.w);
      }
      this.gestos = this.gestos.filter(function (q) { return !(q.sair && q.w < .02); });

      var turnAnim = (pose.turn || 0) * .45, e = this.enfase || 0, s = this.surto.x;
      pose.turn = clamp(this.cab.yaw.x + turnAnim, -26, 26);
      pose.nod = (pose.nod || 0) + this.cab.nod.x + e * 2.4 - s * 3.2;
      pose.htilt = (pose.htilt || 0) + this.cab.tilt.x;
      pose.tilt = (pose.tilt || 0) + this.corpo.tilt.x + (parado ? 0 : Math.sin(t * .47) * .55);
      pose.lean = (pose.lean || 0) - s * 7 + e * 1.4;
      pose.sq = (pose.sq || 0) - e * .012 - clamp(s, -.3, 1) * .03;

      /* salto físico: sobe com impulso, cai com gravidade, amassa ao pousar */
      var h = this.altura;
      if (h.x > 0 || h.v > 0) {
        h.v -= 2600 * dt; h.x += h.v * dt;
        if (h.x <= 0) { var q = clamp(-h.v / 1100, 0, 1); h.x = 0; h.v = 0; this.estica.v -= 5.2 * q; if (this.aoPousar) { var ap = this.aoPousar; this.aoPousar = null; ap(q); } }
      }
      if (h.x < 0) h.x = 0;
      mola(this.estica, 1 + clamp(h.v / 6200, -.06, .1), 21, .42, dt);
      var ey = clamp(this.estica.x, .8, 1.16); pose.sy2 = ey; pose.sx = 1 + (1 - ey) * .62; pose.dy = (pose.dy || 0) + h.x;

      /* mola do cabelo: reage à velocidade da cabeça e ao sobe e desce */
      var yv = (pose.turn - this.ultYaw) / Math.max(dt, .004); this.ultYaw = pose.turn;
      mola(this.cabelo, clamp(-yv * .035 - (this.andando ? this.andando.dir * 1.6 : 0) - this.corpo.tilt.v * .25, -6, 6), 13, .3, dt);
      mola(this.cabeloY, clamp(-h.v / 5200 + (1 - ey) * .35, -.07, .1), 15, .34, dt);
      pose.hair = parado ? 0 : this.cabelo.x; pose.hairY = parado ? 0 : this.cabeloY.x;
      mola(this.yaw, this.yawAlvo, 11, 1, dt);
      return pose;
    },

    /* a estampa da camiseta é um equalizador: ele acende com a voz */
    _camiseta: function (dt) {
      var b = MDA.voz.bandas(this.bandas), base = [14, 26, 38, 22, 32, 16], k = 1 - Math.exp(-dt / .05), f = MDA.voz.falando;
      for (var i = 0; i < 6; i++) this.eq[i] += ((f ? 9 + b[i] * 33 : base[i]) - this.eq[i]) * k;
    },

    atualizar: function (dt, op) {
      this.t += dt;
      this._olhar(dt, op); this._reagir(dt);
      var ab = this._piscar(dt), rosto = this._rosto(dt, ab), pose = this._corpo(dt);
      this._camiseta(dt);
      return { pose: pose, rosto: rosto, yaw: this.yaw.x, t: this.t, fxK: this.fxK };
    }
  };
  return Cerebro;
})();
