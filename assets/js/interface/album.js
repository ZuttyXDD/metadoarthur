/* ==========================================================================
   Álbum de metas e mural de apoiadores.
   Cada ano é uma figurinha: inclina com o ponteiro, tem brilho holográfico e
   vira ao clicar para contar a história. A arte é gerada a partir do ano.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.album = (function () {
  'use strict';
  var B = MDA.base, S = 'http://www.w3.org/2000/svg';
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt !== undefined) e.textContent = txt; return e; }
  function sv(t, a) { var e = document.createElementNS(S, t); for (var k in a) e.setAttribute(k, a[k]); return e; }

  /* montanha de barras única para cada ano, com a altura final igual ao progresso */
  function arte(ano, fr) {
    var s = sv('svg', { viewBox: '0 0 200 240', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }), r = ano * 9301 % 233280, tons = [['#6B49A8', '#8E7BC8', '#BDA9F2'], ['#35225A', '#6B49A8', '#A48CE0'], ['#8E7BC8', '#BDA9F2', '#E9E1FF']][ano % 3];
    function ale() { r = (r * 9301 + 49297) % 233280; return r / 233280; }
    s.appendChild(sv('circle', { cx: 60 + ale() * 90, cy: 118 + ale() * 16, r: 34 + ale() * 16, fill: tons[1], opacity: .55 }));
    for (var f = 0; f < 3; f++) for (var i = 0; i < 9; i++) { var pico = 5 + ale() * 1.2, h = (150 - f * 34) * (1 - Math.abs(i - pico) * .115) + ale() * 22; s.appendChild(sv('rect', { x: i * 24 - 10 + f * 7, y: 250 - h, width: 19, height: h + 20, rx: 9.5, fill: f === 2 ? (i / 9 < fr ? '#FFFFFF' : tons[1]) : tons[f], opacity: f === 2 ? 1 : .8 })); }
    return s;
  }
  function figurinha(m, atual) {
    var li = el('li', 'figurinha' + (atual ? ' figurinha--atual' : '')), b = el('button', 'figurinha__giro'), fr = !atual && m.concluida ? 1 : m.valor ? Math.min(1, m.arrecadado / m.valor) : 0;
    b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.setAttribute('data-arthur', 'encantado');
    var a = el('span', 'figurinha__lado'), ar = el('span', 'figurinha__arte'); ar.appendChild(arte(m.ano, fr)); ar.appendChild(el('strong', '', m.ano)); if (m.exemplo) ar.appendChild(el('span', 'carimbo', 'Exemplo')); a.appendChild(ar);
    var estado = atual ? 'Em andamento' : m.concluida ? 'Meta alcançada' : 'Chegou a ' + Math.floor(fr * 100) + '%';
    a.appendChild(el('span', 'figurinha__nome', m.nome)); a.appendChild(el('span', 'figurinha__info', m.exemplo ? 'Modelo de figurinha' : estado)); a.appendChild(el('span', 'figurinha__brilho'));
    var v = el('span', 'figurinha__lado figurinha__verso'); v.appendChild(el('b', '', m.ano + ': ' + m.nome)); v.appendChild(el('span', '', m.descricao)); v.appendChild(el('span', '', estado + (m.exemplo ? ' (exemplo)' : '')));
    b.appendChild(a); b.appendChild(v); li.appendChild(b); v.setAttribute('aria-hidden', 'true');
    b.addEventListener('click', function () { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); a.setAttribute('aria-hidden', on ? 'true' : 'false'); v.setAttribute('aria-hidden', on ? 'false' : 'true'); if (on && MDA.estacoes.estado === 'aqui' && !MDA.voz.falando) MDA.estacoes.arthur.sentir('surpresa', 1); });
    li.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || B.pref.reduzir) return; var r = li.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      li.classList.add('mexe'); b.style.setProperty('--ry', ((x - .5) * 24).toFixed(2)); b.style.setProperty('--rx', ((.5 - y) * 18).toFixed(2)); b.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); b.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    li.addEventListener('pointerleave', function () { li.classList.remove('mexe'); b.style.setProperty('--rx', 0); b.style.setProperty('--ry', 0); });
    return li;
  }
  /* espaço vazio do álbum, para um ano que ainda não chegou */
  function vaga(ano) { var li = el('li', 'figurinha figurinha--vaga'); li.appendChild(el('strong', '', ano)); li.appendChild(el('span', '', 'Espaço guardado')); return li; }
  /* mural: um tijolo para cada pessoa, sem limite, e os espaços guardados até completar a parede */
  function mural(vez) {
    MDA.servicos.apoiadores().then(function (r) {
      var l = r.nomes; if (!r.completo && vez < 3) setTimeout(mural, [4000, 12000, 30000][vez], vez + 1);
      B.$$('.tijolos').forEach(function (ul) {
        var vagas = Math.ceil(Math.max(+ul.getAttribute('data-vagas') || 12, l.length) / 12) * 12, f = document.createDocumentFragment();   // múltiplo de 12: fecha a fileira com 2, 3 ou 4 tijolos
        if (ul.closest('.parede')) { var topo = el('li', 'tampo'); topo.setAttribute('aria-hidden', 'true'); f.appendChild(topo); }
        for (var i = 0; i < vagas; i++) { var li = el('li', l[i] ? 'gente' : '', l[i] ? l[i].nome : ''); if (l[i]) li.setAttribute('dir', 'auto'); else li.setAttribute('aria-hidden', 'true'); f.appendChild(li); }
        ul.textContent = ''; ul.appendChild(f);
      });
      B.$$('[data-mural-vazio]').forEach(function (e) { e.hidden = l.length > 0 || !r.completo; }); B.$$('[data-mural-cheio]').forEach(function (e) { e.hidden = !l.length; }); B.$$('[data-mural-falhou]').forEach(function (e) { e.hidden = r.completo; });
      B.$$('[data-mural-total]').forEach(function (e) { e.textContent = l.length === 1 ? '1 pessoa já está no mural.' : l.length + ' pessoas já estão no mural.'; });
    });
  }
  function iniciar() {
    var D = MDA.servicos.dados, m = MDA.servicos.metaLocal();
    B.$$('.album').forEach(function (ul) {
      /* do ano mais antigo ao atual; o que falta para fechar a fileira de quatro vira espaço guardado */
      var max = +ul.getAttribute('data-max') || 99, antes = D.historico.slice().sort(function (a, b) { return a.ano - b.ano; }).slice(-max), i;
      antes.forEach(function (h) { ul.appendChild(figurinha(h, false)); }); ul.appendChild(figurinha(Object.assign({ exemplo: false }, m), true));
      for (i = 1; (antes.length + i) % 4; i++) ul.appendChild(vaga(m.ano + i));
    });
    B.ouvir('meta:mudou', function () {
      B.$$('.figurinha--atual').forEach(function (li) { if (!li.contains(document.activeElement) && !li.querySelector('[aria-pressed=true]')) li.parentNode.replaceChild(figurinha(Object.assign({ exemplo: false }, MDA.servicos.metaLocal()), true), li); });
    });
    B.$$('[data-tem-exemplo]').forEach(function (e) { e.hidden = !D.historico.some(function (h) { return h.exemplo; }); });
    if (B.$('.tijolos')) { mural(0); B.ouvir('mural:mudou', function () { mural(0); }); }
  }
  return { iniciar: iniciar };
})();
