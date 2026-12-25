/* ==========================================================================
   Arthur — diálogos por contexto
   Decide O QUE ele fala e QUANDO. Regras para não encher o visitante:
     - cada contexto tem descanso próprio e um limite por visita
     - falas espontâneas respeitam um silêncio mínimo entre si
     - uma fala espontânea nunca corta outra; só um clique corta
     - dentro do contexto, só repete depois de usar todas as opções
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.dialogos = (function () {
  'use strict';
  var B = MDA.base, voz = MDA.voz;
  var SILENCIO = 7;                     // segundos entre falas espontâneas

  /* expr = expressão do kit; gesto = animação do kit que acompanha a fala */
  var FALAS = {
    greeting:      { expr: 'feliz', gesto: 'acenar' },
    greeting_2:    { expr: 'feliz', gesto: 'acenar' },
    welcome_back:  { expr: 'encantado', gesto: 'comemorar', vezes: 2 },
    introduction:  { expr: 'sorriso', gesto: 'conversar' },
    goal:          { expr: 'encantado', gesto: 'conversar_animado', olhar: '#palco-tablet' },
    goal_2:        { expr: 'orgulhoso', gesto: 'pensar' },
    progress:      { expr: 'encantado', gesto: 'surpresa_corpo', olhar: '#barra' },
    progress_2:    { expr: 'determinado', gesto: 'conversar', olhar: '#barra' },
    progress_3:    { expr: 'riso', gesto: 'rir_corpo', vezes: 4 },
    support:       { expr: 'sorriso', gesto: 'conversar', olhar: '#form-apoio' },
    support_value: { expr: 'feliz', gesto: 'joinha' },
    support_soon:  { expr: 'nervoso', gesto: 'dar_de_ombros' },
    thanks:        { expr: 'feliz', gesto: 'aplaudir', vezes: 4 },
    history:       { expr: 'orgulhoso', gesto: 'conversar', olhar: '#album' },
    history_2:     { expr: 'piscadela', gesto: 'joinha' },
    supporters:    { expr: 'feliz', gesto: 'conversar' },
    curiosity:     { expr: 'curioso', gesto: 'cocar_cabeca', vezes: 1 },
    surprise:      { expr: 'espanto', gesto: 'surpresa_corpo', fx: ['susto'] },
    tickle:        { expr: 'gargalhada', gesto: 'rir_corpo', vezes: 9 },
    dance:         { expr: 'feliz', gesto: 'dancar', vezes: 7, fx: ['notas'] },
    medal:         { expr: 'encantado', gesto: 'conversar_animado', olhar: '#palco-medalha' },
    idle_music:    { expr: 'pensativo', gesto: 'pensar', fx: ['notas'] },
    idle_cursor:   { expr: 'desconfiado', gesto: 'maos_na_cintura' },
    idle_still:    { expr: 'piscadela', gesto: 'cumprimentar' },
    sound_on:      { expr: 'feliz', gesto: 'joinha' },
    privacy:       { expr: 'piscadela', gesto: 'joinha' },
    not_found:     { expr: 'confuso', gesto: 'dar_de_ombros', fx: ['duvida'] },
    goodbye:       { expr: 'feliz', gesto: 'acenar' }
  };

  /* descanso = segundos até poder repetir; max = vezes por página aberta */
  var CONTEXTOS = {
    entrada:      { falas: ['greeting', 'greeting_2'], max: 1 },
    retorno:      { falas: ['welcome_back'], max: 1 },
    apresentacao: { falas: ['introduction'], max: 1 },
    meta:         { falas: ['goal', 'goal_2'], descanso: 90, max: 2 },
    progresso:    { falas: ['progress', 'progress_2'], descanso: 60, max: 2 },
    cocegas:      { falas: ['progress_3', 'progress_2'], descanso: 45, max: 3 },
    apoio:        { falas: ['support'], descanso: 120, max: 1 },
    valor:        { falas: ['support_value'], descanso: 90, max: 1 },
    apoiar:       { falas: ['support_soon', 'thanks'], descanso: 0, ordem: true },
    pagou:        { falas: ['thanks'], descanso: 0 },
    historico:    { falas: ['history', 'history_2'], descanso: 60, max: 2 },
    apoiadores:   { falas: ['supporters'], descanso: 120, max: 1 },
    curiosidade:  { falas: ['curiosity'], descanso: 150, max: 1 },
    cutucar:      { falas: ['surprise', 'tickle', 'dance'], descanso: 0, ordem: true },
    medalha:      { falas: ['medal'], descanso: 8 },
    tablet:       { falas: ['goal', 'goal_2'], descanso: 8 },
    ocioso:       { falas: ['idle_music', 'idle_still'], descanso: 50, max: 2 },
    mouse:        { falas: ['idle_cursor'], descanso: 300, max: 1 },
    som:          { falas: ['sound_on'], descanso: 0 },
    privacidade:  { falas: ['privacy'], max: 1 },
    erro404:      { falas: ['not_found'], max: 1 },
    despedida:    { falas: ['goodbye'], descanso: 120, max: 1 }
  };
  Object.keys(CONTEXTOS).forEach(function (k) { var c = CONTEXTOS[k]; c.usos = 0; c.quando = -1e9; c.saco = []; c.i = 0; });

  var ultimaFala = -1e9, pronto = false, pendente = null;
  function agora() { return performance.now() / 1000; }

  function escolher(c) {
    if (c.ordem) return c.falas[c.i++ % c.falas.length];
    if (!c.saco.length) c.saco = c.falas.slice();
    return c.saco.shift();
  }

  /* clique = veio de um ato do visitante: pode cortar a fala atual e não espera o silêncio mínimo */
  function disparar(nome, clique) {
    var c = CONTEXTOS[nome], t = agora(); if (!c || !pronto || document.hidden) return false;
    if (c.max && c.usos >= c.max) return false;
    if (t - c.quando < (c.descanso || 0)) return false;
    if (!clique && voz.falando) { if (nome !== 'curiosidade' && nome !== 'ocioso' && nome !== 'mouse') pendente = { nome: nome, ate: t + 6 }; return false; }
    if (!clique && t - ultimaFala < SILENCIO && nome !== 'entrada' && nome !== 'retorno') { if (/^(meta|progresso|apoio|historico|apoiadores|despedida)$/.test(nome)) pendente = { nome: nome, ate: t + SILENCIO + 3 }; return false; }
    var id = c.filtro ? c.filtro(escolher(c)) : escolher(c);
    c.usos++; c.quando = t; pendente = null;
    if (!voz.tocar(id)) return false;
    ultimaFala = t;
    return id;
  }
  B.ouvir('fala:fim', function () { ultimaFala = agora(); });

  /* uma fala de seção que esbarrou em outra tenta de novo, se ainda fizer sentido */
  setInterval(function () {
    if (!pendente || document.hidden) return;
    if (agora() > pendente.ate) { pendente = null; return; }
    var n = pendente.nome; if (MDA.estacoes && MDA.estacoes.contexto && MDA.estacoes.contexto !== n) { pendente = null; return; }
    if (!voz.falando && agora() - ultimaFala >= SILENCIO * .55) { var u = ultimaFala; ultimaFala = -1e9; if (!disparar(n)) ultimaFala = u; }
  }, 700);

  return {
    disparar: disparar, info: function (id) { return FALAS[id] || {}; }, contextos: CONTEXTOS,
    iniciar: function () { pronto = true; }, get desdeUltima() { return agora() - ultimaFala; }
  };
})();
