# SPEC 070 — Mochilinha (conta sem moto e vínculo com o piloto)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-02
> **Origem:** mulheres querem entrar no app sem ter moto, como garupa de um piloto. O perfil precisa mostrar quem é o piloto e quem é a mochilinha, com o tipo de relação, para evitar ciúme e paquera com pessoa comprometida
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — `perfilRouter`, `usuariosRouter`, rota nova `mochilinhaRouter`
> **Coleções:** `users` (campo novo `tipoConta`), `vinculosmochilinha` (**nova**), `usersnotificacao` (tipo novo)
> **Depende de:** SPEC 053 (busca de piloto), SPEC 068 (inbox), SPEC 069 (bloqueio), SPEC 006 / 039 (apagar conta), `docs/specs/primeiro-acesso.md`
> **QA:** IDs **MO1**–**MO9**, um PR por ID

A mochilinha cria conta sem moto, aponta o piloto e diz qual é a relação (esposa, namorada, amiga...). O vínculo só existe depois que o piloto aceita. Confirmado, o selo aparece nos dois perfis, para todo mundo logado.

---

## 1. Objetivo

| ID | Entrega | Camada |
|----|---------|--------|
| **MO1** | `tipoConta` em `users` (`piloto` \| `mochilinha`), moto obrigatória só para piloto, normalização de contas antigas | Back |
| **MO2** | Lib pura: máquina de estados do vínculo, validação de relação, limites | Back (lib) |
| **MO3** | Coleção `vinculosmochilinha` + repositório | Back |
| **MO4** | Rotas: pedir, aceitar, recusar, desvincular, propor mudança de relação | Back |
| **MO5** | Push e inbox `vinculo_mochilinha` | Back |
| **MO6** | Perfil público expõe `tipoConta` e vínculo ativo; limpeza ao apagar conta | Back |
| **MO7** | Primeiro acesso com escolha "Tenho moto" / "Sou mochilinha" | Front |
| **MO8** | Selo no perfil (`CartaoPiloto`), tela `/perfil/mochilinha` (pedidos, vínculo, desvincular), troca de tipo de conta | Front |
| **MO9** | Selo na lista do líder (`gerenciar` e `aprovacoes`) | Front |

---

## 2. Recorte

### 2.1 O que entra

- Tipo de conta `piloto | mochilinha`. Não se coleta gênero.
- Mochilinha sem moto: o campo moto some do cadastro e do perfil dela.
- Pedido de vínculo feito pela mochilinha, com relação obrigatória.
- Aceite ou recusa pelo piloto. Sem aceite, o vínculo fica `pendente` e **não aparece** para ninguém além dos dois.
- Selo público (usuário logado) nos dois perfis: "Esposa de @fulano · mochilinha" e "Piloto de @fulana".
- Desvínculo livre por qualquer lado, com push para a outra parte.
- Mudança de relação: quem propõe mantém o texto antigo visível até a outra parte aceitar.
- Mochilinha continua participante própria nos rolês (vaga, push, SOS).

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Piloto convidar a mochilinha | Só ela pede nesta leva. Convite do piloto é outra spec |
| Migrar `garupaFrequente` para vínculo | O booleano não guarda quem é a garupa; não há de onde migrar |
| Campo de gênero ou filtro por gênero | Decidido: tipo de conta, não gênero |
| Verificação de estado civil | O app não confere; a relação é declaração dos dois |
| Mais de um piloto ativo por mochilinha | Regra travada abaixo |
| Mochilinha como dona de local ou serviço | Papéis independentes; sem regra nova |

### 2.3 Decisões travadas

| Decisão | Escolha |
|---------|---------|
| Cardinalidade | Mochilinha: 1 vínculo `ativo` ou `pendente`. Piloto: vários `ativo` |
| Relações | `esposa_companheira`, `namorada`, `amiga`, `familiar`, `outra`. `outra` mostra só "mochilinha" |
| Quem pede | Sempre a mochilinha. A relação vai no pedido e o piloto só aceita ou recusa |
| Mudança de relação | Qualquer lado propõe, o outro aceita. `relacaoPendente` guarda a proposta |
| Visibilidade | Vínculo `ativo`: público para todo usuário logado. `pendente`, `recusado`, `encerrado`: só os dois |
| Desvínculo | Livre, imediato, notifica a outra parte. Vira `encerrado` (histórico interno, não público) |
| Troca de tipo de conta | Mochilinha → piloto exige moto e encerra o vínculo. Piloto → mochilinha encerra todos os vínculos como piloto. Notifica as partes |
| Pedido repetido | Recusado: mesma dupla só pede de novo depois de 7 dias |
| Teto de pedidos | 3 pendentes por mochilinha |
| Bloqueio (069) | Bloqueado não encontra nem pede ao bloqueador |
| `garupaFrequente` | Fica como está. Com ao menos um vínculo ativo, o `CartaoPiloto` mostra o vínculo no lugar de "Costuma levar" |
| Contas existentes | `tipoConta` ausente é lido como `piloto` |

---

## 3. Dados

### 3.1 `users`

- `tipoConta: 'piloto' | 'mochilinha'` (default `piloto`).
- `moto` e `tipoMoto`: obrigatórios só quando `tipoConta = piloto`.

### 3.2 `vinculosmochilinha`

Id auto. Índices: `mochilinhaId + status`, `pilotoId + status`.

```
{
  id: string,
  mochilinhaId: string,
  pilotoId: string,
  relacao: 'esposa_companheira' | 'namorada' | 'amiga' | 'familiar' | 'outra',
  relacaoPendente: { relacao, propostaPor } | null,
  status: 'pendente' | 'ativo' | 'recusado' | 'encerrado',
  encerradoPor: string | null,
  recusadoEm / aceitoEm / encerradoEm: timestamp | null,
  createdAt, updatedAt: timestamp
}
```

---

## 4. Regras

- Só `tipoConta = mochilinha` cria pedido. O alvo precisa ser `piloto`.
- Não existe vínculo consigo mesmo. Respeita bloqueio da SPEC 069.
- Aceite cria `status = ativo`. Se a mochilinha já tem outro ativo, o aceite falha com 409.
- Quem recebe a proposta de relação é a parte oposta à `propostaPor`.
- Apagar conta (006 / 039): encerra os vínculos do uid e notifica a outra parte.

---

## 5. API

Todas com `autenticar`. Uid só do token.

| Rota | Quem | Efeito |
|------|------|--------|
| `POST /mochilinha/vinculos` `{ pilotoId, relacao }` | Mochilinha | Cria `pendente`. 409 se já tem pendente/ativo ou estourou o teto |
| `GET /mochilinha/vinculos` | Qualquer | Lista os meus (pendentes, ativos) com o outro lado hidratado |
| `PATCH /mochilinha/vinculos/:id` `{ acao: 'aceitar' \| 'recusar' }` | Piloto | Decide o pedido |
| `POST /mochilinha/vinculos/:id/relacao` `{ relacao }` | Qualquer lado | Registra `relacaoPendente` |
| `PATCH /mochilinha/vinculos/:id/relacao` `{ acao }` | Parte oposta | Aceita ou recusa a mudança |
| `DELETE /mochilinha/vinculos/:id` | Qualquer lado | Encerra |
| `PUT /perfil` `{ tipoConta }` | Dono | Troca de tipo, com as regras de §2.3 |

`GET /usuarios/:uid` ganha `tipoConta` e `vinculos: [{ relacao, parceiro: { uid, nome, apelido, fotoUrl } }]` (só `ativo`).

---

## 6. Push e inbox

Tipo novo `vinculo_mochilinha`, com subtipo no `body` (pedido, aceito, recusado, encerrado, relação proposta). Entra na allowlist da inbox (068). `url`: `/perfil/mochilinha`.

---

## 7. Front

- **Primeiro acesso:** passo inicial com dois cartões. "Mochilinha" esconde moto e pilotagem e oferece "Escolher piloto agora" (busca da 053) ou "Depois".
- **`/perfil`:** `SecaoGaragem` oculta moto e garupa para mochilinha. Ação "Virar piloto" pede moto.
- **`CartaoPiloto`:** selo do vínculo. Sem vínculo, nada muda.
- **`/perfil/mochilinha`:** pedidos recebidos (aceitar, recusar), meu vínculo, mudar relação, desvincular.
- **Lista do líder:** selo curto ao lado do nome do participante.

---

## 8. Critérios de aceite

| ID | Critério |
|----|----------|
| **MO1** | Conta antiga lê como piloto. `POST /perfil` de mochilinha passa sem moto. Piloto sem moto continua dando 400 |
| **MO2** | Teste sem rede cobre todas as transições e os limites |
| **MO3** | Repositório cria, lista por lado e atualiza status |
| **MO4** | Mochilinha com vínculo ativo não pede outro. Piloto aceita vários. Terceiro uid recebe 404 |
| **MO5** | Cada transição gera push e linha na inbox, mesmo sem token |
| **MO6** | Perfil público só traz vínculo `ativo`. Apagar conta encerra e notifica |
| **MO7** | Fluxo "mochilinha" conclui o primeiro acesso sem moto |
| **MO8** | Selo aparece nos dois perfis só após o aceite. Mudança de relação mantém o texto antigo até o aceite |
| **MO9** | Selo aparece na lista do líder |

---

## 9. Ordem e arquivos previstos

Ordem: MO1 → MO2 → MO3 → MO4 → MO5 → MO6 → MO7 → MO8 → MO9.

- Back: `functions/src/routes/{perfil,usuarios,mochilinha}.ts`, `lib/vinculo-mochilinha.ts`, `repositories/firestore/firestore-vinculo-mochilinha.repository.ts`, `lib/notificacoes.ts`, `lib/notificacao-inbox.ts`.
- Front: `src/app/(auth)/primeiro-acesso`, `src/app/(app)/perfil/{components/SecaoGaragem.tsx,mochilinha/}`, `CartaoPiloto.tsx`, `src/types/{user,perfil-publico}.ts`.

---

## 10. Pontos a confirmar na implementação

- Se a política de privacidade (`/privacidade`) precisa citar o vínculo e a relação como dado público.
- Se a busca de pilotos (053) deve esconder pilotos que não aceitam pedidos. Não entra agora.
