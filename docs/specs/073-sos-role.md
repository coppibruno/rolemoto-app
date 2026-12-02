# SPEC 073 — SOS no rolê

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-02
> **Origem:** durante o rolê pode acontecer pane, queda, mal-estar ou alguém se perder. Hoje não há como avisar todo o grupo de uma vez
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — rota nova `sosRouter`, `config/sos`
> **Coleções:** `rolessos` (**nova**), `rolessosresposta` (**nova**)
> **Depende de:** SPEC 013 / 042 / 048 (push), SPEC 068 (inbox), SPEC 069 (bloqueio), **SPEC 071** (rolê ao vivo). Usa a última posição da **SPEC 072** quando disponível
> **QA:** IDs **SOS1**–**SOS8**, um PR por ID
> **Flag:** `config/sos.ativo` — só liga depois do teste com um comboio real

O participante aperta o botão, escolhe o tipo, escreve se quiser e envia. Todos do rolê recebem o alerta com a posição.

---

## 1. Objetivo

| ID | Entrega | Camada |
|----|---------|--------|
| **SOS1** | Lib pura: tipos, limites de texto, intervalo entre disparos, quem recebe | Back (lib) |
| **SOS2** | Coleções `rolessos` e `rolessosresposta` + repositórios | Back |
| **SOS3** | `POST /roles/:id/sos`, `GET /roles/:id/sos` | Back |
| **SOS4** | `POST /sos/:id/indo`, `POST /sos/:id/resolver` | Back |
| **SOS5** | Push `sos` (prioridade alta, fura o silenciamento) e `sos_resposta` | Back |
| **SOS6** | Botão SOS e folha de envio com aviso de localização | Front |
| **SOS7** | Tela do alerta recebido: mapa, botões "Estou indo", "Abrir no Maps", "192", "190" | Front |
| **SOS8** | Faixa de SOS aberto na central do rolê e no painel de gravação | Front |

---

## 2. Recorte

### 2.1 O que entra

- Botão visível só com rolê `ao_vivo` em que o usuário é participante aceito ou criador.
- Tipos: `pane_moto`, `acidente`, `mal_estar`, `perdido`, `outro`. Mensagem opcional, até 280 caracteres.
- Localização sempre junto, mesmo sem compartilhar com o comboio, porque é emergência. Aviso antes de enviar.
- Destinatários: todos os participantes aceitos e o criador, menos o autor.
- Quem recebe responde "Estou indo". O autor recebe push.
- Autor ou líder marca como resolvido.
- Atalhos para ligar 192 (SAMU) e 190 na tela do alerta.
- Intervalo de 2 min entre disparos do mesmo usuário no mesmo rolê.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Botão "Ligar para o autor" | O perfil não tem telefone. Fica para quando existir |
| Acionar serviço de emergência automaticamente | O app só orienta e abre a discagem |
| Avisar o piloto vinculado que não está no rolê | Não decidido; outra spec |
| Chat do SOS | Não existe chat de rolê |
| Detecção automática de queda | Outra spec |
| Alertar quem não é do rolê | Fora do escopo |

### 2.3 Decisões travadas

| Decisão | Escolha |
|---------|---------|
| Config | `config/sos`: `ativo`, `intervaloMinSeg` (120), `maxPorRoleUsuario` (5), `mensagemMax` (280) |
| SOS aberto | Um aberto por usuário por rolê. Novo disparo com um aberto reenvia o alerta, respeitando o intervalo |
| Silenciamento | `sos` ignora `notificar = false`. `sos_resposta` respeita |
| Localização | `getCurrentPosition` no envio. Se falhar, usa a última presença da 072. Sem nenhuma, envia sem posição e o alerta diz "localização indisponível" |
| Posição guardada | Coordenadas apagadas quando o rolê termina. O registro (tipo, mensagem, status) permanece |
| Bloqueio (069) | Bloqueados não recebem o alerta um do outro |
| Quem resolve | Autor ou criador do rolê |

---

## 3. Dados

### 3.1 `rolessos`

Id auto. Índices: `roleId + status + createdAt desc`, `roleId + usuarioId`.

```
{
  id, roleId, usuarioId: string,
  tipo: 'pane_moto' | 'acidente' | 'mal_estar' | 'perdido' | 'outro',
  mensagem: string,
  lat, lng: number | null,
  precisaoM: number | null,
  localizacaoEm: timestamp | null,
  status: 'aberto' | 'resolvido',
  resolvidoPor: string | null,
  resolvidoEm: timestamp | null,
  ultimoEnvioEm: timestamp,
  createdAt: timestamp
}
```

### 3.2 `rolessosresposta`

Id `{sosId}_{uid}`: `sosId`, `roleId`, `usuarioId`, `tipo: 'indo'`, `createdAt`.

---

## 4. Regras

- Autor precisa estar aceito no rolê ou ser o criador, e o rolê estar `ao_vivo`. Fora disso, 409.
- Texto é aparado e limitado. Tipo inválido dá 400.
- Menos de `intervaloMinSeg` desde o último envio: 429 com `retryEmSeg`.
- "Estou indo" é idempotente por usuário.
- Resolver depois de resolvido é idempotente.
- Rolê `encerrado`: SOS abertos viram `resolvido` ao encerrar, para não ficar alerta pendurado.

---

## 5. API

Todas com `autenticar`.

| Rota | Efeito |
|------|--------|
| `POST /roles/:id/sos` `{ tipo, mensagem?, lat?, lng?, precisaoM? }` | Cria ou reenvia. Dispara o push |
| `GET /roles/:id/sos` | SOS abertos e os últimos resolvidos do rolê, com quem respondeu "indo" |
| `POST /sos/:id/indo` | Registra resposta e avisa o autor |
| `POST /sos/:id/resolver` | Marca resolvido |

---

## 6. Push e inbox

| Tipo | Destino | Texto | `url` |
|------|---------|-------|-------|
| `sos` | Participantes e criador | "SOS de {nome}: {tipo}" + trecho da mensagem | `/roles/{id}/ao-vivo/sos/{sosId}` |
| `sos_resposta` | Autor | "{nome} está indo até você" | igual |

- Android: canal `sos` de importância alta, com som. iOS: nível de interrupção sensível ao tempo. Alerta crítico do iOS exige autorização da Apple e não entra.
- Ambos entram na inbox (068).

---

## 7. Front

- **Botão:** na central do rolê, com destaque vermelho, e como atalho no `PainelGravacaoAtiva` quando a gravação está vinculada a rolê ao vivo.
- **Folha de envio:** seleção do tipo em cartões grandes (uso com luva), campo de mensagem, aviso "Sua localização atual será enviada a todos do rolê", botão "Enviar SOS".
- **Alerta recebido:** mapa com o ponto, tipo e mensagem, tempo desde o envio, "Estou indo", "Abrir no Maps", "Ligar 192", "Ligar 190", e quem já está indo.
- **Faixa:** SOS aberto aparece no topo da central do rolê para todos.

---

## 8. Critérios de aceite

| ID | Critério |
|----|----------|
| **SOS1** | Teste sem rede: tipos, limites, intervalo e lista de destinatários |
| **SOS2** | Repositórios criam, listam por rolê e resolvem |
| **SOS3** | Não participante dá 403. Fora do ao vivo dá 409. Segundo disparo em menos de 2 min dá 429. Flag desligada dá 404 |
| **SOS4** | "Estou indo" duplicado não cria segunda resposta. Só autor ou líder resolve |
| **SOS5** | Participante com `notificar = false` recebe o `sos`. O autor não recebe o próprio alerta |
| **SOS6** | Botão some fora de rolê ao vivo. Aviso de localização aparece antes do envio |
| **SOS7** | Tela abre pelo push e mostra o ponto. Os dois atalhos abrem a discagem |
| **SOS8** | Faixa some quando o SOS é resolvido ou o rolê termina |

---

## 9. Ordem e arquivos previstos

Ordem: SOS1 → SOS2 → SOS3 → SOS4 → SOS5 → SOS6 → SOS7 → SOS8.

- Back: `functions/src/routes/sos.ts`, `lib/sos.ts`, `repositories/firestore/firestore-sos.repository.ts`, `lib/notificacoes.ts`, `lib/notificacao-inbox.ts`.
- Front: `src/app/(app)/roles/[id]/ao-vivo/sos/`, `src/components/sos/`, `src/app/(app)/gravar-role/components/PainelGravacaoAtiva.tsx`.

---

## 10. Pontos a confirmar na implementação

- Canal de notificação Android de prioridade alta em `fcm-nativo.ts` e `IniciarPushNativo.tsx`, e o equivalente no iOS e na web (`sw.ts`).
- Se o app deve pedir permissão de notificação mais cedo para quem entra em rolê, já que o SOS depende dela.
