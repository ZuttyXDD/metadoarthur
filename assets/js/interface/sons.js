/* ==========================================================================
   Música de fundo e efeitos sonoros. Todos os arquivos são MP3.
     - a música toca baixinho, abaixa enquanto o Arthur fala, para com a aba
       escondida e continua do mesmo ponto na página seguinte
     - os efeitos respondem ao que o visitante faz; nada apita sozinho
     - o navegador pode segurar o som até o primeiro toque na página
   Voz, música e efeitos ligam e desligam separados no painel de som.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.sons = (function () {
  'use strict';
  var B = MDA.base, V = MDA.voz, PASTA = B.raiz + 'assets/audio/', D = window.MDA_DADOS || {};
  function gosto(k, padrao) { var g = B.ler(k); return g === null ? padrao : g === '1'; }
  var cfgM = D.musica || {}, cfgE = D.efeitos || {};
  var musica = gosto('musica', cfgM.ligada !== false), efeitos = gosto('efeitos', cfgE.ligados !== false);
  var liberado = false, preso = false;
  function avisar() { B.emitir('sons:mudou', { musica: musica, efeitos: efeitos, esperando: preso && !liberado }); }
  function soltar() { if (liberado) return; liberado = true; preso = false; prepararEfeitos(); avisar(); }

  /* ------------------------------------------------------------- música */
  var mus = null, vol = 0, MAX = Math.max(0, Math.min(1, cfgM.volume === undefined ? 1 : cfgM.volume)), pedindo = false;
  function criarMusica() {
    mus = new Audio(); mus.preload = 'none'; mus.loop = true; mus.setAttribute('playsinline', ''); mus.src = PASTA + 'musica-calma.mp3'; mus.volume = 0;
    var t = 0; try { t = parseFloat(sessionStorage.getItem('mda:musica-t')) || 0; } catch (e) { /* sem memória: começa do início */ }
    if (t > 1) mus.addEventListener('loadedmetadata', function () { if (t < mus.duration - 4) mus.currentTime = t; }, { once: true });
  }
  function tocarMusica() {
    if (!musica || document.hidden || pedindo) return; if (!mus) criarMusica(); if (!mus.paused) return;
    pedindo = true; var p = mus.play();
    if (p && p.then) p.then(function () { pedindo = false; soltar(); if (!musica || document.hidden) mus.pause(); })
      .catch(function (e) { pedindo = false; if (e && e.name === 'NotAllowedError' && !liberado && !preso) { preso = true; avisar(); } });
    else pedindo = false;
  }
  function guardar() { if (mus && mus.currentTime > 1) try { sessionStorage.setItem('mda:musica-t', mus.currentTime.toFixed(1)); } catch (e) { /* sem memória */ } }
  /* volume suave: entra devagar, abaixa rápido quando ele fala, volta com calma */
  B.aCadaQuadro(function (dt) {
    if (!mus || mus.paused) return;
    var f = V.atual, alvo = !musica ? 0 : f && !f.mudo && !f.esperando ? MAX * .42 : MAX, k = alvo < vol ? 3.2 : vol < .3 * MAX ? .5 : .8;
    if (vol === alvo) { if (!musica) mus.pause(); return; }
    vol += Math.max(-k * dt, Math.min(k * dt, alvo - vol)); mus.volume = Math.max(0, Math.min(1, vol)); if (!musica && vol < .01) { vol = 0; mus.pause(); }
  }, -4);
  document.addEventListener('visibilitychange', function () { if (document.hidden) { guardar(); if (mus) mus.pause(); } else if (liberado) tocarMusica(); });
  addEventListener('pagehide', function () { guardar(); if (mus) mus.pause(); });
  addEventListener('pageshow', function (e) { if (e.persisted && liberado) tocarMusica(); });

  /* ------------------------------------------------------------ efeitos */
  var NOMES = ['botao', 'escolher', 'ligar', 'desligar', 'menu', 'virar', 'pousar', 'mola', 'pop', 'brilho', 'medalha', 'aviso', 'erro', 'lapis', 'nota'];
  var ctx = null, saida = null, sons = {}, prontos = false, soltos = {}, ultimo = {};
  /* No site publicado os MP3 vão para a memória e tocam na hora. Aberto como
     arquivo, o navegador não deixa ler os MP3 assim: usa elementos de áudio. */
  function prepararEfeitos() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!efeitos || !liberado || prontos || !B.web || !AC || !window.fetch) return; prontos = true;
    try { ctx = new AC(); saida = ctx.createGain(); saida.connect(ctx.destination); } catch (e) { ctx = null; return; }
    NOMES.forEach(function (n) {
      fetch(PASTA + 'efeitos/' + n + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(function (b) { ctx.decodeAudioData(b, function (s) { sons[n] = s; }, function () { }); }).catch(function () { /* este efeito usa o elemento de áudio */ });
    });
  }
  function tocar(nome, op) {
    op = op || {}; var t = performance.now(); if (!efeitos || !liberado || document.hidden || t - (ultimo[nome] || -1e9) < (op.descanso || 45)) return false; ultimo[nome] = t;
    var g = (op.volume || 1) * (V.falando && V.atual && !V.atual.mudo ? .6 : 1), a;
    if (ctx && sons[nome]) {
      if (ctx.state !== 'running') ctx.resume();
      var s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = sons[nome]; s.playbackRate.value = op.altura || 1; v.gain.value = g; s.connect(v); v.connect(saida); s.start();
    } else {
      var l = soltos[nome] = soltos[nome] || []; a = l.filter(function (q) { return q.paused || q.ended; })[0]; if (!a) { if (l.length > 3) return false; a = new Audio(PASTA + 'efeitos/' + nome + '.mp3'); l.push(a); }
      a.preservesPitch = a.webkitPreservesPitch = false; a.volume = Math.min(1, g); a.playbackRate = op.altura || 1; try { a.currentTime = 0; } catch (e) { /* ainda sem dados */ } var p = a.play(); if (p && p.catch) p.catch(function () { });
    }
    B.emitir('sons:efeito', { nome: nome }); return true;
  }
  var ESCALA = [-5, -3, 0, 2, 4, 7, 9, 12, 14, 16, 19, 21];                     // pentatônica de dó: combina com a música
  function altura(i) { return Math.pow(2, ESCALA[Math.max(0, Math.min(ESCALA.length - 1, Math.round(i)))] / 12); }

  /* --------------------------------------------- o que toca em cada gesto */
  function ligarGestos() {
    document.addEventListener('click', function (e) {
      var c = function (s) { return e.target.closest && e.target.closest(s); }, b;
      if (c('.painel-som') || c('[data-som]') || c('.estacao__toque') || c('.premio__toque')) return;                  // têm som próprio
      if ((b = c('.abre-menu'))) tocar('menu', { altura: b.getAttribute('aria-expanded') === 'true' ? 1 : .8 });
      else if ((b = c('.figurinha__giro'))) tocar('virar', { altura: b.getAttribute('aria-pressed') === 'true' ? 1 : .88 });
      else if (c('.troca button')) tocar('escolher'); else if (c('.valor')) return; else if (c('a,button')) tocar('botao');
    });
    B.ouvir('arthur:pousou', function () { tocar('pousar', { volume: .8 }); });
    B.ouvir('arthur:cutucar', function (d) { if (d.id === 'surprise') tocar('mola'); else if (d.id === 'dance') tocar('brilho', { volume: .7 }); else tocar('pop', { altura: .9 }); });
    B.ouvir('trilha:acendeu', function (d) { tocar('nota', { altura: altura(d.i / d.de * (ESCALA.length - 1)), volume: .7, descanso: 55 }); });
    B.ouvir('trilha:chegou', function () { tocar('brilho'); });
    B.ouvir('apoio:escolheu', function (d) { tocar('escolher', { altura: altura(2 + d.i) }); });
    B.ouvir('pix:pronto', function () { tocar('pop', { altura: 1.1 }); }); B.ouvir('pix:venceu', function () { tocar('aviso'); });
    B.ouvir('mural:pediu', function () { tocar('brilho', { volume: .7 }); });
    B.ouvir('pix:pago', function () { tocar('medalha'); setTimeout(function () { tocar('brilho'); }, 260); });
    B.ouvir('apoio:aviso', function () { tocar('aviso'); }); B.ouvir('apoio:erro', function () { tocar('erro'); });
    var t = B.$('#palco-tablet'); if (t) t.addEventListener('pointerdown', function () { tocar('lapis', { descanso: 700, altura: .92 + Math.random() * .16 }); });
    var m = B.$('.premio__toque'); if (m) m.addEventListener('click', function () { tocar('medalha', { descanso: 900 }); });
  }

  /* ----------------------------------------------------- ligar e desligar */
  function ligarMusica(s) { musica = !!s; B.salvar('musica', s ? '1' : '0'); if (s) tocarMusica(); avisar(); }
  function ligarEfeitos(s) { efeitos = !!s; B.salvar('efeitos', s ? '1' : '0'); if (s) prepararEfeitos(); avisar(); }

  /* ------------------------------------------------- abertura e 1º toque */
  var GESTOS = ['pointerup', 'touchend', 'keydown', 'click'];
  function gesto() {
    if (musica) tocarMusica();
    var a = navigator.userActivation; if (!a || a.hasBeenActive) soltar();
    if (ctx && ctx.state !== 'running') ctx.resume();
    if (liberado && (!musica || (mus && !mus.paused)) && (!ctx || ctx.state === 'running')) GESTOS.forEach(function (n) { removeEventListener(n, gesto, true); });
  }
  function iniciar() {
    ligarGestos(); GESTOS.forEach(function (n) { addEventListener(n, gesto, true); });
    B.ouvir('som:mudou', function (d) { if (d.liberado) soltar(); });                 // a voz já tocou: o navegador deixa
    var c = navigator.connection; if (musica && !(c && c.saveData)) tocarMusica();    // economia de dados: só depois do primeiro toque
  }
  return {
    iniciar: iniciar, tocar: tocar, ligarMusica: ligarMusica, ligarEfeitos: ligarEfeitos,
    get musica() { return musica; }, get efeitos() { return efeitos; }, get esperando() { return preso && !liberado; }, get liberado() { return liberado; }, get faixa() { return mus; }
  };
})();
