# SPEC 075 — Serviços (oficinas, peças, pneus e afins)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-02
> **Origem:** além de pontos de parada, o piloto precisa achar serviços para a moto. Donos de estabelecimento querem ofertas exclusivas no app, como já existe em Locais
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — `locaisRouter` (reuso), rota nova `servicosRouter`
> **Coleções:** `locais` (campo novo `tipo`), `ofertaslocal`, `usersofertacupom`, `userslocalfeedback`, `sugestoes-locais` (reuso)
> **Depende de:** SPEC 023 / 024 / 031 (locais), SPEC 019 (botão de mapas), SPEC 044 (check-in), SPEC 051 (mapas Google), SPEC 059 (parceria e dono)
> **QA:** IDs **SV1**–**SV9**, um PR por ID

Serviços ganham menu e telas próprias, separados de Locais. Por baixo, usam a mesma estrutura de dono, ofertas, avaliações e mapas. O admin cadastra no menu administrativo e vincula o dono.

---

## 1. Objetivo

| ID | Entrega | Camada |
|----|---------|--------|
| **SV1** | Campo `tipo` (`local` \| `servico`), categorias de serviço e script de migração (`oficina` → serviço) | Back |
| **SV2** | Listagens separadas: `GET /locais` só `local`, `GET /servicos` só `servico`; guardas por tipo no detalhe | Back |
| **SV3** | Cadastro pelo admin: `POST /servicos`, edição e vínculo do dono (reusa `PUT /locais/:id/dono`) | Back |
| **SV4** | Sugestão de serviço por usuário (reusa `sugestoes-locais` com `tipo`) | Back |
| **SV5** | Tela `/servicos`: lista, filtro por categoria, busca e "perto de mim" | Front |
| **SV6** | Visão de mapa em `/servicos` | Front |
| **SV7** | Detalhe `/servicos/[id]`, avaliar e botão de mapas | Front |
| **SV8** | Ofertas, cupom, selo "Parceiro" e balcão do dono, reaproveitados | Front |
| **SV9** | Entrada no menu, tela admin `/criar-servico` e redirecionamentos de links antigos | Front |

---

## 2. Recorte

### 2.1 O que entra

- Menu e tela próprios de Serviços.
- Categorias: `oficina_mecanica`, `loja_pecas`, `pneus`, `lava_rapido`, `guincho_socorro`, `vestuario_capacete`, `eletrica_injecao`.
- Cadastro, edição e exclusão **só pelo admin**, no menu administrativo.
- Vínculo de dono pelo admin, igual a Locais. Dono ganha ofertas, cupom e balcão.
- Avaliação, botão de abrir no Maps, selo "Parceiro" e check-in, como em Locais.
- Sugestão de serviço por usuários, que o admin aprova.
- Migração das oficinas já cadastradas em Locais.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Dono pedir ou reivindicar o cadastro | Decidido: só o admin cadastra |
| Serviços no mapa de Locais | Decidido: mapa próprio |
| Agendamento, orçamento ou pagamento | Fora do escopo |
| Cobrança de donos | Fora do escopo |
| Categoria definida pelo dono | Só o admin altera |

### 2.3 Decisões travadas

| Decisão | Escolha |
|---------|---------|
| Armazenamento | Mesma coleção `locais`, campo `tipo`. Ofertas, avaliações, cupons e check-ins continuam por `localId` e funcionam sem código novo |
| Conta antiga | `tipo` ausente é lido como `local` no código, até o backfill terminar |
| Migração | Script idempotente: `categoria = oficina` vira `tipo = servico` e `categoria = oficina_mecanica`. Os demais ganham `tipo = local` |
| Detalhe de tipo errado | `GET /locais/:id` de um serviço retorna 404. `/servicos/:id` de um local, idem |
| Link público `/l/[id]` | Se o doc é serviço, redireciona para `/servicos/[id]` |
| Selos de locais visitados | Check-in em serviço **não** conta para `locaisVisitadosUnicos`, para não inflar o selo de paradas |
| Exclusão de conta do dono | Mesmo fluxo de hoje (`soltarDono`, ofertas pausadas) |

---

## 3. Dados

Em `locais`:

```
tipo: 'local' | 'servico'    // default 'local'
categoria: CategoriaLocal | CategoriaServico
```

`CategoriaLocal` perde `oficina`. `CategoriaServico` é a lista de §2.1. Sem coleção nova. Índice composto novo: `tipo + categoria`, e o já usado de proximidade ganha `tipo`.

---

## 4. Regras

- `POST /servicos` exige `exigirAdmin`. Cria `locais` com `tipo = servico`.
- Todos os endpoints de ofertas (`/locais/:id/ofertas`, cupom, balcão) aceitam serviço, já que a regra é por `localId`.
- Listagem de Locais e `/locais/proximo` filtram `tipo = local`. Se o backfill ainda não rodou, o filtro inclui documentos sem o campo.
- Sugestão de serviço grava em `sugestoes-locais` com `tipo = servico` e a fila do admin separa pelos dois tipos.

---

## 5. API

| Rota | Quem | Efeito |
|------|------|--------|
| `GET /servicos?categoria=&q=&lat=&lng=` | Logado | Lista serviços, com `ofertaVigente` e distância |
| `GET /servicos/:id` | Logado | Detalhe. 404 se for `local` |
| `POST /servicos` | Admin | Cadastra |
| `PUT /servicos/:id`, `DELETE /servicos/:id` | Admin | Edita e apaga |
| `PUT /locais/:id/dono` | Admin | Vínculo do dono (já existe, aceita serviço) |
| `POST /servicos/sugestoes` | Logado | Sugere cadastro |

---

## 6. Push

Nenhum tipo novo. Reaproveita o que existe.

---

## 7. Front

- **Menu:** entrada "Serviços" na navegação. Posição e ícone a definir com o design, já que o dock tem pouco espaço.
- **`/servicos`:** alternância lista e mapa. Filtros por categoria, busca por nome e ordenação por distância.
- **`/servicos/[id]`:** reaproveita os componentes do detalhe de local (galeria, horários, `BotaoAbrirMaps`, `FaixaOferta`, `SeloParceiro`, avaliação) com os textos de serviço.
- **`/criar-servico`:** formulário admin copiado de `/criar-local` com as categorias de serviço, no mesmo menu administrativo de onde saem `/afiliados` e `/criar-local`.
- **Dono:** o atalho "Balcão" do perfil passa a listar também os serviços dele.

---

## 8. Critérios de aceite

| ID | Critério |
|----|----------|
| **SV1** | Rodar o script duas vezes dá o mesmo resultado. Nenhuma oficina fica em Locais |
| **SV2** | `GET /locais` não traz serviço e `GET /servicos` não traz local. Detalhe de tipo errado dá 404 |
| **SV3** | Só admin cadastra. Dono vinculado enxerga o balcão do serviço |
| **SV4** | Sugestão chega à fila do admin com o tipo certo |
| **SV5** | Filtro por categoria e busca funcionam. Sem permissão de localização, ordena por nome |
| **SV6** | Mapa mostra só serviços. Pino abre o detalhe |
| **SV7** | Avaliar cria e atualiza a nota média do serviço. Botão abre o Maps |
| **SV8** | Oferta ativa mostra o selo. Cupom abre com nome, moto e código. Balcão conta os cupons |
| **SV9** | Link antigo `/l/{id}` de oficina leva ao serviço. Tela admin só abre para admin |

---

## 9. Ordem e arquivos previstos

Ordem: SV1 → SV2 → SV3 → SV9 (menu e admin) → SV5 → SV7 → SV8 → SV6 → SV4.

- Back: `functions/src/routes/{locais,servicos,oferta-local}.ts`, `lib/dono-local.ts`, `types/local.ts`, script em `functions/scripts/migrar-servicos.ts`.
- Front: `src/app/(app)/servicos/`, `src/app/(app)/criar-servico`, `src/app/(publico)/l/[id]`, `src/components/oferta-local`, `src/components/maps`, `src/types/local.ts`, menu de navegação.
- Rules e índices: `firestore.indexes.json`.

---

## 10. Pontos a confirmar na implementação

- Onde fica exatamente o menu administrativo hoje, e se `/afiliados` e `/criar-local` já estão agrupados num só lugar.
- Quantos locais existem com `categoria = oficina` e se algum tem oferta ou cupom aberto que a migração precisa preservar.
- Se `locaisVisitadosUnicos` e os selos (SPEC 044) tratam `categoria` em alguma regra e precisam do filtro de tipo.
- Posição do item "Serviços" no menu, com o design.
