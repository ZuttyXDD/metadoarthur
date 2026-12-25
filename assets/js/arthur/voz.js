/* ==========================================================================
   Arthur — voz e sincronia labial
   Os MP3 foram gerados no ElevenLabs com a voz oficial. A boca não abre ao
   acaso: cada fala traz os visemas alinhados às palavras e o volume medido no
   próprio áudio (falas-dados.js). Sem som, a mesma linha do tempo move a boca
   e a legenda, então o visitante não perde nada.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.voz = (function () {
  'use strict';
  var B = MDA.base, F = MDA.falasDados, V = MDA.arthurDados.visemas;
  var PASTA = B.raiz + 'assets/audio/arthur/';

  /* Um único elemento de áudio: impede duas falas ao mesmo tempo e, no iPhone,
     continua liberado depois do primeiro toque do visitante. */
  var audio = null, atual = null, vez = 0, aquecidas = {};

  /* A voz vem ligada (data/meta.js > voz.ligada). O que o visitante escolher no
     botão vale mais e fica guardado para a próxima visita. */
  var padrao = !(window.MDA_DADOS && MDA_DADOS.voz && MDA_DADOS.voz.ligada === false), escolha = B.ler('som');
  var som = escolha === null ? padrao : escolha === '1';
  /* O navegador pode segurar o som até o primeiro toque na página. Enquanto isso
     (preso), as legendas seguem; no primeiro toque a fala recomeça com voz. */
  var liberado = false, preso = false;

  function criar() {
    if (audio) return audio;
    audio = new Audio(); audio.preload = 'auto'; audio.setAttribute('playsinline', '');
    return audio;
  }
  function num(c) { return parseInt(c, 36) / 35; }

  /* --------------------------------------------------------- tocar e parar */
  function tocar(id) {
    var d = F[id]; if (!d) return null;
    parar(true);
    var minha = ++vez, f = atual = { id: id, d: d, t: 0, ini: performance.now(), mudo: !som, fim: false };
    if (som) {
      var a = criar(); a.src = PASTA + id + '.mp3'; a.volume = 1;
      f.esperando = true;
      var p = a.play();
      var limite = setTimeout(function () { if (minha === vez && f.esperando) mudo(f); }, 2600);   // rede lenta: segue só com legenda
      if (p && p.then) p.then(function () { clearTimeout(limite); if (minha === vez && !f.mudo) { f.esperando = false; f.ini = performance.now() - a.currentTime * 1000; abrir(); } })
        .catch(function (e) { clearTimeout(limite); if (minha === vez) mudo(f); prender(e); });
    }
    B.emitir('fala:inicio', { id: id, texto: d.texto, palavras: d.palavras, dur: d.dur });
    return f;
  }
  function mudo(f) { f.esperando = false; f.mudo = true; f.ini = performance.now(); if (audio) audio.pause(); }

  function parar(seco) {
    if (!atual) return;
    var f = atual; atual = null; vez++;
    if (audio && !f.mudo) { if (seco) audio.pause(); else baixar(audio); }
    B.emitir('fala:fim', { id: f.id, cortada: true });
  }
  /* corte suave, para a interrupção não estalar */
  function baixar(a) {
    var v0 = a.volume, t0 = performance.now(), minha = vez;
    (function passo() {
      var k = (performance.now() - t0) / 130;
      if (minha !== vez) return;
      if (k >= 1) { a.pause(); a.volume = v0; return; }
      a.volume = Math.max(0, v0 * (1 - k)); requestAnimationFrame(passo);
    })();
  }

  /* --------------------------------------------------- posição e boca agora */
  B.aCadaQuadro(function () {
    var f = atual; if (!f || f.esperando) return;
    var t = (performance.now() - f.ini) / 1000;
    if (!f.mudo && audio) {
      if (audio.paused && !audio.ended && t > .3 && t < f.d.dur - .1) { mudo(f); f.ini -= f.t * 1000; t = f.t; }
      var c = audio.currentTime, e = c - t;                      // o relógio é suave; o áudio manda
      if (Math.abs(e) > .12) { f.ini -= e * 1000; t = c; } else f.ini -= e * 60;
    }
    f.t = t;
    if (t >= f.d.dur) { atual = null; vez++; B.emitir('fala:fim', { id: f.id, cortada: false }); }
  }, -5);

  function visema(keys, t) {
    var v = 'X'; for (var i = 0; i < keys.length && keys[i][0] <= t; i++) v = keys[i][1];
    return V[v];
  }
  var CH = ['mw', 'mh', 'mc', 'mt', 'ml'];
  /* Porte de lipsync.Line.mouth: média de três instantes e abertura guiada pelo volume. */
  function boca() {
    var f = atual; if (!f || f.esperando) return null;
    var t = f.t, o = { mw: 0, mh: 0, mc: 0, mt: 0, ml: 0 }, am = [[-.035, .25], [0, .5], [.035, .25]];
    am.forEach(function (a) { var v = visema(f.d.bocas, t + a[0]); CH.forEach(function (c) { o[c] += (v[c] || 0) * a[1]; }); });
    var env = num(f.d.env[Math.min(f.d.env.length - 1, Math.max(0, Math.floor(t * 50)))]) * 1.15;
    o.mh *= .25 + .95 * Math.min(1.15, Math.pow(env, .6));
    o.energia = env;
    return o;
  }
  function bandas(sai) {
    var f = atual, i;
    if (!f || f.esperando) { for (i = 0; i < 6; i++) sai[i] = 0; return sai; }
    var q = Math.max(0, f.t * 25), k = Math.floor(q), n = f.d.bandas.length / 6 - 1, a = Math.min(n, k), b = Math.min(n, k + 1), w = q - k;
    for (i = 0; i < 6; i++) sai[i] = num(f.d.bandas[a * 6 + i]) * (1 - w) + num(f.d.bandas[b * 6 + i]) * w;
    return sai;
  }

  /* --------------------------------------------------------- ligar o som */
  function avisar() { B.emitir('som:mudou', { ligado: som, esperando: som && preso, liberado: liberado }); }
  function ligar(sim, gesto) {
    som = !!sim; B.salvar('som', som ? '1' : '0');
    if (!som && atual && !atual.mudo) { var t = atual.t; mudo(atual); atual.ini -= t * 1000; }     // cala na hora, legenda continua
    if (som && gesto) { criar(); aquecer(['sound_on', 'introduction', 'goal', 'progress']); }
    avisar();
  }

  /* ------------------------------------------- som ligado desde a abertura */
  function prender(e) { if (e && e.name === 'NotAllowedError' && !liberado && !preso) { preso = true; avisar(); } }
  function abrir() {
    if (liberado) return; liberado = true; preso = false;
    ['pointerup', 'touchend', 'keydown'].forEach(function (n) { removeEventListener(n, entrar, true); }); removeEventListener('click', primeiroClique);
    avisar(); aquecer(['introduction', 'goal', 'progress']);
  }
  /* 50 ms de silêncio: pergunta ao navegador se já pode tocar e destrava o elemento de áudio */
  function silencio() {
    function n(v, b) { var o = ''; while (b--) { o += String.fromCharCode(v & 255); v >>= 8; } return o; }
    return 'data:audio/wav;base64,' + btoa('RIFF' + n(436, 4) + 'WAVEfmt ' + n(16, 4) + n(1, 2) + n(1, 2) + n(8000, 4) + n(8000, 4) + n(1, 2) + n(8, 2) + 'data' + n(400, 4) + new Array(401).join('\x80'));
  }
  function destravar() {
    if (atual && !atual.mudo) return;
    var a = criar(), p; a.src = silencio(); p = a.play(); if (p && p.then) p.then(abrir).catch(prender);
  }
  /* fala que estava só na legenda: recomeça com voz, para ninguém perder o começo */
  function entrar(e) {
    var f = atual; if (!som || liberado || !f || !f.mudo) return;
    if (e && e.target && e.target.closest && e.target.closest('[data-som]')) return;               // o botão cuida de si
    var a = criar(), minha = vez, p; a.src = PASTA + f.id + '.mp3'; a.volume = 1; p = a.play();
    if (p && p.then) p.then(function () {
      abrir(); if (minha !== vez || atual !== f || !som) { if (minha === vez) a.pause(); return; }
      f.mudo = false; f.t = 0; f.ini = performance.now() - a.currentTime * 1000;
    }).catch(prender);
  }
  /* primeiro clique com o Arthur calado: num ponto vazio ele puxa conversa; num
     botão ou link o som só é destravado, e a próxima fala já sai com voz */
  function primeiroClique(e) {
    if (!som || liberado || atual) return;
    if (!e.target.closest('a,button,label,input,summary,[role="button"],[tabindex]')) B.emitir('som:toque');
    if (!atual) destravar();
  }
  ['pointerup', 'touchend', 'keydown'].forEach(function (n) { addEventListener(n, entrar, true); });
  addEventListener('click', primeiroClique);
  if (som) destravar();

  /* deixa no cache do navegador as falas que vêm a seguir */
  function aquecer(ids) {
    if (!som || !B.web || !window.fetch) return;
    var c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return;
    ids.forEach(function (i) { if (!aquecidas[i] && F[i]) { aquecidas[i] = 1; fetch(PASTA + i + '.mp3').catch(function () { aquecidas[i] = 0; }); } });
  }
  addEventListener('pagehide', function () { parar(true); });

  return {
    tocar: tocar, parar: parar, boca: boca, bandas: bandas, ligar: ligar, aquecer: aquecer,
    get ligado() { return som; }, get esperando() { return som && preso; }, get falando() { return !!atual; }, get atual() { return atual; }
  };
})();
