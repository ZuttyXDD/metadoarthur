# Meta do Arthur

Site estático de `metasdoarthur.com.br`. Abre em qualquer hospedagem de arquivos, sem Node.js e sem servidor.

Para ver agora: dê dois cliques em `index.html`.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie **o conteúdo desta pasta** para a raiz dele (o `index.html` precisa ficar na raiz). Não esqueça o arquivo `.nojekyll`, que pode aparecer como oculto.
2. No repositório: **Settings > Pages > Build and deployment > Deploy from a branch**. Escolha `main` e `/ (root)`.
3. Em alguns minutos o site abre em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`. Todos os caminhos são relativos, então funciona dentro da subpasta.

### Domínio próprio

O endereço é `metasdoarthur.com.br`. No GitHub Pages ele fica em **Settings > Pages > Custom domain**, com **Enforce HTTPS** ligado.

**Ao atualizar o site, não apague o arquivo `CNAME`** se ele existir no repositório: é ele que liga o domínio. Ele não vem nesta pasta.

## Editar o dia a dia

Quase tudo fica em **`data/meta.js`**, com comentários:

| Quero mudar | Campo |
|---|---|
| Nome, descrição, valor e ano da meta | `meta` |
| Quanto já foi juntado fora do Pix do site | `meta.arrecadado` (em centavos) |
| Mostrar aviso de valor de demonstração | `meta.arrecadadoDemonstracao: true` |
| Preço de referência e link do anúncio | `meta.preco` (`null` esconde) |
| Foto da meta (opcional) | `meta.foto` e o arquivo em `assets/img/` |
| Valores sugeridos | `apoio.sugestoes` |
| Abrir ou fechar os apoios por Pix | `apoio.aberto` (leia `docs/INTEGRACAO-EFI.md` antes) |
| Figurinhas de anos anteriores | `historico` |
| Nomes no mural | entram sozinhos (veja abaixo); à mão, em `apoiadores` |
| Voz ligada ao abrir | `voz.ligada` (`false` deixa só pelo botão) |
| Música de fundo | `musica.ligada` e `musica.volume` (0 a 1) |
| Efeitos sonoros | `efeitos.ligados` |
| E-mail de contato | `contato.email` |

> **Quando juntar dinheiro:** mude só `meta.arrecadado`, em centavos (R$ 150 = `15000`). O que entrar pelo Pix do site é somado sozinho: não some de novo. Com zero, a trilha começa vazia e o Arthur não diz que já avançou.

O texto de abertura (`index.html`), a imagem do banner e as imagens `palco-*.webp` citam o Galaxy Tab S10 Lite. Ao trocar de meta, atualize também esses arquivos.

### Mural de quem ajudou

Quem apoia pode escrever um nome ou apelido na tela do Pix, ou escolher aparecer como Anônimo. A pessoa entra no mural sozinha quando o Pix cai. O servidor verifica cada nome, e o impróprio aparece como "Anônimo". O mural mostra todo mundo, sem limite, junto com os nomes de `apoiadores` em `data/meta.js`.

Para corrigir ou tirar alguém existe uma página com senha, a `/painel` do servidor.

Não escreva o mesmo nome nos dois lugares, ou ele aparece duas vezes.

## Estrutura

```
index.html                 página inicial
404.html                   página de erro (funciona em subpasta e no domínio)
pages/                     historico, apoiadores, privacidade
data/meta.js               DADOS DO SITE
docs/INTEGRACAO-EFI.md     como o Pix funciona, como abrir e como fechar
assets/
  css/                     base.css (tudo que se repete) e inicio.css
  fonts/                   Parkinsans, Figtree e Poppins, com licenças
  logo/                    SVG e PNG, claro e escuro, ícones
  img/                     banners, palco de reserva, foto do tablet
  audio/arthur/            28 falas em MP3
  audio/efeitos/           15 efeitos em MP3
  audio/musica-calma.mp3   música de fundo, cerca de 2 minutos
  js/
    base.js                relógio de animação, ponteiro, preferências, molas
    servicos.js            única porta para dados e para o servidor do Pix
    principal.js           ordem de partida
    arthur/                o mascote
    cena3d/                palco, tablet, medalha e partículas em Three.js
    interface/             menu, sons, trilha, apoio, tela do Pix, álbum
    vendor/                Three.js reduzido e o gerador de QR Code, com licenças
```

Não há etapa de compilação: edite o arquivo e publique.

### O Arthur por dentro

| Arquivo | O que faz |
|---|---|
| `nucleo.js`, `cabelo.js`, `rig.js` | porte do motor do 2D Animation Studio Kit para Canvas 2D |
| `dados.js` | ficha, 28 expressões, bocas e movimentos, exportados do kit sem alteração |
| `cerebro.js` | olhar, piscar, respirar, reagir, expressar |
| `voz.js`, `falas-dados.js` | áudio, sincronia labial e palavra destacada |
| `dialogos.js` | quando ele fala, com descanso e limite por contexto |
| `estacoes.js` | em qual seção ele está e o balão de legenda |

Para mudar uma regra de fala (descanso, limite, expressão), edite `CONTEXTOS` e `FALAS` em `dialogos.js`. **Para trocar o texto de uma fala é preciso gerar o MP3 de novo**, porque a boca e a legenda seguem o áudio.

Voz: Paulo (`o1OFbwdvCgUIEgO4HfqF`), modelo `eleven_v4`, sempre com `[high voice]`, como manda a ficha.

### Música e efeitos

`interface/sons.js` cuida dos dois. Para trocar um som, substitua o MP3 mantendo o nome.

- **Música:** versão longa e calma do tema "Quarto lo-fi" do 2D Animation Studio Kit, com a mesma harmonia e melodia nova.
- **Efeitos:** treze vieram do kit, suavizados e nivelados; `lapis` e `nota` são novos.
- Tudo foi gerado por código, sem amostras de terceiros.

## Cores

| Nome | Cor | De onde vem |
|---|---|---|
| Roxo | `#4B3278` | camisa do Arthur |
| Noite | `#2F1D50` | sombra do roxo |
| Violeta | `#6B49A8` | tênis |
| Lilás | `#8E7BC8` | fones |
| Lavanda | `#BDA9F2` | tom claro do lilás |
| Névoa e branco | `#F5F1FD` `#FFFFFF` | fundos |

Verde não entra na interface: só aparece na roupa dele.

## Acessibilidade e desempenho

- Voz, música e efeitos vêm ligados. O botão de som no topo desliga cada um ou tudo de uma vez, e a escolha fica guardada. Muitos navegadores seguram o som até o primeiro toque na página: até lá as falas aparecem só em legenda e, no primeiro toque, a música entra e a fala recomeça com voz.
- A música abaixa enquanto o Arthur fala, para com a aba escondida e continua do mesmo ponto ao trocar de página. No iPhone o navegador não deixa o site mudar o volume, então ela não abaixa, mas o arquivo já foi mixado abaixo da voz.
- As falas sempre aparecem em legenda, com a palavra destacada.
- Com "reduzir movimento" ligado no aparelho, saltos, caminhada, partículas e paralaxe param.
- Sem WebGL, o palco vira imagem e o Arthur continua vivo por cima dela.
- Em aparelho lento, a cena 3D baixa a resolução sozinha e, em último caso, congela.
- O Three.js só é baixado depois que a página já está pronta.

## Créditos

- Arthur: 2D Animation Studio Kit.
- O tablet e o lápis em 3D são modelos próprios e genéricos, sem logotipo. Não são réplicas do Galaxy Tab S10 Lite nem da S Pen.
- O site não usa foto do Galaxy Tab S10 Lite: não foi encontrada uma com licença livre. Você pode pôr uma foto sua em `meta.foto`.
- Preço de referência: anúncio do Mercado Livre, pesquisado em 24/12/2026. Confira no anúncio antes de divulgar.
- Three.js (MIT), Parkinsans, Figtree e Poppins (OFL). Licenças ao lado dos arquivos.
