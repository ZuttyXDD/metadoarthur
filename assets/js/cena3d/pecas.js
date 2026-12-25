/* ==========================================================================
   Cena 3D — peças modeladas por código
   Nada aqui vem de modelo pronto: barras, tablet, medalha e partículas são
   construídos com geometria procedural.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.pecas = (function () {
  'use strict';
  var COR = { fundo: '#4B3278', noite: '#35225A', violeta: '#6B49A8', lilas: '#8E7BC8', lavanda: '#BDA9F2', nevoa: '#E9E1FF', branco: '#FBF9FF' };

  function retangulo(T, w, h, r) {
    var s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
  }
  function placa(T, w, h, r) {
    var g = new T.ShapeGeometry(retangulo(T, w, h, r), 10), p = g.attributes.position, uv = g.attributes.uv;
    for (var i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
    return g;
  }
  /* símbolo da logo em relevo: 5 barras, 99 x 100 */
  var LOGO = [[0, 64, 15, 36, 0], [21, 32, 15, 68, 0], [42, 0, 15, 46, 1], [42, 61, 15, 15, 1], [63, 32, 15, 68, 0], [84, 64, 15, 36, 0]];
  function simbolo(T, tam, alto, matA, matB) {
    var g = new T.Group(), k = tam / 100;
    LOGO.forEach(function (b) {
      var geo = new T.ExtrudeGeometry(retangulo(T, b[2] * k, b[3] * k, 7.49 * k), { depth: alto, bevelEnabled: true, bevelThickness: alto * .35, bevelSize: k * 1.1, bevelOffset: -k * 1.1, bevelSegments: 3, curveSegments: 8 });
      var m = new T.Mesh(geo, b[4] ? matB : matA); m.position.set((b[0] + b[2] / 2 - 49.5) * k, (50 - b[1] - b[3] / 2) * k, 0); m.castShadow = true; g.add(m);
    });
    return g;
  }

  /* ------------------------------------------------------------- tablet */
  /* Modelo genérico próprio: chapa de alumínio, moldura preta uniforme, vidro. */
  function tablet(T, env, tela) {
    var W = 1.96, H = 3.02, E = .085, g = new T.Group();
    var metal = new T.MeshStandardMaterial({ color: '#C9C3DA', metalness: .92, roughness: .3, envMap: env, envMapIntensity: 1.15 });
    var corpo = new T.Mesh(new T.ExtrudeGeometry(retangulo(T, W - .05, H - .05, .15), { depth: E, bevelEnabled: true, bevelThickness: .028, bevelSize: .025, bevelSegments: 5, curveSegments: 14 }), metal);
    corpo.position.z = -E / 2; corpo.castShadow = true; g.add(corpo);
    var zf = E / 2 + .0285;
    var vidro = new T.Mesh(placa(T, W - .035, H - .035, .155), new T.MeshStandardMaterial({ color: '#100B1C', metalness: 0, roughness: .22, envMap: env, envMapIntensity: .45 })); vidro.position.z = zf; g.add(vidro);
    var tex = null;
    if (tela) {
      tex = new T.CanvasTexture(tela); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter;
      var sc = new T.Mesh(placa(T, W - .2, H - .2, .075), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); sc.position.z = zf + .002; g.add(sc);
    }
    /* reflexo do vidro por cima da tela, somado à imagem */
    var brilho = new T.Mesh(placa(T, W - .035, H - .035, .155), new T.MeshStandardMaterial({ color: '#1B1822', metalness: 1, roughness: .12, envMap: env, envMapIntensity: .9, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); brilho.position.z = zf + .004; g.add(brilho);
    var lente = new T.Mesh(new T.CircleGeometry(.017, 20), new T.MeshStandardMaterial({ color: '#3A2C5C', roughness: .1, metalness: .4, envMap: env })); lente.position.set(0, H / 2 - .058, zf + .005); g.add(lente);
    /* costas: câmera em pílula e o símbolo da Meta do Arthur em relevo */
    var pil = new T.Mesh(new T.ExtrudeGeometry(retangulo(T, .46, .2, .0999), { depth: .03, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 3 }), metal); pil.rotation.y = Math.PI; pil.position.set(W / 2 - .42, H / 2 - .3, -E / 2 - .022); g.add(pil);
    var olho = new T.Mesh(new T.CylinderGeometry(.068, .068, .03, 28), new T.MeshStandardMaterial({ color: '#0D0817', roughness: .12, metalness: .3, envMap: env })); olho.rotation.x = Math.PI / 2; olho.position.set(W / 2 - .32, H / 2 - .3, -E / 2 - .062); g.add(olho);
    var marca = simbolo(T, .42, .008, new T.MeshStandardMaterial({ color: '#F3EFFC', metalness: .8, roughness: .25, envMap: env }), new T.MeshStandardMaterial({ color: COR.lavanda, metalness: .5, roughness: .3, envMap: env })); marca.rotation.y = Math.PI; marca.position.z = -E / 2 - .03; g.add(marca);
    /* botões laterais */
    [[.62, .34], [.18, .2]].forEach(function (b) { var bt = new T.Mesh(new T.CapsuleGeometry(.016, b[1], 4, 10), metal); bt.position.set(W / 2 + .003, b[0], 0); g.add(bt); });
    /* o lápis 3D encosta na tela no ponto em que o desenho está sendo feito */
    var lp = null;
    if (tela) { lp = lapis(T, env); g.add(lp.grupo); }
    function escrever(p, t) {
      if (!lp) return; var sw = W - .2, sh = H - .2, tre = p.risca ? Math.sin(t * 17) * .02 : 0;
      lp.grupo.position.set(((TELA.margem + PAPEL.x + p.x) / TELA.w - .5) * sw, (.5 - (PAPEL.y + p.y) / TELA.h) * sh, zf + .012 + p.alto * .2);
      lp.eixo.rotation.set(.92 + tre, 0, -.92 + tre * 1.4 - p.alto * .16);
    }
    return { grupo: g, textura: tex, escrever: escrever };
  }

  /* ------------------------------------------------- o desenho e o lápis */
  /* Uma montanha com bandeira no topo, traço por traço. Coordenadas do papel
     (464 x 356). O mesmo relógio move a linha na tela e o lápis 3D sobre ela. */
  var TELA = { w: 594, h: 951, margem: 17 };                     // 16:10; o conteúdo ocupa 560 e fica centralizado
  var PAPEL = { x: 48, y: 392, w: 464, h: 356 };
  var DESENHO = (function () {
    function arco(cx, cy, r, a0, a1, n) { var o = []; for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; }
    function estrela(cx, cy, r) { var o = []; for (var i = 0; i <= 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; o.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); } return o; }
    var L = [
      { p: [[26, 306], [92, 214], [150, 146], [196, 200], [226, 170], [292, 82], [352, 172], [394, 232], [440, 306]] },   // montanha
      { p: [[258, 128], [274, 116], [290, 136], [306, 118], [324, 131]] },                                             // neve
      { p: [[18, 307], [160, 305], [300, 308], [446, 306]] },                                                          // chão
      { p: arco(98, 84, 34, -1.2, Math.PI * 2 - 1.2, 30), cor: '#D9CBFF' },                                            // sol
      { p: [[98, 34], [98, 20]] }, { p: [[140, 60], [153, 52]] }, { p: [[56, 60], [43, 52]] }, { p: [[146, 98], [160, 103]] }, { p: [[50, 98], [36, 103]] },
      { p: [[74, 306], [74, 282]] }, { p: [[48, 283], [74, 226], [100, 283], [48, 283]], cor: '#CDBDF6' },             // árvore
      { p: estrela(206, 62, 21), cor: '#E9E1FF' },
      { p: [[292, 82], [292, 26]] }, { p: [[292, 27], [346, 42], [292, 58]], cor: '#8A64D6' }                          // bandeira: a meta
    ], t = 0, VEL = 330, AR = .16;
    L.forEach(function (l) {
      l.d = [0]; for (var i = 1; i < l.p.length; i++) l.d.push(l.d[i - 1] + MDA.nucleo.hypot(l.p[i][0] - l.p[i - 1][0], l.p[i][1] - l.p[i - 1][1]));
      l.c = l.d[l.d.length - 1]; l.ini = t; l.dur = Math.max(.12, l.c / VEL); t += l.dur + AR; l.fim = l.ini + l.dur;
    });
    return { linhas: L, tempo: t, ar: AR, volta: t + 4.2 };
  })();
  function noTraco(l, k) { var q = l.c * k, i = 1; while (i < l.d.length - 1 && l.d[i] < q) i++; var u = (q - l.d[i - 1]) / ((l.d[i] - l.d[i - 1]) || 1); return [l.p[i - 1][0] + (l.p[i][0] - l.p[i - 1][0]) * u, l.p[i - 1][1] + (l.p[i][1] - l.p[i - 1][1]) * u]; }
  /* instante do desenho: pronto nas imagens fixas e com movimento reduzido */
  function relogio(t) { return (window.MDA_CONFIG || {}).telaSemProgresso || MDA.base.pref.reduzir ? DESENHO.tempo + .9 : t % DESENHO.volta; }
  /* onde está a ponta do lápis e quanto ela está levantada */
  function ponta(t) {
    var r = relogio(t), L = DESENHO.linhas, i, E = MDA.nucleo.EASES.inout, ult = noTraco(L[L.length - 1], 1), casa = [ult[0] + 70, ult[1] + 104];
    if (r >= DESENHO.tempo) { var k = E((r - DESENHO.tempo) / .8), fim = E((r - DESENHO.volta + .6) / .6), a = L[0].p[0]; return { x: ult[0] + (casa[0] - ult[0]) * k + (a[0] - casa[0]) * fim, y: ult[1] + (casa[1] - ult[1]) * k + (a[1] - casa[1]) * fim, alto: Math.min(1, k) * (1 - fim), risca: false }; }
    for (i = 0; i < L.length; i++) {
      if (r < L[i].fim) { var q = noTraco(L[i], Math.max(0, (r - L[i].ini) / L[i].dur)); return { x: q[0], y: q[1], alto: 0, risca: true }; }
      if (i + 1 < L.length && r < L[i + 1].ini) { var u = E((r - L[i].fim) / DESENHO.ar), p0 = noTraco(L[i], 1), p1 = L[i + 1].p[0]; return { x: p0[0] + (p1[0] - p0[0]) * u, y: p0[1] + (p1[1] - p0[1]) * u, alto: Math.sin(u * Math.PI) * .45, risca: false }; }
    }
    return { x: ult[0], y: ult[1], alto: 0, risca: false };
  }

  /* lápis sextavado: grafite, madeira, corpo violeta, anel e borracha. A ponta fica na origem. */
  function lapis(T, env) {
    var g = new T.Group(), eixo = new T.Group(); g.add(eixo);
    function peca(r0, r1, h, y, cor, lados, op) { var m = new T.Mesh(new T.CylinderGeometry(r1, r0, h, lados || 24), new T.MeshPhysicalMaterial(Object.assign({ color: cor, roughness: .42, envMap: env, envMapIntensity: .7, flatShading: lados === 6 }, op))); m.position.y = y + h / 2; m.castShadow = true; eixo.add(m); }
    peca(.004, .021, .065, 0, '#2A1B47', 20);
    peca(.021, .066, .122, .065, '#F2DDC6', 20, { roughness: .75 });
    peca(.072, .072, .8, .185, '#C4ADFA', 6, { emissive: '#7F5CCB', emissiveIntensity: .32, clearcoat: .8, clearcoatRoughness: .2 });
    peca(.076, .076, .085, .985, '#F1EEF8', 24, { metalness: .9, roughness: .25 });
    peca(.07, .066, .095, 1.07, '#6B49A8', 24, { roughness: .8 });
    return { grupo: g, eixo: eixo };
  }

  /* tela do tablet: a meta em cima, o papel no meio e quatro atalhos embaixo */
  function painel() {
    var c = document.createElement('canvas'); c.width = TELA.w; c.height = TELA.h; var x = c.getContext('2d'); x.translate(TELA.margem, 0);
    function rr(a, b, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
    function icone(n, cx, cy) {
      x.save(); x.translate(cx, cy); x.strokeStyle = x.fillStyle = '#4B3278'; x.lineWidth = 6.5; x.lineCap = x.lineJoin = 'round'; x.beginPath();
      if (n === 0) { x.rotate(Math.PI / 4); x.moveTo(-8, -26); x.lineTo(8, -26); x.lineTo(8, 14); x.lineTo(0, 28); x.lineTo(-8, 14); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(-8, -15); x.lineTo(8, -15); x.moveTo(-8, 14); x.lineTo(8, 14); x.stroke(); }           // lápis
      if (n === 1) { x.moveTo(0, -15); x.quadraticCurveTo(-14, -24, -27, -17); x.lineTo(-27, 17); x.quadraticCurveTo(-14, 10, 0, 19); x.quadraticCurveTo(14, 10, 27, 17); x.lineTo(27, -17); x.quadraticCurveTo(14, -24, 0, -15); x.lineTo(0, 19); x.stroke(); }     // livro
      if (n === 2) { x.moveTo(-8, 16); x.lineTo(-8, -18); x.lineTo(18, -24); x.lineTo(18, 10); x.stroke(); x.beginPath(); x.ellipse(-15, 17, 9, 7, 0, 0, 7); x.ellipse(11, 11, 9, 7, 0, 0, 7); x.fill(); }                                                         // música
      if (n === 3) { x.moveTo(-9, -15); x.lineTo(-25, 0); x.lineTo(-9, 15); x.moveTo(9, -15); x.lineTo(25, 0); x.lineTo(9, 15); x.stroke(); }                                                                                                                 // código
      x.restore();
    }
    function papel(t) {
      var r = relogio(t), some = Math.max(0, Math.min(1, (r - DESENHO.volta + .7) / .5)), sombra = ponta(t);
      x.fillStyle = '#FFFFFF'; rr(PAPEL.x - 14, PAPEL.y - 14, PAPEL.w + 28, PAPEL.h + 14, 30); x.fill(); x.save(); x.clip(); x.translate(PAPEL.x, PAPEL.y); x.fillStyle = '#E3D9F7';
      for (var i = 0; i < 12; i++) for (var j = 0; j < 9; j++) { x.beginPath(); x.arc(14 + i * 40, 12 + j * 40, 2.4, 0, 7); x.fill(); }
      x.globalAlpha = 1 - some; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 8;
      DESENHO.linhas.forEach(function (l) {
        var k = Math.max(0, Math.min(1, (r - l.ini) / l.dur)), q, e; if (!k) return;
        if (l.cor && r > l.fim) { x.save(); x.globalAlpha *= Math.min(1, (r - l.fim) / .4); x.fillStyle = l.cor; x.beginPath(); l.p.forEach(function (z, i) { x[i ? 'lineTo' : 'moveTo'](z[0], z[1]); }); x.closePath(); x.fill(); x.restore(); }
        x.strokeStyle = '#4B3278'; x.beginPath(); x.moveTo(l.p[0][0], l.p[0][1]); for (q = 1; q < l.p.length && l.d[q] <= l.c * k; q++) x.lineTo(l.p[q][0], l.p[q][1]); e = noTraco(l, k); x.lineTo(e[0], e[1]); x.stroke();
      });
      x.globalAlpha = 1; var h = sombra.alto, g = x.createLinearGradient(sombra.x, sombra.y, sombra.x + 120, sombra.y + 60); g.addColorStop(0, 'rgba(47,29,80,' + (.34 - h * .16) + ')'); g.addColorStop(1, 'rgba(47,29,80,0)');   // sombra do lápis no papel
      x.strokeStyle = g; x.lineWidth = 16 + h * 10; x.beginPath(); x.moveTo(sombra.x + 6 + h * 26, sombra.y + 6 + h * 18); x.lineTo(sombra.x + 116 + h * 26, sombra.y + 58 + h * 18); x.stroke(); x.restore();
    }
    return {
      canvas: c, ponta: ponta,
      desenhar: function (m, t) {
        var g = x.createLinearGradient(0, 0, 200, 951); g.addColorStop(0, '#7450B8'); g.addColorStop(.55, '#4B3278'); g.addColorStop(1, '#35225A'); x.fillStyle = g; x.fillRect(-TELA.margem, 0, TELA.w, TELA.h);
        var h = x.createRadialGradient(430 + Math.sin(t * .4) * 60, 150, 10, 430, 150, 380); h.addColorStop(0, 'rgba(190,166,245,.42)'); h.addColorStop(1, 'rgba(190,166,245,0)'); x.fillStyle = h; x.fillRect(-TELA.margem, 0, TELA.w, TELA.h);
        x.fillStyle = '#FFFFFF'; x.textBaseline = 'alphabetic'; x.font = '600 34px Figtree, sans-serif'; x.fillText('Meta de ' + m.ano, 48, 96);
        var so = (window.MDA_CONFIG || {}).telaSemProgresso, R$ = MDA.base.reais;                    // imagens fixas mostram só a meta, nunca um valor fictício
        x.font = so ? '800 104px Parkinsans, sans-serif' : '800 146px Parkinsans, sans-serif'; x.fillText(so ? R$(m.valor, true) : m.porcento + '%', so ? 44 : 41, so ? 218 : 240);
        x.font = '500 31px Figtree, sans-serif'; x.fillStyle = 'rgba(255,255,255,.88)'; x.fillText(so ? m.nome : R$(m.arrecadado, true) + ' de ' + R$(m.valor, true), 48, so ? 282 : 292);
        if (!so && m.arrecadadoDemonstracao) { x.font = '600 27px Figtree, sans-serif'; x.fillStyle = '#E3D6FF'; x.fillText('demonstração', 48, 332); }
        papel(t);
        x.fillStyle = 'rgba(255,255,255,.16)'; rr(36, 786, 488, 126, 42); x.fill();
        for (var i = 0; i < 4; i++) { x.fillStyle = ['#FFFFFF', '#E9E1FF', '#CDBDF6', '#FFFFFF'][i]; rr(58 + i * 115, 804, 90, 90, 27); x.fill(); icone(i, 103 + i * 115, 849); }
      }
    };
  }

  /* ------------------------------------------------------------ medalha */
  function medalha(T, env) {
    var g = new T.Group(), moeda = new T.Group(); g.add(moeda);
    var prata = new T.MeshStandardMaterial({ color: '#E6E1F2', metalness: 1, roughness: .2, envMap: env, envMapIntensity: 1.25 });
    var esmalte = new T.MeshPhysicalMaterial({ color: '#4B3278', metalness: .1, roughness: .34, clearcoat: 1, clearcoatRoughness: .08, envMap: env, envMapIntensity: .75 });
    var menta = new T.MeshPhysicalMaterial({ color: COR.lavanda, metalness: .15, roughness: .25, clearcoat: 1, clearcoatRoughness: .08, envMap: env, envMapIntensity: .8 });
    var p = [], q = function (a, b) { p.push(new T.Vector2(a, b)); };                 // perfil da borda, torneado
    q(1.12, .045); q(1.15, .1); q(1.2, .125); q(1.3, .13); q(1.37, .105); q(1.4, .06); q(1.4, -.06); q(1.37, -.105); q(1.3, -.13); q(1.2, -.125); q(1.15, -.1); q(1.12, -.045);
    var aro = new T.Mesh(new T.LatheGeometry(p, 96), prata); aro.rotation.x = Math.PI / 2; aro.castShadow = true; moeda.add(aro);
    var disco = new T.Mesh(new T.CylinderGeometry(1.14, 1.14, .1, 72), esmalte); disco.rotation.x = Math.PI / 2; disco.castShadow = true; moeda.add(disco);
    /* serrilha da borda e pontos ao redor do símbolo */
    var alvo = new T.MeshPhysicalMaterial({ color: '#FBF9FF', metalness: 0, roughness: .3, clearcoat: 1, clearcoatRoughness: .1, envMap: env, envMapIntensity: .7 });
    var ser = new T.InstancedMesh(new T.BoxGeometry(.022, .034, .15), prata, 96), pts = new T.InstancedMesh(new T.SphereGeometry(.028, 12, 10), prata, 72), o = new T.Object3D(), i, a;
    for (i = 0; i < 96; i++) { a = i / 96 * Math.PI * 2; o.position.set(Math.cos(a) * 1.402, Math.sin(a) * 1.402, 0); o.rotation.set(0, 0, a + Math.PI / 2); o.updateMatrix(); ser.setMatrixAt(i, o.matrix); }
    o.rotation.set(0, 0, 0); for (i = 0; i < 72; i++) { a = (i % 36) / 36 * Math.PI * 2; o.position.set(Math.cos(a) * 1.0, Math.sin(a) * 1.0, i < 36 ? .052 : -.052); o.updateMatrix(); pts.setMatrixAt(i, o.matrix); }
    moeda.add(ser); moeda.add(pts);
    var s1 = simbolo(T, 1.05, .05, alvo, menta); s1.position.set(0, .03, .05); moeda.add(s1);
    var s2 = simbolo(T, 1.05, .05, alvo, menta); s2.rotation.y = Math.PI; s2.position.set(0, .03, -.05); moeda.add(s2);
    var argola = new T.Mesh(new T.TorusGeometry(.15, .036, 14, 40), prata); argola.position.y = 1.52; argola.castShadow = true; moeda.add(argola);
    /* fita: duas tiras com listra, levemente curvas */
    function fita(lado) {
      var N = 90, W = .56, pos = [], uv = [], ix = [], k, t;
      for (k = 0; k <= N; k++) {
        t = k / N; var y = 1.56 + t * 1.75, cx = lado * (t * .72 + .02), z = Math.sin(t * 3.1) * .1 * lado - .02 * lado, dx = .72, dy = 1.75, L = Math.sqrt(dx * dx + dy * dy), af = .36 + .64 * MDA.nucleo.EASES.inout(t * 3.4), nx = dy / L * W / 2 * af, ny = -lado * dx / L * W / 2 * af;
        pos.push(cx - nx, y - ny, z, cx + nx, y + ny, z); uv.push(0, t, 1, t);
        if (k < N) { var b = k * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      var ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); ge.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); ge.setIndex(ix); ge.computeVertexNormals();
      var c = document.createElement('canvas'); c.width = 64; c.height = 8; var x = c.getContext('2d'); x.fillStyle = '#5B3D93'; x.fillRect(0, 0, 64, 8); x.fillStyle = '#FBF9FF'; x.fillRect(20, 0, 24, 8); x.fillStyle = COR.lavanda; x.fillRect(28, 0, 8, 8);
      var tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
      var m = new T.Mesh(ge, new T.MeshStandardMaterial({ map: tx, roughness: .78, side: T.DoubleSide, envMap: env, envMapIntensity: .55 })); m.castShadow = true; return m;
    }
    var f1 = fita(-1), f2 = fita(1); f2.position.z = .03; g.add(f1); g.add(f2);
    return { grupo: g, moeda: moeda };
  }

  /* --------------------------------------------------------- partículas */
  /* Poeira de luz com movimento procedural no próprio shader: campo de
     correnteza por somas de senos, desvio perto do ponteiro, impulso da voz. */
  function particulas(T, n, cx) {
    var pos = new Float32Array(n * 3), s = new Float32Array(n * 4), i;
    for (i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * cx.w + cx.x; pos[i * 3 + 1] = Math.random() * cx.h + cx.y; pos[i * 3 + 2] = (Math.random() - .5) * cx.d + cx.z; s[i * 4] = Math.random(); s[i * 4 + 1] = Math.random(); s[i * 4 + 2] = .35 + Math.pow(Math.random(), 3) * 1.5; s[i * 4 + 3] = Math.random(); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('s', new T.BufferAttribute(s, 4));
    var m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { t: { value: 0 }, alt: { value: cx.h }, y0: { value: cx.y }, pt: { value: new T.Vector3(0, 0, 99) }, voz: { value: 0 }, px: { value: 1 }, surto: { value: 0 }, centro: { value: new T.Vector3() } },
      vertexShader: 'attribute vec4 s; uniform float t,alt,y0,voz,px,surto; uniform vec3 pt,centro; varying float a; varying vec3 c;' +
        'void main(){ vec3 p=position; p.y=y0+mod(p.y-y0+t*(.10+.26*s.x),alt);' +
        'vec3 q=p*.55; float k=t*.22+s.y*6.283; p+=vec3(sin(q.y*1.7+k)+.5*sin(q.z*2.3-k*1.3), .4*sin(q.x*1.9+k*.8), cos(q.x*1.5-k)+.5*cos(q.y*2.1+k))*.34;' +
        'vec3 d=p-pt; float r=length(d.xy); p.xy+=normalize(d.xy+1e-4)*.75*exp(-r*r*1.1);' +
        'vec3 e=p-centro; p+=normalize(e+1e-4)*surto*1.5*(.4+s.w);' +
        'vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float y=(p.y-y0)/alt;' +
        'a=smoothstep(0.,.18,y)*smoothstep(1.,.62,y)*(.5+.5*s.w)*(.75+.25*sin(t*1.7+s.y*40.))*(1.+voz*.9+surto); c=mix(vec3(.78,.68,1.),vec3(1.),s.w);' +
        'gl_PointSize=s.z*px*(1.+voz*.35)*(11./-mv.z); }',
      fragmentShader: 'varying float a; varying vec3 c; void main(){ float d=length(gl_PointCoord-.5); float g=smoothstep(.5,.0,d); gl_FragColor=vec4(c*g*g*a,g*g*a); }'
    });
    var p = new T.Points(g, m); p.frustumCulled = false; return p;
  }

  return { COR: COR, tablet: tablet, painel: painel, medalha: medalha, particulas: particulas, simbolo: simbolo };
})();
