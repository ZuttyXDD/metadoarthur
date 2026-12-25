/* ==========================================================================
   Apoiar: escolha de valor e prévia. Nada é cobrado nem simulado aqui.
   Quando a integração existir, só servicos.apoiar() muda de resposta.
   ========================================================================== */
window.MDA = window.MDA || {};

MDA.apoio = (function () {
  'use strict';
  var B = MDA.base, $ = B.$;
  function iniciar() {
    var f = $('#form-apoio'); if (!f) return;
    var cfg = MDA.servicos.dados.apoio, m = MDA.servicos.metaLocal(), caixa = $('.valores', f), livre = $('#valor-livre'), erro = $('#erro-valor'), botao = $('button[type=submit]', f), aviso = $('#aviso-apoio'), pb = $('.previa__barras', f), pt = $('.previa p', f), valor = cfg.sugestoes[2] || cfg.sugestoes[0], barrinhas = [];
    cfg.sugestoes.forEach(function (c) {
      var l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
      l.className = 'valor'; i.type = 'radio'; i.name = 'valor'; i.value = c; i.checked = c === valor; s.textContent = B.reais(c, true); l.appendChild(i); l.appendChild(s); caixa.appendChild(l);
    });
    for (var k = 0; k < m.barras; k++) { var b = document.createElement('i'); b.style.setProperty('--h', 26 + 13 * Math.sin(k * .5) + 7 * Math.sin(k * 1.3)); pb.appendChild(b); barrinhas.push(b); }
    var acesas = Math.floor(m.arrecadado / m.porBarra);

    /* aceita 35, 35,5, 35.50, 1.250,00 e devolve centavos; null = não é um valor */
    function ler(t) {
      t = t.replace(/[R$\s\u00a0]/g, ''); if (!t) return NaN;
      if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d+([.,]\d{1,2})?$/.test(t)) t = t.replace(',', '.'); else return null;
      return Math.round(parseFloat(t) * 100);
    }
    function pintar() {
      var ok = valor > 0, q = ok ? valor / m.porBarra : 0, n = Math.floor(q + 1e-6);
      barrinhas.forEach(function (b, i) { b.className = i < acesas ? 'ja' : i < acesas + Math.max(ok ? 1 : 0, n) ? 'on' : ''; b.style.setProperty('--n', Math.max(0, i - acesas)); });
      pt.textContent = !ok ? 'Escolha um valor para ver quantas barrinhas ele acende.' : n >= 1 ? B.reais(valor, true) + (n === 1 ? ' acendem 1 barrinha da trilha.' : ' acendem ' + n + ' barrinhas da trilha.') : B.reais(valor, true) + ' já começam a acender uma barrinha.';
      botao.textContent = ok ? 'Apoiar com ' + B.reais(valor, true) : 'Apoiar a meta'; aviso.hidden = true;
    }
    function falha(t) { erro.textContent = t; livre.setAttribute('aria-invalid', t ? 'true' : 'false'); }
    caixa.addEventListener('change', function (e) { valor = +e.target.value; livre.value = ''; falha(''); pintar(); B.emitir('apoio:escolheu', { i: Math.max(0, cfg.sugestoes.indexOf(valor)) }); MDA.dialogos.disparar('valor', true); });
    livre.addEventListener('input', function () {
      B.$$('input[type=radio]', f).forEach(function (r) { r.checked = false; });
      var c = ler(livre.value); if (c === null) { valor = 0; falha('Digite só o número, por exemplo 35,00.'); }
      else if (isNaN(c)) { valor = 0; falha(''); } else if (c < cfg.minimo) { valor = 0; falha('O menor valor é ' + B.reais(cfg.minimo) + '.'); } else if (c > cfg.maximo) { valor = 0; falha('O maior valor é ' + B.reais(cfg.maximo, true) + ', o total da meta.'); } else { valor = c; falha(''); }
      pintar();
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (!valor) { if (!erro.textContent) falha('Escolha um valor acima ou digite outro.'); B.emitir('apoio:erro'); livre.focus(); return; }
      botao.disabled = true;
      MDA.servicos.apoiar(valor).then(function (r) {
        if (r.situacao === 'indisponivel') { aviso.hidden = false; aviso.textContent = 'Os apoios ainda não abriram. Nada foi cobrado e nenhum pagamento foi criado.'; B.emitir('apoio:aviso'); MDA.dialogos.disparar('apoiar', true); }
        /* FUTURO: aqui entra a tela do Pix com r.qrcode e r.copiaECola, vindos do servidor. */
      }).catch(function () { aviso.hidden = false; aviso.textContent = 'Não deu para falar com o servidor. Nada foi cobrado. Tente de novo em alguns minutos.'; }).then(function () { botao.disabled = false; });
    });
    pintar();
  }
  return { iniciar: iniciar };
})();
