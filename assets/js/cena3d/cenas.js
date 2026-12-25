/* ==========================================================================
   Cena 3D — as três cenas do site
     inicio   montanha de barras de equalizador, com o Arthur no meio do
              caminho e o tablet no topo
     tablet   o objeto da meta, para girar com o mouse ou o dedo
     medalha  a medalha da conquista, pendurada, que balança e gira
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.cenas = (function () {
  'use strict';
  var B = MDA.base, P = MDA.pecas, COR = P.COR, mola = B.mola, M = B.M, voz = MDA.voz;
  var ALT_ARTHUR = 4.1, UN = 440;                             // 4,1 unidades 3D = 440 unidades do rig
  var bandas = [0, 0, 0, 0, 0, 0], suave = [0, 0, 0, 0, 0, 0], energia = 0;

  function ouvirVoz(dt) {
    if (voz) voz.bandas(bandas); var k = 1 - Math.exp(-dt / .07), e = 0;
    for (var i = 0; i < 6; i++) { suave[i] += (bandas[i] - suave[i]) * k; e += suave[i] / 6; } energia = e;
  }
  function luzes(T, cena, som) {
    cena.add(new T.HemisphereLight('#FBF8FF', '#3A2766', .95));
    var d = new T.DirectionalLight('#FFFDF5', 2.7); d.castShadow = true; d.shadow.mapSize.set(som || 1536, som || 1536); d.shadow.bias = -.0006; d.shadow.normalBias = .03; d.shadow.radius = 5; cena.add(d); cena.add(d.target);
    var c = new T.DirectionalLight('#D9CBFF', 1.3); c.position.set(9, 5, -7); cena.add(c);
    return d;
  }

  /* ============================================================== início */
  function inicio(el, canvas, estacaoEl, op) {
    var painel = P.painel(), v = new Float32Array(0);
    var c = MDA.cena3d.registrar({
      el: el, canvas: canvas, maxDpr: 1.6, aoAparecer: op && op.aoAparecer,
      montar: function (T, env) {
        var cena = new T.Scene(); cena.environment = env; cena.environmentIntensity = .5; cena.fog = new T.Fog(COR.fundo, 15, 33);
        var cam = new T.PerspectiveCamera(26, 1, .5, 80), chave = luzes(T, cena); chave.position.set(-5.5, 10, 8.5); chave.target.position.set(1, 0, 0);
        var sc = chave.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 8; sc.bottom = -7; sc.near = 1; sc.far = 30;
        var lanterna = new T.PointLight('#EFE6FF', 20, 13, 1.7); lanterna.position.set(0, 3, 4.5); cena.add(lanterna);

        /* barras instanciadas: uma só chamada de desenho */
        var LARG = 1.6, PASSO = 1.94, ALT = 11, lista = [], i, j;
        for (i = -8; i <= 8; i++) lista.push({ i: i, x: i * PASSO, z: 0, fila: 0, h: M(-3), s: Math.random() });
        for (j = 1; j <= 3; j++) for (i = -9; i <= 9; i++) lista.push({ i: i, x: (i + (j % 2 ? .5 : 0)) * PASSO, z: -j * 2.15, fila: j, h: M(-3), s: Math.random() });
        var geo = new T.RoundedBoxGeometry(LARG, ALT, LARG, 5, .3);
        var mat = new T.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: .42, metalness: .02, clearcoat: .55, clearcoatRoughness: .28, envMapIntensity: .8 });
        var barras = new T.InstancedMesh(geo, mat, lista.length); barras.castShadow = barras.receiveShadow = true; cena.add(barras);
        var pico = 2, obj = new T.Object3D(), cor = new T.Color(), corB = new T.Color();
        function alvoAltura(b) {
          if (b.fila === 0) {
            if (b.i === 0) return 0;
            if (b.i > 0 && b.i <= pico) return (pico === 2 ? [0, .82, 1.75] : [0, 1.15])[b.i];
            if (b.i > pico) return (pico === 2 ? 1.75 : 1.15) - Math.pow(b.i - pico, 1.1) * 1.0;
            return -Math.pow(-b.i, 1.08) * .58;
          }
          var d = b.x - pico * PASSO * .8; return 1.1 + b.fila * .55 - Math.abs(d) * .26 + Math.sin(b.i * 2.3 + b.fila * 1.7) * .62;
        }
        function pintar() {
          lista.forEach(function (b, n) {
            if (b.fila === 0) {
              if (b.i === 0) cor.set('#FFFFFF');
              else if (b.i < 0) cor.set('#B7A3EC').lerp(corB.set('#6B4FA6'), Math.min(1, (-b.i - 1) / 4));
              else if (b.i === pico) cor.set('#F3EDFF'); else if (b.i < pico) cor.set('#D5C6FA'); else cor.set('#A48CE0').lerp(corB.set('#6B4FA6'), Math.min(1, (b.i - pico - 1) / 3));
            } else cor.set(['', '#9C85DA', '#8068BF', '#6A52A4'][b.fila]);
            barras.setColorAt(n, cor);
          }); barras.instanceColor.needsUpdate = true;
        }
        pintar();

        /* tablet no topo */
        var tab = P.tablet(T, env, painel.canvas), gTab = new T.Group(); gTab.add(tab.grupo); cena.add(gTab); tab.grupo.scale.setScalar(.92);
        var meta = MDA.servicos.metaLocal(), tTela = 0; B.ouvir('meta:mudou', function () { meta = MDA.servicos.metaLocal(); });
        /* silhueta invisível do Arthur: só existe para fazer sombra de verdade nas barras */
        var fant = new T.Group(), inv = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
        var cabeca = new T.Mesh(new T.SphereGeometry(.78, 20, 16), inv), tronco = new T.Mesh(new T.CapsuleGeometry(.42, 1.5, 6, 14), inv); cabeca.position.y = 3.15; tronco.position.y = 1.2; tronco.scale.z = .55; cabeca.scale.z = .6;
        cabeca.castShadow = tronco.castShadow = true; fant.add(cabeca); fant.add(tronco); fant.position.z = .15; cena.add(fant);
        var po = P.particulas(T, innerWidth < 700 ? 70 : 170, { w: 26, h: 11, d: 9, x: 1, y: -2.5, z: -.5 }); cena.add(po);

        var base = { x: 0, y: 0, d: 18 }, pitch = -.13, vv = new T.Vector3(), pe = new T.Vector3(0, 0, .28), topo = new T.Vector3(0, ALT_ARTHUR, .28), vaga = { ax: .22, ay: -.62 }, tempo = 0, girar = M(0), sub = M(0);
        function porCamera(px, py, rol) {
          var d = base.d * (1 - .14 * rol), y = base.y + rol * 1.5;
          cam.position.set(base.x + px * .55, y - Math.sin(pitch) * d + py * .32, Math.cos(pitch) * d); cam.lookAt(base.x + px * .1 + rol * 1.1, y + rol * .4, 0); cam.updateMatrixWorld();
        }
        function projetar(p, W, H) { vv.copy(p).project(cam); return [(vv.x * .5 + .5) * W, (.5 - vv.y * .5) * H]; }
        var restA = 0;
        return {
          cena: cena, camera: cam,
          medir: function (w, h) {
            var a = w / h, alto = a < .82, visH;
            if (alto) {                                                        // celular em pé: ele começa logo abaixo dos botões
              var tx = el.parentNode.querySelector('.inicio__texto'), livre = tx ? h * .8425 - (tx.offsetTop + tx.offsetHeight) - 18 : 1e4;
              visH = 4.1 * h / Math.max(h * .2, Math.min(h * .335, w * .74, livre)); vaga = { ax: -.40, ay: -.685 };
            }
            else { visH = Math.max(8.5, 4.1 * h / Math.min(h * .5, w * .36)); vaga = { ax: Math.min(.585, 1 - 5.2 / (visH * a)) * 2 - 1, ay: -.6 }; /* o tablet sempre cabe à direita */ }
            var np = alto ? 1 : 2; if (np !== pico) { pico = np; pintar(); }
            cam.aspect = a; cam.updateProjectionMatrix(); base.d = visH / 2 / Math.tan(13 * Math.PI / 180); base.x = 0; base.y = 1.5;
            for (var n = 0; n < 7; n++) { porCamera(0, 0, 0); vv.copy(pe).project(cam); base.x += (vv.x - vaga.ax) * visH * a / 2; base.y += (vv.y - vaga.ay) * visH / 2; }
            porCamera(0, 0, 0); var A = projetar(pe, w, h)[1] - projetar(topo, w, h)[1]; restA = A;
            if (estacaoEl) { estacaoEl.style.setProperty('--arthur', A.toFixed(1) + 'px'); if (MDA.estacoes) MDA.estacoes.medir(); }
            po.material.uniforms.px.value = c.ph / 100 * .62;
            cena.fog.near = base.d - 1; cena.fog.far = base.d + 14;
          },
          atualizar: function (dt, t, q) {
            tempo += dt; ouvirVoz(dt); var rol = Math.max(0, Math.min(1.1, q.rolagem));
            porCamera(q.px, q.py, rol);
            var entrada = Math.min(1, tempo / .9), parado = B.pref.reduzir;
            for (var n = 0; n < lista.length; n++) {
              var b = lista[n], h = alvoAltura(b);
              if (b.i || b.fila) {
                h += parado ? 0 : Math.sin(t * (.55 + b.s * .5) + b.s * 9) * (b.fila ? .2 : .07);
                h += suave[(Math.abs(b.i) + b.fila * 2) % 6] * (b.fila ? 1.25 : .5);
              }
              var atraso = Math.abs(b.i) * .05 + b.fila * .08;
              if (parado) b.h.x = h; else mola(b.h, tempo > atraso ? h : -3.4, b.i || b.fila ? 8.5 : 9, b.fila ? .7 : .78, dt);
              if (!b.i && !b.fila && tempo > 1.6) b.h.x = 0;                              // o pódio do Arthur não balança
              obj.position.set(b.x, b.h.x - ALT / 2, b.z); obj.updateMatrix(); barras.setMatrixAt(n, obj.matrix);
            }
            barras.instanceMatrix.needsUpdate = true;
            var topoB = pico === 2 ? 1.75 : 1.15;
            mola(girar, q.px * .42 + rol * 2.6, 5, .8, dt); mola(sub, entrada >= 1 || parado ? 0 : 6, 6, .62, dt);
            gTab.position.set(pico * PASSO, topoB + 1.84 + sub.x + (parado ? 0 : Math.sin(t * .9) * .1), .1);
            gTab.rotation.set(-.05 + q.py * -.16, -.34 + girar.x + (parado ? 0 : Math.sin(t * .5) * .08), .06 + (parado ? 0 : Math.sin(t * .7) * .02));
            tTela -= dt; if (tTela <= 0) { tTela = .055; painel.desenhar(meta, t); tab.textura.needsUpdate = true; } tab.escrever(painel.ponta(t), t);
            lanterna.position.set(base.x + q.px * 5.5, 2.4 + q.py * 2.6, 4.6); lanterna.intensity = 17 + energia * 24;
            var E = MDA.estacoes, aqui = E && E.ativa && E.ativa.nome === 'inicio' && E.estado === 'aqui'; fant.visible = !!aqui;
            if (aqui) { fant.position.y = E.arthur.altura.x / UN * ALT_ARTHUR; if (E.arthur.J) { cabeca.position.x = E.arthur.J.head[0] / UN * ALT_ARTHUR; } }
            var u = po.material.uniforms; u.t.value = t; u.voz.value = energia; u.pt.value.set(base.x + q.px * base.d * .23 * cam.aspect, base.y + q.py * base.d * .23, 1);
          },
          /* cola o Arthur (DOM) no pódio (3D) usando a mesma câmera, no mesmo quadro */
          posicionar: function () {
            if (!estacaoEl) return; var a = projetar(pe, c.w, c.h), b = projetar(topo, c.w, c.h), s = (a[1] - b[1]) / (restA || 1);
            estacaoEl.style.transform = 'translate(' + (a[0] - restA / 2).toFixed(2) + 'px,' + (a[1] - restA).toFixed(2) + 'px) scale(' + s.toFixed(4) + ')';
          }
        };
      }
    });
    return c;
  }

  /* ============================================================== tablet */
  function tablet(el, canvas) {
    var painel = P.painel(), arr = { on: false, x: 0, y: 0 }, giro = M(-.42), incl = M(.05), alvoG = -.42, alvoI = .05, solto = 0, vel = 0;
    el.addEventListener('pointerdown', function (e) { arr.on = true; arr.x = e.clientX; arr.y = e.clientY; vel = 0; try { el.setPointerCapture(e.pointerId); } catch (x) { } el.classList.add('pegando'); MDA.dialogos && MDA.dialogos.disparar('tablet', true); });
    el.addEventListener('pointermove', function (e) { if (!arr.on) return; var dx = e.clientX - arr.x; arr.x = e.clientX; alvoG += dx * .0125; vel = dx * .0125; alvoI = Math.max(-.5, Math.min(.5, alvoI + (e.clientY - arr.y) * .004)); arr.y = e.clientY; });
    function solta() { arr.on = false; solto = 0; el.classList.remove('pegando'); alvoG += vel * 9; }
    el.addEventListener('pointerup', solta); el.addEventListener('pointercancel', solta);
    el.addEventListener('keydown', function (e) { var k = { ArrowLeft: -.4, ArrowRight: .4 }[e.key]; if (k) { alvoG += k; solto = 0; e.preventDefault(); } });
    return MDA.cena3d.registrar({
      el: el, canvas: canvas, maxDpr: 2,
      montar: function (T, env) {
        var cena = new T.Scene(); cena.environment = env; cena.environmentIntensity = .85;
        var cam = new T.PerspectiveCamera(24, 1, .5, 60), chave = luzes(T, cena, 1024); chave.position.set(-3.5, 7, 6.5); chave.target.position.set(0, .4, 0); chave.intensity = 2.4;
        var sc = chave.shadow.camera; sc.left = -4; sc.right = 4; sc.top = 4; sc.bottom = -4; sc.near = 1; sc.far = 20;
        var tab = P.tablet(T, env, painel.canvas), g = new T.Group(); g.add(tab.grupo); cena.add(g);
        var geo = new T.RoundedBoxGeometry(.86, 5, .86, 5, .2), pes = [];
        [[-2, -.62, '#5A3F92'], [-1, -.22, '#8E72D0'], [0, .06, '#C9B8F5'], [1, -.22, '#8E72D0'], [2, -.62, '#5A3F92']].forEach(function (q, i) {
          var m = new T.Mesh(geo, new T.MeshPhysicalMaterial({ color: q[2], roughness: .4, clearcoat: .6, clearcoatRoughness: .25 })); m.castShadow = m.receiveShadow = true; cena.add(m); pes.push({ m: m, x: q[0] * 1.03, h: q[1], s: M(-1.4), i: i });
        });
        var tempo = 0, tTela = 0, meta = MDA.servicos.metaLocal(); B.ouvir('meta:mudou', function () { meta = MDA.servicos.metaLocal(); });
        return {
          cena: cena, camera: cam, pedeQuadro: true,
          medir: function (w, h) { var a = w / h, v = Math.max(5.35, 5.5 / a), d = v / 2 / Math.tan(12 * Math.PI / 180); cam.position.set(0, 1.55, d); cam.lookAt(0, 1.02, 0); },
          atualizar: function (dt, t, q) {
            tempo += dt; ouvirVoz(dt); solto += arr.on ? 0 : dt; if (!arr.on && solto > 2.6 && Math.abs(alvoG % (Math.PI * 2)) > .5) { alvoG = Math.round(alvoG / (Math.PI * 2)) * Math.PI * 2 - .3; alvoI = .05; }
            mola(giro, alvoG + (arr.on ? 0 : q.px * .22 + Math.sin(t * .5) * .07), 9, .75, dt); mola(incl, alvoI + (arr.on ? 0 : -q.py * .1), 9, .8, dt);
            g.rotation.set(incl.x, giro.x, Math.sin(t * .6) * .015); g.position.y = 1.84 + Math.sin(t * .95) * .06;
            pes.forEach(function (p) { mola(p.s, p.h + (B.pref.reduzir ? 0 : Math.sin(t * .8 + p.i) * .035) + suave[p.i] * .22, 9, .6, dt); p.m.position.set(p.x, p.s.x - 2.5 - .0, 0); });
            tTela -= dt; if (tTela <= 0) { tTela = .033; painel.desenhar(meta, t); tab.textura.needsUpdate = true; } tab.escrever(painel.ponta(t), t);
          }
        };
      }
    });
  }

  /* ============================================================= medalha */
  function medalha(el, canvas, botao) {
    var empurra = 0, gira = 0, brilhou = 0;
    function acertar() { gira += Math.PI * 4; brilhou = 1; empurra += 1.5; }
    botao.addEventListener('click', function () { acertar(); MDA.dialogos && MDA.dialogos.disparar('medalha', true); });
    el.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') empurra += Math.max(-.12, Math.min(.12, (e.movementX || 0) * .004)); });
    return MDA.cena3d.registrar({
      el: el, canvas: canvas, maxDpr: 2,
      montar: function (T, env) {
        var cena = new T.Scene(); cena.environment = env; cena.environmentIntensity = 1;
        var cam = new T.PerspectiveCamera(24, 1, .5, 60), chave = luzes(T, cena, 1024); chave.position.set(-3, 5, 7); chave.intensity = 2.2; var sc = chave.shadow.camera; sc.left = -3; sc.right = 3; sc.top = 4; sc.bottom = -3; sc.near = 1; sc.far = 20;
        var ponto = new T.PointLight('#E4D6FF', 16, 12, 1.6); cena.add(ponto);
        var md = P.medalha(T, env), eixo = new T.Group(); eixo.position.y = 3.35; md.grupo.position.y = -3.35; eixo.add(md.grupo); cena.add(eixo);
        var po = P.particulas(T, 60, { w: 7, h: 6.5, d: 3, x: 0, y: -2.6, z: -.6 }); cena.add(po); po.material.uniforms.centro.value.set(0, -.2, 0);
        var ang = M(.16), rot = M(0), surto = 0;
        return {
          cena: cena, camera: cam, pedeQuadro: true,
          medir: function (w, h) { var a = w / h, v = Math.max(5.1, 3.7 / a), d = v / 2 / Math.tan(12 * Math.PI / 180); cam.position.set(0, .72, d); cam.lookAt(0, .72, 0); po.material.uniforms.px.value = h * Math.min(2, devicePixelRatio || 1) / 100 * .5; },
          atualizar: function (dt, t, q) {
            ang.v += empurra * .9; empurra = 0; mola(ang, B.pref.reduzir ? 0 : Math.sin(t * .8) * .035, 2.7, .07, dt); ang.x = Math.max(-.5, Math.min(.5, ang.x));
            mola(rot, gira + q.px * .55 + Math.sin(t * .6) * .22, 3.6, .72, dt); surto += (brilhou - surto) * (1 - Math.exp(-dt * 12)); brilhou *= Math.exp(-dt * 2.4);
            eixo.rotation.z = ang.x; md.moeda.rotation.y = rot.x; md.grupo.rotation.x = -q.py * .06;
            ponto.position.set(q.px * 3, 1 + q.py * 2, 3.2); ponto.intensity = 12 + surto * 40;
            var u = po.material.uniforms; u.t.value = t; u.surto.value = surto; u.pt.value.set(q.px * 2, q.py * 2.4, 0);
          }
        };
      }
    });
  }

  return { inicio: inicio, tablet: tablet, medalha: medalha };
})();
