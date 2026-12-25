/* ==========================================================================
   DADOS DO SITE — este é o arquivo para editar no dia a dia.
   Valores sempre em CENTAVOS (R$ 2.300,00 = 230000), para não haver erro de
   arredondamento quando o Pix for integrado.
   ========================================================================== */
window.MDA_DADOS = {

  /* -------------------------------------------------------- meta do ano */
  meta: {
    ano: 2027,
    nome: 'Galaxy Tab S10 Lite',
    descricao: 'Um tablet para desenhar, estudar e criar em qualquer lugar. Vem com caneta S Pen e capa.',
    valor: 230000,

    /* Quanto já foi juntado, em centavos: R$ 150 = 15000. A barra, a porcentagem e o tablet seguem este número.
       arrecadadoDemonstracao: true mostra um aviso de que o valor é só de demonstração. */
    arrecadado: 0,
    arrecadadoDemonstracao: false,

    /* Cada barrinha da trilha vale valor / barras. 2.300 / 46 = R$ 50. */
    barras: 46,

    /* Preço de referência, com link. Atualize quando pesquisar de novo. Para esconder: preco: null */
    preco: {
      valor: 227905, forma: 'no Pix', loja: 'Mercado Livre', pesquisa: '24/12/2026',
      link: 'https://www.mercadolivre.com.br/tablet-samsung-galaxy-tab-s10-lite-wifi-128gb-6gb-ram-tela-109-s-pen-e-capa-smartbook-cover-inclusas-vermelho/p/MLB54115375'
    },

    /* Sem foto, o site mostra só o modelo 3D. Para pôr uma foto sua, troque null por:
       { arquivo: 'assets/img/minha-foto.webp', largura: 800, altura: 800, alternativo: 'O que aparece na foto', credito: 'Foto: quem tirou', link: '' } */
    foto: null
  },

  /* -------------------------------------------------------------- apoio */
  apoio: {
    aberto: false,                                   // vira true quando o Pix estiver integrado
    sugestoes: [1000, 2500, 5000, 10000, 20000],
    minimo: 100,
    maximo: 230000
  },

  /* ---------------------------------------------------------------- voz */
  /* true: o Arthur já chega falando. Se o navegador segurar o som, a voz começa
     no primeiro toque na página. false: a voz só liga pelo botão. */
  voz: { ligada: true },

  /* ---------------------------------------------------- música e efeitos */
  /* volume da música: de 0 a 1. O visitante liga e desliga no botão de som do topo. */
  musica: { ligada: true, volume: 1 },
  efeitos: { ligados: true },

  /* ---------------------------------------------------------- histórico */
  /* Uma linha por ano: { ano, nome, descricao, concluida }
     Se a meta não foi alcançada, use concluida: false e coloque valor e arrecadado (em centavos):
     a figurinha mostra até quantos por cento ela chegou. */
  historico: [
    { ano: 2026, nome: 'Nintendo Switch 2', descricao: 'Foi a meta do Arthur em 2026.', concluida: true }
  ],

  /* --------------------------------------------------------- apoiadores */
  /* Só entra quem autorizar: { nome: 'Nome escolhido pela pessoa', ano: 2027 } */
  apoiadores: [],

  /* ------------------------------------------------------------ contato */
  /* Aparece no rodapé e na página de privacidade, à vista de todos. Vazio: o site avisa que ainda não há contato. */
  contato: { email: 'tutu18417@gmail.com' }
};
