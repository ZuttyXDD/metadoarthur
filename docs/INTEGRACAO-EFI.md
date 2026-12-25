# Pix com o Efí Bank

Este guia explica como o site recebe apoios por Pix. O servidor e a ponte ficam fora deste repositório.

## Desenho

```
navegador  ──►  Cloudflare Worker  ──►  ponte (Vercel)  ──►  API Pix do Efí
   ▲                  │
   └── lê a meta ── banco (D1)
```

O navegador só conversa com o Worker. Quem tem credencial, certificado e palavra final sobre o valor pago é o servidor.

## O que já está pronto no site

A tela do Pix está pronta: QR Code, copia e cola, espera, confirmação, vencimento e a barra subindo. Os arquivos são `assets/js/servicos.js` (fala com o servidor), `interface/apoio.js` (escolha do valor) e `interface/pix.js` (a tela).

O site tem três modos:

| Modo | Como liga | O que acontece |
|---|---|---|
| fechado | `apoio.aberto: false` em `data/meta.js` | Mostra só a prévia. O total e o mural continuam vindo do servidor |
| teste | abrir o site com `?pix=teste` no fim do endereço | Só tem efeito com o servidor em Homologação, com aviso de teste na tela |
| aberto | `apoio.aberto: true` | Pix de verdade. Só funciona com o servidor em Produção |

O servidor informa em que ambiente está. Se ele não combinar com o modo, o site se fecha sozinho: com `aberto: true` e o servidor em Homologação, nenhum código aparece e o total de teste não entra na barra.

O endereço do servidor fica em `apoio.servidor`, em `data/meta.js`. Ele é público e não é senha.

## Contrato que o site espera do Worker

| Pedido | Resposta |
|---|---|
| `GET /meta` | `{ "arrecadado": 85000, "arrecadadoDemonstracao": false }` (centavos) |
| `GET /apoiadores` | `[{ "nome": "...", "ano": 2027 }]`: todo mundo do mural |
| `POST /apoios/:id/mural` com `{ "nome": "..." }` ou `{ "anonimo": true }` | `{ "mural": { "nome": "...", "aparece": "nome" } }`; o impróprio volta com `"nome": "Anônimo"` |
| `POST /apoios` com `{ "valor": 5000 }` | `{ "situacao": "aguardando", "id": "...", "valor": 5000, "copiaECola": "...", "expira": "...", "ambiente": "homologacao" }` |
| `GET /apoios/:id` | `{ "situacao": "aguardando", "valor": 5000, "copiaECola": "...", "expira": "..." }`; depois, `"pago"` ou `"expirado"` |

O total da barra é `arrecadado` de `data/meta.js` (o que foi juntado fora do Pix) mais o `arrecadado` do servidor. Os nomes do mural são os de quem apoiou e quis aparecer, mais os escritos em `data/meta.js`, sempre com autorização.

Em Produção, o Worker libera CORS só para o domínio do site.

## Regras do servidor

- **Certificado:** a API Pix do Efí exige OAuth2 e certificado mTLS. O Cloudflare Workers não apresenta certificado a sites que também usam o Cloudflare, e o Efí usa. Por isso existe uma ponte pequena na Vercel, que guarda o certificado e as credenciais e só atende pedidos assinados pelo Worker. Nada disso vai para o repositório.
- **Valor:** valide de novo no servidor (mínimo, máximo, número inteiro de centavos). O que chega do navegador não é confiável.
- **Confirmação:** sem webhook. O Worker consulta a cobrança na API, quando a pessoa está na página e numa rotina a cada 5 minutos. Só a resposta do Efí marca um apoio como pago.
- **Repetição:** o mesmo aviso pode chegar mais de uma vez. Use o `txid` e o `endToEndId` como chaves únicas.
- **Guarda:** cobrança vencida sem pagamento é apagada depois de 30 dias. Nome e CPF de quem paga não chegam ao banco de dados. O nome do mural é outro: a própria pessoa escreve, e ele só aparece depois do Pix pago e da verificação automática.
- **Total:** calcule `arrecadado` somando os pagamentos confirmados no banco. Nunca some no navegador.
- **Abuso:** limite de pedidos por IP em `POST /apoios` e, se precisar, Turnstile.

## Pix Automático

Serve para apoio recorrente. Confirme com o Efí se a conta é elegível antes de planejar a tela. O contrato acima não muda: seria um tipo novo de apoio.

## Abrir e fechar

O site só abre quando as duas coisas são verdade: `apoio.aberto: true` em `data/meta.js` e o servidor em Produção. Quem passa o servidor para Produção é o programa `instalar.bat`, com o certificado e as senhas de Produção do Efí.

- **Fechar rápido:** mude `apoio.aberto` para `false` e publique.
- **Depois de abrir:** faça um Pix real de R$ 5 e confira no extrato do Efí e na barra.
- **Devolver um Pix:** pelo aplicativo do Efí. O servidor percebe a devolução em até um dia e tira o valor da barra.
- **Responsável:** a conta que recebe é de um adulto, que precisa conhecer as regras do Efí, as tarifas e a página de privacidade.

Documentação: <https://dev.efipay.com.br/en/docs/api-pix/webhooks/> e <https://developers.cloudflare.com/workers/runtime-apis/mtls/>
