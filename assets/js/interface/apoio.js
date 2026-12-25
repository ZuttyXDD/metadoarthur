/* ==========================================================================
   Apoiar: escolha de valor e prévia.
   Com os apoios fechados, nada é cobrado nem simulado aqui. Abertos, o botão
   pede a cobrança ao servidor e a tela do Pix (pix.js) assume.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.apoio = (function () {
  'use strict';
  var B = MDA.base, $ = B.$, S = MDA.servicos;

  /* fileira de barrinhas: devolve pintar(antes, soma), em centavos */
  function barras(el) {
    var m = S.metaLocal(), l = [], k, b; el.textContent = '';
    for (k = 0; k < m.barras; k++) { b = document.createElement('i'); b.style.setProperty('--h', 26 + 13 * Math.sin(k * .5) + 7 * Math.sin(k * 1.3)); el.appendChild(b); l.push(b); }
    return function (antes, soma) {
      var ja = Math.floor(antes / m.porBarra + 1e-6), novas = soma > 0 ? Math.max(1, Math.floor((antes + soma) / m.porBarra + 1e-6) - ja) : 0;
      l.forEach(function (b, i) { b.className = i < ja ? 'ja' : i < ja + novas ? 'on' : ''; b.style.setProperty('--n', Math.max(0, i - ja)); });
    };
  }
  function iniciar() {
    var f = $('#form-apoio'); if (!f) return;
    var cfg = S.dados.apoio, caixa = $('.valores', f), livre = $('#valor-livre'), erro = $('#erro-valor'), botao = $('button[type=submit]', f), aviso = $('#aviso-apoio'), pintarBarras = barras($('.previa__barras', f)), pt = $('.previa p', f), valor = cfg.sugestoes[2] || cfg.sugestoes[0], ocupado = false;
    cfg.sugestoes.forEach(function (c) {
      var l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
      l.className = 'valor'; i.type = 'radio'; i.name = 'valor'; i.value = c; i.checked = c === valor; s.textContent = B.reais(c, true); l.appendChild(i); l.appendChild(s); caixa.appendChild(l);
    });

    /* aceita 35, 35,5, 35.50, 1.250,00 e devolve centavos; null = não é um valor */
    function ler(t) {
      t = t.replace(/[R$\s\u00a0]/g, ''); if (!t) return NaN;
      if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d+([.,]\d{1,2})?$/.test(t)) t = t.replace(',', '.'); else return null;
      return Math.round(parseFloat(t) * 100);
    }
    function rotulo() { botao.textContent = ocupado ? 'Gerando o Pix...' : S.modo === 'fechado' ? (valor > 0 ? 'Apoiar com ' + B.reais(valor, true) : 'Apoiar a meta') : valor > 0 ? 'Gerar Pix de ' + B.reais(valor, true) : 'Gerar Pix'; }
    function pintar() {
      var m = S.metaLocal(), ok = valor > 0, n = Math.floor((ok ? valor / m.porBarra : 0) + 1e-6); pintarBarras(m.arrecadado, ok ? valor : 0);
      pt.textContent = !ok ? 'Escolha um valor para ver quantas barrinhas ele acende.' : n >= 1 ? B.reais(valor, true) + (n === 1 ? ' acendem 1 barrinha da trilha.' : ' acendem ' + n + ' barrinhas da trilha.') : B.reais(valor, true) + ' já começam a acender uma barrinha.';
      rotulo(); aviso.hidden = true;
    }
    function falha(t) { erro.textContent = t; livre.setAttribute('aria-invalid', t ? 'true' : 'false'); }
    function avisar(t) { aviso.hidden = false; aviso.textContent = t; B.emitir('apoio:aviso'); }
    caixa.addEventListener('change', function (e) { valor = +e.target.value; livre.value = ''; falha(''); pintar(); B.emitir('apoio:escolheu', { i: Math.max(0, cfg.sugestoes.indexOf(valor)) }); MDA.dialogos.disparar('valor', true); });
    livre.addEventListener('input', function () {
      B.$$('input[type=radio]', f).forEach(function (r) { r.checked = false; });
      var c = ler(livre.value); if (c === null) { valor = 0; falha('Digite só o número, por exemplo 35,00.'); }
      else if (isNaN(c)) { valor = 0; falha(''); } else if (c < cfg.minimo) { valor = 0; falha('O menor valor é ' + B.reais(cfg.minimo) + '.'); } else if (c > cfg.maximo) { valor = 0; falha('O maior valor é ' + B.reais(cfg.maximo, true) + ', o total da meta.'); } else { valor = c; falha(''); }
      pintar();
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (ocupado) return;
      if (!valor) { if (!erro.textContent) falha('Escolha um valor acima ou digite outro.'); B.emitir('apoio:erro'); livre.focus(); return; }
      if (S.modo !== 'fechado' && S.metaLocal().falta <= 0) { avisar('A meta já foi alcançada, então não precisa mais. Obrigado!'); return; }
      ocupado = S.modo !== 'fechado'; aviso.hidden = true; f.setAttribute('aria-busy', 'true'); rotulo(); if (ocupado) MDA.pix.preparar();
      S.apoiar(valor).then(function (r) {
        ocupado = false; if (r.situacao === 'aguardando') { MDA.pix.abrir(r); return; }
        avisar('Os apoios ainda não abriram. Nada foi cobrado e nenhum pagamento foi criado.'); MDA.dialogos.disparar('apoiar', true);
      }).catch(function (e) {
        ocupado = false;
        avisar(e && e.situacao === 'muitos_pedidos' ? 'Foram muitos pedidos seguidos. Nada foi cobrado. Espere um minuto e tente de novo.' : 'Não deu para gerar o Pix agora. Nada foi cobrado. Tente de novo em alguns minutos.');
      }).then(function () { f.removeAttribute('aria-busy'); rotulo(); });
    });
    B.ouvir('meta:mudou', function () { var h = aviso.hidden; pintar(); aviso.hidden = h; });
    pintar();
  }
  return { iniciar: iniciar, barras: barras };
})();
