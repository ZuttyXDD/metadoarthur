# Integração futura com o Efí Bank

Nada disto está implementado. Este guia descreve como ligar o Pix sem refazer o site.

## Desenho

```
navegador  ──►  Cloudflare Worker  ──►  API Pix do Efí
   ▲                  │   ▲                  │
   │                  ▼   └──── webhook ─────┘
   └── lê a meta ── banco (D1)
```

O navegador só conversa com o Worker. Quem tem credencial, certificado e palavra final sobre o valor pago é o servidor.

## O que já está pronto no site

`assets/js/servicos.js` é a única porta para dados. Com `api: null` ele usa `data/meta.js`. Para ligar o servidor:

1. Crie `data/config.js` com o endereço do Worker:
   ```js
   window.MDA_CONFIG = { api: 'https://ENDERECO-DO-SEU-WORKER' };
   ```
2. Carregue esse arquivo antes de `assets/js/servicos.js` nos HTML.
3. Mude `apoio.aberto` para `true` em `data/meta.js`.
4. Em `assets/js/interface/apoio.js`, no ponto marcado `FUTURO`, desenhe a tela do Pix com o QR Code e o "copia e cola".
5. Atualize a página de privacidade **antes** de abrir.

## Contrato que o site espera do Worker

| Pedido | Resposta |
|---|---|
| `GET /meta` | `{ "arrecadado": 85000, "arrecadadoDemonstracao": false }` (centavos) |
| `GET /apoiadores` | `[{ "nome": "...", "ano": 2027 }]`, só quem autorizou |
| `POST /apoios` com `{ "valor": 5000 }` | `{ "situacao": "aguardando", "id": "...", "qrcode": "...", "copiaECola": "...", "expira": "..." }` |
| `GET /apoios/:id` | `{ "situacao": "aguardando" }`, `"pago"` ou `"expirado"` |

O Worker precisa liberar CORS só para o domínio do site.

## Regras do servidor

- **Certificado:** a API Pix do Efí exige OAuth2 e certificado mTLS. No Cloudflare Workers, o certificado entra como *mTLS certificate binding* (`mtls_certificates`), e Client ID e Client Secret como *secrets*. Nunca no repositório.
- **Valor:** valide de novo no servidor (mínimo, máximo, número inteiro de centavos). O que chega do navegador não é confiável.
- **Webhook:** por norma, a comunicação do webhook usa mTLS. A documentação do Efí também descreve a opção *skip-mTLS*; leia as exigências dela antes de escolher.
- **Confirmação:** ao receber o webhook, consulte a cobrança na API antes de marcar como paga.
- **Repetição:** o mesmo aviso pode chegar mais de uma vez. Use o `txid` e o `endToEndId` como chaves únicas.
- **Total:** calcule `arrecadado` somando os pagamentos confirmados no banco. Nunca some no navegador.
- **Abuso:** limite de pedidos por IP em `POST /apoios` e, se precisar, Turnstile.

Tabela mínima no D1: `apoios (id, txid, e2e_id, valor, situacao, nome_publico, autorizou_nome, criado_em, pago_em)`.

## Pix Automático

Serve para apoio recorrente. Confirme com o Efí se a conta é elegível antes de planejar a tela. O contrato acima não muda: seria um tipo novo de apoio.

## Antes de abrir

- [ ] Testes no ambiente de homologação do Efí, incluindo aviso repetido e valor alterado
- [ ] Conta em nome de um adulto responsável, com as regras do Efí e os impostos conferidos
- [ ] `arrecadado` real e aviso de demonstração desligado
- [ ] Página de privacidade e contato atualizados

Documentação: <https://dev.efipay.com.br/en/docs/api-pix/webhooks/> e <https://developers.cloudflare.com/workers/runtime-apis/mtls/>
