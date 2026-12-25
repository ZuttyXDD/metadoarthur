/* ==========================================================================
   Cena 3D — gerente
   Um único renderizador WebGL serve todas as cenas da página: ele desenha a
   cena visível e copia o resultado para o canvas daquela seção. Isso poupa
   memória, evita estourar o limite de contextos do celular e deixa cada cena
   rolar junto com o conteúdo.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.cena3d = (function () {
  'use strict';
  var B = MDA.base, cfg = window.MDA_CONFIG || {};
  var R = null, env = null, cenas = [], escala = 1, lenta = 0, amostras = 0, soma = 0, parado = false, T;

  function temWebGL() {
    if (cfg.sem3d) return false;
    try {
      var c = document.createElement('canvas');
      return !!c.getContext('webgl2', { failIfMajorPerformanceCaveat: !cfg.forcar3d });
    } catch (e) { return false; }
  }
  function carregar() {
    return new Promise(function (ok, erro) {
      if (window.THREE) return ok(window.THREE);
      var s = document.createElement('script'); s.src = B.raiz + 'assets/js/vendor/three.min.js'; s.async = true;
      s.onload = function () { ok(window.THREE); }; s.onerror = erro; document.head.appendChild(s);
    });
  }

  /* Estúdio de luz só para os reflexos: caixas de luz suaves num ambiente lilás. */
  function criarAmbiente() {
    var s = new T.Scene(), g = new T.BoxGeometry(1, 1, 1);
    function caixa(cor, f, x, y, z, w, h, d) { var m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(cor).multiplyScalar(f) })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); return m; }
    var sala = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#5B4F78', side: T.BackSide })); sala.scale.set(30, 18, 30); s.add(sala);
    caixa('#2E2446', 1, 0, -8.8, 0, 30, .2, 30);
    caixa('#FFFFFF', 9, -6, 8, 4, 9, .2, 6); caixa('#FFFFFF', 5, 9, 4, 8, .2, 7, 5); caixa('#ECE4FF', 3.6, -12, 1, -4, .2, 7, 6);
    caixa('#FFFFFF', 3.2, 3, 5, 13, 7, 3, .2); caixa('#C6B4F0', 2.2, 8, -2, -12, 8, 4, .2);
    var p = new T.PMREMGenerator(R), rt = p.fromScene(s, .035); p.dispose();
    s.traverse(function (o) { if (o.material) o.material.dispose(); }); g.dispose();
    return rt.texture;
  }

  function iniciar() {
    if (R) return Promise.resolve(true);
    if (!temWebGL()) return Promise.resolve(false);
    return carregar().then(function (three) {
      T = three;
      R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      R.setClearColor(0, 0); R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.04; R.outputColorSpace = T.SRGBColorSpace;
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.setPixelRatio(1);
      R.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); parado = true; cenas.forEach(function (c) { c.el.classList.remove('viva'); }); B.emitir('cena3d:fora'); });
      R.domElement.addEventListener('webglcontextrestored', function () { parado = false; });
      env = criarAmbiente();
      B.aCadaQuadro(quadro, 10);
      return true;
    }).catch(function () { return false; });
  }

  /* cena = { el, canvas, montar(T, env) -> { cena, camera, atualizar(dt,t,info), medir(w,h) } } */
  function registrar(op) {
    var c = { el: op.el, canvas: op.canvas, x: op.canvas.getContext('2d'), w: 0, h: 0, vis: false, pronta: false, op: op, maxDpr: op.maxDpr || 1.6, luz: { x: 0, y: 0 } };
    var io = new IntersectionObserver(function (es) { c.vis = es[es.length - 1].isIntersecting; }, { rootMargin: '80px' }); io.observe(op.el);
    if (window.ResizeObserver) new ResizeObserver(function () { c.sujo = true; }).observe(op.el); else addEventListener('resize', function () { c.sujo = true; });
    c.sujo = true; cenas.push(c); return c;
  }
  function medir(c) {
    c.sujo = false; var w = c.el.clientWidth, h = c.el.clientHeight; if (!w || !h) return false;
    var d = Math.min(window.devicePixelRatio || 1, c.maxDpr) * escala, px = w * h * d * d, lim = 3.4e6; if (px > lim) d *= Math.sqrt(lim / px);
    c.w = w; c.h = h; c.pw = Math.max(2, Math.round(w * d)); c.ph = Math.max(2, Math.round(h * d)); c.canvas.width = c.pw; c.canvas.height = c.ph;
    if (c.m) { c.m.camera.aspect = w / h; if (c.m.medir) c.m.medir(w, h); c.m.camera.updateProjectionMatrix(); }
    return true;
  }
  function quadro(dt, t) {
    if (parado) return;
    var ini = performance.now(), fez = false, mw = 0, mh = 0, i, c, vivas = [];
    for (i = 0; i < cenas.length; i++) {
      c = cenas[i]; if (!c.vis) continue;
      if (!c.m) { c.m = c.op.montar(T, env, R); c.sujo = true; }
      if (c.sujo && !medir(c)) continue;
      vivas.push(c); mw = Math.max(mw, c.pw); mh = Math.max(mh, c.ph);
    }
    if (!vivas.length) return;
    var el = R.domElement; if (el.width < mw || el.height < mh || el.width > mw * 2.2 || el.height > mh * 2.2) R.setSize(mw, mh, false);
    for (i = 0; i < vivas.length; i++) {
      c = vivas[i]; var r = c.el.getBoundingClientRect(), p = B.ponteiro;
      var nx = p.dentro ? (p.x - r.left) / r.width * 2 - 1 : 0, ny = p.dentro ? -((p.y - r.top) / r.height * 2 - 1) : 0, k = 1 - Math.exp(-dt * 4);
      nx = Math.max(-1.3, Math.min(1.3, nx)); ny = Math.max(-1.3, Math.min(1.3, ny));
      if (B.pref.reduzir) { nx = ny = 0; }
      c.luz.x += (nx - c.luz.x) * k; c.luz.y += (ny - c.luz.y) * k;
      if (B.pref.reduzir && c.pronta && !c.m.pedeQuadro) { if (c.m.posicionar) c.m.posicionar(c); continue; }   // movimento reduzido: quadro parado
      c.m.atualizar(dt, B.pref.reduzir ? 0 : t, { px: c.luz.x, py: c.luz.y, rolagem: -r.top / r.height, w: c.w, h: c.h });
      R.setViewport(0, el.height - c.ph, c.pw, c.ph); R.setScissor(0, el.height - c.ph, c.pw, c.ph); R.setScissorTest(true); R.clear();
      R.render(c.m.cena, c.m.camera);
      c.x.clearRect(0, 0, c.pw, c.ph); c.x.drawImage(el, 0, 0, c.pw, c.ph, 0, 0, c.pw, c.ph);
      if (c.m.posicionar) c.m.posicionar(c);
      if (!c.pronta) { c.pronta = true; c.el.classList.add('viva'); if (c.op.aoAparecer) c.op.aoAparecer(c); }
      fez = true;
    }
    if (fez && !cfg.forcar3d) vigiar(dt);
  }
  /* aparelho lento: baixa a resolução aos poucos; se nem assim, congela a cena pronta */
  function vigiar(dt) {
    amostras++; if (amostras < 30) return; soma += dt;                                    // ignora o aquecimento
    if (amostras % 45) return; var media = soma / 45; soma = 0;
    if (media > .027 && escala > .56) { escala *= .8; cenas.forEach(function (c) { c.sujo = true; }); if (escala < .7) R.shadowMap.autoUpdate = false; }
    else if (media > .046 && ++lenta > 1) { parado = true; }
  }

  return { iniciar: iniciar, registrar: registrar, temWebGL: temWebGL, get ativo() { return !!R && !parado; }, get cenas() { return cenas; } };
})();
