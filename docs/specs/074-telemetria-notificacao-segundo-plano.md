# SPEC 074 — Telemetria em segundo plano com notificação e botão Parar

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-02
> **Origem:** a telemetria grava com a tela bloqueada, mas o piloto não tem um jeito rápido de ver que está gravando nem de parar sem abrir o app
> **Padrões:** Capacitor 8 (Android) — plugins Java próprios em `android/app/src/main/java/br/com/rolemoto/app/telemetria`; Next.js 15 para a tela de retomada
> **Backend:** nenhum. Usa `POST /telemetria` e `POST /telemetria/sessao` como hoje
> **Coleções:** nenhuma nova
> **Depende de:** SPEC 029 / 030 (gravação), SPEC 043 (buffer nativo offline)
> **QA:** IDs **NT1**–**NT6**, um PR por ID

Android ganha uma notificação fixa durante a gravação, com "Abrir" e "Parar". iOS fica com o indicador do sistema.

---

## 1. Objetivo

| ID | Entrega | Camada |
|----|---------|--------|
| **NT1** | Auditoria: o que o plugin `@capgo/background-geolocation` já mostra e o que dá para customizar | Nativo (pesquisa) |
| **NT2** | Serviço em primeiro plano próprio (ou configuração do plugin) com notificação persistente e canal dedicado | Nativo (Android) |
| **NT3** | Texto vivo: "Gravando rolê · 12,4 km · 00:34", atualizado a cada ~30 s | Nativo (Android) |
| **NT4** | Ações "Abrir" e "Parar", com confirmação em dois passos | Nativo (Android) |
| **NT5** | Parar sem WebView: finaliza a gravação no buffer e deixa o resumo pendente para sincronizar na próxima abertura | Nativo + Front |
| **NT6** | Permissão `POST_NOTIFICATIONS` (Android 13+), orientação de bateria e verificação do tipo de serviço de localização (Android 14+) | Nativo + Front |

---

## 2. Recorte

### 2.1 O que entra

- Android: notificação persistente enquanto a gravação está ativa, em canal próprio "Gravação de rolê".
- Conteúdo: título "Gravando rolê", distância e tempo decorrido.
- Ação **Abrir**: leva à tela de gravação ativa (`/gravar-role`).
- Ação **Parar**: primeiro toque troca a notificação para "Parar a gravação?" com **Sim, parar** e **Continuar**. Sem resposta em 15 s, volta ao normal.
- Parar funciona mesmo com o WebView encerrado pelo sistema.
- Quando a gravação está vinculada a um rolê (072), o texto indica "Gravando rolê · compartilhando com o comboio". **Parar** encerra os dois.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| iOS: botões na notificação | O iOS não permite botões na notificação de localização |
| iOS: Live Activity | Trabalho maior, fica no backlog |
| Pausar e retomar | Só parar |
| "Parar compartilhamento" separado | Depende da 072 e não cabe com folga em 3 ações |
| PWA | Sem segundo plano confiável, nada a fazer |
| Mudar a precisão ou o intervalo do GPS | Fora do escopo |

### 2.3 Decisões travadas

| Decisão | Escolha |
|---------|---------|
| Confirmação | Dois passos na própria notificação, sem janela de desfazer por timer |
| Texto vivo | Calculado no nativo a partir do buffer (haversine), sem chamar o WebView |
| Frequência da atualização | No máximo uma por 30 s |
| Estado ao parar | O mesmo caminho de "Parar" na tela: gera o resumo e a gravação aparece em `/telemetria` |
| iOS | Mantém o indicador do sistema; sem trabalho nesta spec |

---

## 3. Dados

Sem coleção nova. O buffer nativo (SPEC 043) já guarda os pontos. Entra um marcador `paradoPelaNotificacao: true` no resumo pendente, só para diagnóstico.

---

## 4. Regras

- A notificação existe só enquanto há gravação ativa e termina junto com ela.
- Parar pela notificação nunca descarta pontos já gravados.
- Se o app abrir com resumo pendente (`useSyncResumoPendente`), mostra "Gravação encerrada pela notificação" e segue o fluxo normal de revisão e publicação.

---

## 5. API

Nenhuma rota nova. Eventos entre nativo e web: `telemetriaParada` (com origem `notificacao`) para a tela refletir o estado se estiver aberta.

---

## 6. Front

- Tela `/gravar-role` escuta `telemetriaParada` e sai do modo gravando.
- Na primeira gravação, orienta a permitir notificações e explica que a notificação é como se para pela barra.
- `ModalEconomiaBateria` ganha uma linha sobre manter a notificação ativa.

---

## 7. Critérios de aceite

| ID | Critério |
|----|----------|
| **NT1** | Documento curto no PR dizendo o que o plugin expõe e a decisão: configurar o plugin ou serviço próprio |
| **NT2** | Notificação aparece ao iniciar e some ao parar, no canal certo |
| **NT3** | Texto muda com a distância e o tempo, sem passar de uma atualização por 30 s |
| **NT4** | "Abrir" abre a gravação. "Parar" exige confirmação e volta ao normal após 15 s sem resposta |
| **NT5** | Com o app removido da memória, "Sim, parar" encerra e o resumo sincroniza na próxima abertura |
| **NT6** | Android 13+ pede permissão. Android 14+ não derruba o serviço por falta de tipo |

---

## 8. Ordem e arquivos previstos

Ordem: NT1 → NT6 → NT2 → NT3 → NT4 → NT5.

- Nativo: `android/app/src/main/java/br/com/rolemoto/app/telemetria/`, `AndroidManifest.xml`, recursos de ícone.
- Front: `src/lib/telemetria/telemetria-gps.native.ts`, `src/app/(app)/gravar-role/hooks/{useGravarRole,useSyncResumoPendente}.ts`, `ModalEconomiaBateria.tsx`.

---

## 9. Pontos a confirmar na implementação

- Se o plugin `@capgo/background-geolocation` deixa trocar a notificação e adicionar ações. Se não deixar, NT2 vira um serviço próprio e o plugin passa a só fornecer a localização.
- Fabricantes que matam serviços agressivamente (Xiaomi, Samsung). Documentar o ajuste de bateria que já existe no modal.
- Teste em aparelho real: não há como validar notificação e serviço só por teste automatizado.
