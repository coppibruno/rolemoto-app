# SPEC 071 — Rolê ao vivo (status automático e central do rolê)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-02
> **Origem:** o app não sabe que um rolê está acontecendo. Falta um estado "ao vivo" para o comboio, a localização compartilhada (072) e o SOS (073) terem onde morar
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — `rolesRouter`, `lembretes` (Cloud Tasks), `config/roleAoVivo`
> **Coleções:** `roles` (campos novos), `usersnotificacao` (tipo novo)
> **Depende de:** SPEC 004 / 005 (rolê e participação), SPEC 013 / 042 / 048 (push), SPEC 068 (inbox)
> **QA:** IDs **AV1**–**AV7**, um PR por ID

O status é calculado pelo horário. Ninguém aperta "iniciar". O líder só tem um "Encerrar agora" para quando o rolê acabou cedo.

---

## 1. Objetivo

| ID | Entrega | Camada |
|----|---------|--------|
| **AV1** | Campos `dataHoraFimPrevisto` e `encerradoEm` em `roles`, validação e formulário de criar e editar | Back + Front |
| **AV2** | Lib pura `statusRole(role, agora, config)` → `agendado` \| `ao_vivo` \| `encerrado`, com teste | Back (lib) |
| **AV3** | `status` em `GET /roles`, `GET /roles/:id` e no DTO público | Back |
| **AV4** | `POST /roles/:id/encerrar` (só líder) | Back |
| **AV5** | Push `role_ao_vivo` agendado por Cloud Task, remarcado ao editar e cancelado ao apagar | Back |
| **AV6** | Selo "AO VIVO" nos cards, no convite `/r/:id` e em `meus-roles` | Front |
| **AV7** | Central do rolê `/roles/[id]/ao-vivo` (casca com atalhos; 072 e 073 preenchem) | Front |

---

## 2. Recorte

### 2.1 O que entra

- Status derivado, sem estado gravado além de `encerradoEm`.
- Janela ao vivo: de `dataHoraSaida − 30 min` até `dataHoraFimPrevisto`. Sem fim informado, usa `dataHoraSaida + 12 h`.
- Campo opcional "previsão de término" ao criar e editar o rolê (viagens de vários dias informam o fim).
- "Encerrar agora" do líder, que fecha a janela na hora.
- Push "O rolê começou" para quem está confirmado.
- Central do rolê com atalhos: gravar telemetria, mapa do comboio (072), SOS (073), mapa da viagem e participantes.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Botão "Iniciar rolê" | Decidido: automático |
| Co-líder | Não existe hoje; outra spec |
| Chat de grupo | Não existe; SPEC 061 trata de chat |
| Reabrir rolê encerrado | Edita o horário se preciso |
| Migração de rolês antigos | Sem fim = padrão de 12 h |

### 2.3 Decisões travadas

| Decisão | Escolha |
|---------|---------|
| Config | Documento `config/roleAoVivo`: `antecedenciaMin` (30), `duracaoPadraoHoras` (12), `duracaoMaximaDias` (14) |
| Validação | Fim precisa ser depois da saída e dentro do máximo |
| Quem acessa a central | Criador e participantes com `aceito = true` |
| `encerradoEm` | Se preenchido e menor que o fim calculado, vale como fim |
| Push | Só confirmados no momento do disparo. Quem entra depois não recebe |
| Respeita `notificar` | Sim |
| Cancelar rolê | Apaga a tarefa agendada, como já acontece com os lembretes |

---

## 3. Dados

Em `roles`:

```
dataHoraFimPrevisto: string | null   // ISO
encerradoEm: string | null           // ISO, gravado por POST /encerrar
```

Sem índice novo. O status não é consultável por query, porque é derivado. Telas que listam "ao vivo agora" filtram no código depois de buscar rolês do dia anterior em diante.

---

## 4. Regras

```
inicio  = dataHoraSaida − antecedenciaMin
fimBase = dataHoraFimPrevisto ?? dataHoraSaida + duracaoPadraoHoras
fim     = min(fimBase, encerradoEm ?? ∞)
status  = agora < inicio ? agendado : agora < fim ? ao_vivo : encerrado
```

---

## 5. API

| Rota | Quem | Efeito |
|------|------|--------|
| `POST /roles`, `PUT /roles/:id` | Líder | Aceitam `dataHoraFimPrevisto`. Editar saída ou fim remarca a tarefa do push |
| `GET /roles`, `GET /roles/:id`, público `/r/:id` | Todos | Retornam `status` |
| `POST /roles/:id/encerrar` | Líder | 409 se não está `ao_vivo`. Grava `encerradoEm = agora` |
| `POST /interno/roles/:id/ao-vivo` | Cloud Tasks | Envia `role_ao_vivo` aos confirmados. Reavalia o status antes de enviar, para ignorar tarefa velha |

---

## 6. Push e inbox

Tipo novo `role_ao_vivo`: "O rolê {titulo} começou". `url`: `/roles/{id}/ao-vivo`. Entra na inbox (068). Tarefa agendada no mesmo padrão de `functions/src/lib/lembretes.ts`.

---

## 7. Front

- `status` aparece no card como selo "AO VIVO" (pulsa leve). Rolê encerrado ganha tom neutro.
- Convite `/r/:id` mostra "Rolê acontecendo agora".
- `/roles/[id]/ao-vivo`: cabeçalho com título e relógio, lista de atalhos. Itens de 072 e 073 só aparecem com a flag ligada. Líder vê "Encerrar agora" com confirmação.
- Formulário de rolê: campo "Previsão de término" opcional, com dica do padrão.

---

## 8. Critérios de aceite

| ID | Critério |
|----|----------|
| **AV1** | Fim antes da saída dá 400. Rolê sem fim continua válido |
| **AV2** | Teste cobre antes da janela, dentro, depois, `encerradoEm` e padrão de 12 h |
| **AV3** | Listagem e detalhe trazem o mesmo status para o mesmo instante |
| **AV4** | Só o líder encerra. Fora do ao vivo dá 409 |
| **AV5** | Editar a saída move o push. Apagar o rolê cancela. Tarefa velha não envia |
| **AV6** | Selo some após o fim |
| **AV7** | Não participante recebe 403 na central |

---

## 9. Ordem e arquivos previstos

Ordem: AV2 → AV1 → AV3 → AV4 → AV5 → AV6 → AV7.

- Back: `functions/src/lib/status-role.ts`, `routes/roles.ts`, `lib/lembretes.ts` (ou irmão `lib/role-ao-vivo.ts`), `lib/notificacoes.ts`, `lib/notificacao-inbox.ts`.
- Front: `src/app/(app)/criar-role`, `src/app/(app)/roles/[id]/ao-vivo`, `src/app/(publico)/r/[id]`, cards de rolê, `src/types/role.ts`.

---

## 10. Pontos a confirmar na implementação

- Como `lembretes.ts` já remarca e cancela tarefas, para reaproveitar sem duplicar a lógica.
- Se o fuso do rolê é sempre o do Brasil (hoje `dataHoraSaida` é ISO).
