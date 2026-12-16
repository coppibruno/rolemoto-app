# SPEC 088 — Pausar e retomar a gravação do rolê

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-15
> **Origem:** em viagem de mais de um dia, ou com parada longa (almoço, abastecer com calma, pernoite), o piloto hoje tem duas opções ruins: deixar gravando (gasta bateria, infla o tempo e a sessão morre em 24h) ou parar e gerar vários rolês picados. Agora a gravação pode ser **pausada e retomada**, e vira um rolê só.
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — `telemetriaRouter` (`POST /telemetria`, sessões nativas), comboio (`registrarPosicao`)
> **Coleções:** `rolestelemetria` (campos novos `tracados`, `tempoPausadoSegundos`, `pausas`), `telemetriasessao` (sem mudança de formato), `rolespresenca` (campo novo `pausadoEm`)
> **Nativo:** `android/app/src/main/java/br/com/rolemoto/app/telemetria/` (`GravacaoNotificacao`, `GravacaoNotificacaoReceiver`, `TelemetriaBufferPlugin`), `@capgo/background-geolocation`
> **Depende de:** SPEC 056 (carimbos), SPEC 072 (comboio e vínculo com o rolê), SPEC 074 (notificação em segundo plano), SPEC 077 (trechos A→B)
> **Altera:** SPEC 074 — notificação ganha estado "pausado" e ações Retomar/Finalizar; SPEC 072 — presença ganha estado "pausado"; validação do `POST /telemetria` (duração máxima 24h → 7 dias)
> **QA:** IDs **PZ1**–**PZ8**, um PR por ID

---

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Pausar desliga o GPS de verdade.** Nenhum ponto é gravado durante a pausa. Economiza bateria (pernoite em hotel) |
| Q2 | **`tempoSegundos` passa a ser só o tempo ativo** (relógio menos as pausas). Campo novo `tempoPausadoSegundos`. `iniciadoEm` e `encerradoEm` seguem com as datas reais |
| Q3 | **O deslocamento entre pausar e retomar não soma distância** e não é desenhado: o traçado vira **segmentos**, um por trecho ativo, sem linha reta ligando um ao outro (balsa, guincho, moto no caminhão) |
| Q4 | **Duração máxima da gravação: 7 dias corridos**, pausas incluídas. Cada retomada abre uma **sessão remota nova**, então o limite de 24h do servidor vale por trecho ativo |
| Q5 | **Pausa esquecida:** depois de **12h pausado**, notificação local "Seu rolê está pausado. Retomar ou finalizar?". Ao chegar nos **7 dias**, a gravação finaliza sozinha e cai no resumo (mesmo fluxo do "parado pela notificação" da SPEC 074) |
| Q6 | **Pausar e Retomar ficam na tela Gravar rolê e na notificação nativa** (Android) |
| Q7 | **Comboio:** ao pausar, para de compartilhar a posição. Os outros veem o piloto como **"Pausado"**, com a última posição esmaecida (não some). Pausado não dispara alerta de afastado |
| Q8 | **Trecho A→B cortado por pausa não conta** para tempo nem ranking. Carimbos de passagem em pino continuam valendo |
| Q9 | **Sem pausa automática.** Pausar é sempre manual; o `tempoMovimentoSegundos` já separa o parado no trânsito |
| Q10 | **Notificação durante a pausa (Android):** continua fixa, texto "Rolê pausado há 1h20", botões **Retomar** e **Finalizar**. GPS desligado, o serviço em primeiro plano segue vivo só pela notificação |
| Q11 | **iOS:** Pausar/Retomar só na tela. Ao pausar, o GPS em segundo plano é desligado e a barra azul de localização some |
| Q12 | **Rolê vinculado acaba com a gravação pausada:** mesma regra de hoje — finaliza e vai para o resumo |
| Q13 | **Compatibilidade:** campo novo `tracados` (lista de segmentos com velocidades por segmento). O `tracado` antigo continua gravado com **tudo concatenado**, para versões antigas do app mostrarem algo (nelas a pausa vira linha reta) |
| Q14 | **Dashboard do rolê salvo:** grade ganha **"Pausado: 14h 10min (3 pausas)"**; o mapa marca cada pausa com um **ícone ⏸** no ponto onde pausou. Card do histórico não muda |
| Q15 | **Tela durante a pausa:** cronômetro **congela**, painel "Pausado há Xmin" em destaque, **Retomar** como botão principal e Finalizar secundário. Fechar o app, reiniciar o celular ou matar o processo não perde a pausa (estado no `Preferences`) |
| Q16 | **Retomar funciona offline.** Pontos vão para o buffer local; a sessão remota nova abre quando a rede voltar. Permissão de localização revogada durante a pausa → aviso de permissão já existente |
| Q17 | **Indicadores fora da tela:** o banner do rolê em andamento e o comboio mostram **"Pausado"** no lugar de "Gravando" |
| Q18 | **Pausas sem limite de quantidade.** Só o teto de 7 dias corridos |
| Q19 | Teste no **celular real** (skill `testar-celular`): notificação, tela apagada e processo morto durante a pausa. Sobe para a main só quando o Bruno pedir |

---

## 2. Recorte

### 2.1 O que entra

- Estados **gravando ↔ pausado** na gravação nativa (Android e iOS).
- Botões Pausar/Retomar na tela Gravar rolê; ações na notificação Android.
- Traçado em segmentos, tempo ativo, tempo pausado e lista de pausas no rolê salvo.
- Limite da gravação de 24h para 7 dias; sessão remota nova a cada retomada.
- Lembrete local com 12h de pausa; finalização automática nos 7 dias.
- Estado "Pausado" no comboio e no banner do rolê em andamento.
- Trecho A→B descartado quando cortado por pausa.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Pausa automática por ficar parado | Q9 |
| Pausar na versão web | A web não grava (fase `web`) |
| Ações na notificação do iOS | Q11 — não há notificação com ação no iOS |
| Juntar dois rolês já salvos em um | Outro problema; a pausa evita o rolê picado daqui para frente |
| Mudar o card do histórico | Q14 |

---

## 3. Dados

### 3.1 Estado local da gravação (`rolemoto.telemetria.sessao`, `Preferences`)

`SessaoPersistida` (em `telemetria-gps.native.ts`) ganha:

```
{
  ...,
  pausadoEm: number | null,          // epoch ms; null = gravando
  tempoPausadoMs: number,            // soma das pausas já encerradas
  pausas: { inicio: number, fim: number | null, lat: number, lng: number }[],
  segmentoAtual: number,             // índice do segmento ativo (0, 1, 2…)
  lembretePausaAgendado: boolean
}
```

Cada ponto do buffer passa a carregar o índice do segmento em que foi gravado. No `stop()`, os pontos são agrupados por segmento para gerar `tracados`.

Ao **pausar**, o estado de cálculo zera o "último ponto" (`ultimo = null`, `paradoDesde = null`), para o primeiro ponto depois de retomar **não** somar distância nem velocidade contra o ponto anterior à pausa (Q3).

### 3.2 `rolestelemetria` (campos novos, todos opcionais)

| Campo | Tipo | Regra |
|-------|------|-------|
| `tempoPausadoSegundos` | number | `≥ 0`. Ausente = 0 (docs antigos) |
| `pausas` | `{inicioEm: string, fimEm: string, lat: number, lng: number}[]` | Ordenadas, sem sobreposição, dentro de `[iniciadoEm, encerradoEm]`. Teto 200 |
| `tracados` | `{tracado: string, velocidades: string}[]` | Um item por segmento ativo. Ausente = usar `tracado` (docs antigos) |
| `tracado` / `tracadoVelocidades` | string | Continuam: **concatenação** de todos os segmentos (Q13) |

Invariante: `tempoSegundos + tempoPausadoSegundos ≈ encerradoEm − iniciadoEm` (tolerância de 120 s).

### 3.3 `rolespresenca` (altera SPEC 072 §3.1)

Campo novo `pausadoEm: timestamp | null`. Preenchido ao pausar, limpo no primeiro ponto após retomar. Com `pausadoEm` preenchido, a presença não entra no cálculo de afastado nem de "sem sinal".

### 3.4 `telemetriasessao`

Sem mudança de formato. Ao pausar, a sessão remota atual é **excluída** (`DELETE` que já existe). Ao retomar, abre uma nova com o mesmo `roleId`.

---

## 4. Lib pura (PZ1)

Em `src/lib/telemetria/` (com espelho em `functions/src/lib/` quando o servidor também usar).

| Função | Comportamento |
|--------|----------------|
| `LIMITE_GRAVACAO_MS` | `7 * 24 * 60 * 60 * 1000` |
| `LEMBRETE_PAUSA_MS` | `12 * 60 * 60 * 1000` |
| `pausar(estado, agora, posicao)` | Fecha o segmento, abre item em `pausas`, zera `ultimo`/`paradoDesde` do cálculo |
| `retomar(estado, agora)` | Fecha a pausa aberta, soma em `tempoPausadoMs`, incrementa `segmentoAtual` |
| `tempoAtivoSegundos(iniciadoEm, encerradoEm, pausas)` | Relógio menos a soma das pausas (pausa aberta conta até `encerradoEm`) |
| `separarSegmentos(pontos)` | Agrupa por índice de segmento, descarta segmento vazio |
| `concatenarTracados(segmentos)` | Gera o `tracado` legado (Q13) |
| `trechoCortadoPorPausa(amostra, pausas)` | `true` se a janela entre `pontosA` e `pontosB` contém alguma pausa → amostra descartada (Q8) |
| `gravacaoExpirou(iniciadoEm, agora)` | `agora − iniciadoEm > LIMITE_GRAVACAO_MS` |

---

## 5. API

### 5.1 `POST /telemetria` (PZ2 — altera validação em `functions/src/lib/role-telemetria.ts`)

- `MAX_DURACAO_MS`: 24h → **7 dias**.
- Aceita `tempoPausadoSegundos`, `pausas`, `tracados` (validação da §3.2). Cada `tracados[i].tracado` respeita o formato atual (`TRACADO_CARACTERES`).
- Valida a invariante de tempo da §3.2; fora da tolerância → 400.
- `tempoMovimentoSegundos ≤ tempoSegundos` continua.
- Sem os campos novos, comportamento idêntico ao de hoje (app antigo).

### 5.2 Conquistas (PZ2)

`concederConquistas` recebe `pausas` e descarta `amostrasTrecho` cortadas por pausa (`trechoCortadoPorPausa`), mesmo que o app já tenha filtrado (defesa contra cliente antigo/adulterado). Amostras de pino (SPEC 056) não mudam.

### 5.3 `GET /telemetria/:id` (PZ2)

Devolve `tempoPausadoSegundos`, `pausas` e `tracados` quando existirem.

### 5.4 Comboio (PZ5)

- `POST /roles/:id/comboio/pausa` (ou campo no endpoint de posição existente — decidir na implementação, ver §9): marca `pausadoEm` na presença do piloto.
- Primeira posição recebida depois disso limpa `pausadoEm`.
- `GET` do comboio devolve `estado: "pausado"` para essas presenças; `formatar-comboio.ts` não lista pausado como afastado/sem sinal.

---

## 6. Nativo e front

### 6.1 Adapter (PZ3 — `telemetria-gps.adapter.ts` / `.native.ts`)

Interface ganha:

```ts
pausar: () => Promise<SessaoTelemetriaLocal>;
retomar: () => Promise<SessaoTelemetriaLocal>;
onPausaExterna?: (cb: (pausado: boolean) => void) => () => void; // ação da notificação
```

`SessaoTelemetriaLocal` ganha `pausadoEm`, `tempoPausadoSegundos`.

- **Pausar:** `BackgroundGeolocation.stop()` (mantém a notificação no Android via plugin próprio), grava estado, exclui sessão remota, avisa o comboio, agenda lembrete de 12h.
- **Retomar:** pede/valida permissão, `BackgroundGeolocation.start()`, cancela lembrete, tenta abrir sessão remota nova (se falhar por rede, segue local e tenta de novo depois — Q16).
- **`stop()`** com pausa aberta: fecha a pausa em `encerradoEm`, monta `tracados`, `pausas`, `tempoSegundos` ativo, filtra `amostrasTrecho`.
- **Bootstrap:** se `gravacaoExpirou`, finaliza e salva o resumo com `paradoPelaNotificacao`-like (mensagem própria: "Gravação encerrada após 7 dias").

### 6.2 Notificação Android (PZ4 — altera SPEC 074)

- `GravacaoNotificacao`: estado pausado com texto "Rolê pausado há {tempo}" e ações **Retomar** / **Finalizar**; gravando mostra ação **Pausar** ao lado de Parar.
- `GravacaoNotificacaoReceiver`: trata `PAUSAR` / `RETOMAR`, grava no `TelemetriaBufferStore` e notifica o WebView (se vivo) por evento; com o WebView morto, o estado é lido no próximo bootstrap.
- Lembrete de 12h: notificação local separada, com as mesmas duas ações.

### 6.3 Tela Gravar rolê (PZ6)

- `PainelGravacaoAtiva` / `BotaoControleGravacao`: gravando → **Pausar** + Parar; pausado → **Retomar** (principal) + Finalizar (secundário).
- `StatusGravacao`: cronômetro mostra tempo ativo e **congela** na pausa; faixa "Pausado há Xmin".
- `useGravarRole`: novas ações `pausar`/`retomar`, fase continua `gravando` com flag `pausado`.

### 6.4 Banner e comboio (PZ7)

- `BannerRoleEmAndamento`: "Pausado" no lugar de "Gravando".
- Comboio: item pausado em cinza esmaecido, rótulo "Pausado", fora da lista de alerta.

### 6.5 Dashboard do rolê salvo (PZ8)

- `GridMetricasTelemetria`: métrica "Pausado" com `14h 10min (3 pausas)`; só aparece se `tempoPausadoSegundos > 0`.
- `MapaEstatico` / mapa do dashboard: desenha `tracados` como linhas separadas; ícone ⏸ em cada `pausas[i]`. Sem `tracados`, usa `tracado` como hoje.
- Resumo pré-save (`ResumoPreSave`) mostra o mesmo "Pausado".

---

## 7. Critérios de aceite

### PZ1 — lib
- Testes unitários de todas as funções da §4, incluindo pausa aberta no `stop`, segmento vazio e retomada em outro lugar (distância não soma).

### PZ2 — API
- `POST` com 3 dias e pausas válidas → 201; com 8 dias → 400; invariante de tempo quebrada → 400.
- App antigo (sem campos novos) segue passando.
- Trecho A→B cortado por pausa não gera tempo nem ranking; carimbo de pino na mesma gravação é concedido.

### PZ3 — adapter
- Pausar para o GPS; nenhum ponto entra no buffer durante a pausa.
- Retomar abre sessão remota nova; offline, retoma local e abre a sessão quando a rede volta.
- Processo morto durante a pausa → reabrir o app mostra "Pausado" com o tempo correto.
- 7 dias corridos → gravação finalizada no bootstrap, resumo pendente pronto.

### PZ4 — notificação Android
- Pausar e Retomar pela notificação com tela apagada e app fechado funcionam.
- Lembrete aparece com 12h de pausa (testar com constante reduzida).

### PZ5 — comboio
- Pausado aparece como "Pausado", última posição esmaecida, sem alerta de afastado. Retomar volta ao normal no primeiro ponto.

### PZ6 — tela
- Cronômetro congela na pausa e retoma do ponto onde parou.
- iOS: Pausar desliga a barra azul de localização.

### PZ7 — banner
- Banner do rolê em andamento mostra "Pausado".

### PZ8 — dashboard
- Rolê com pausas mostra a métrica e os ícones ⏸; rolê antigo não muda.
- Traçado com retomada em outro lugar não tem linha reta entre os segmentos.

---

## 8. Testes e deploy

- `vitest` (lib e front), testes das functions, `npm run lint`.
- **Celular real** (skill `testar-celular`): pausar/retomar pela tela e pela notificação, tela apagada, processo morto durante a pausa, reiniciar o celular pausado, retomar sem internet, revogar permissão de localização durante a pausa.
- Deploy: functions (validação nova) **antes** do app novo chegar à loja — app novo manda campos que o servidor antigo rejeitaria por duração > 24h.
- Sobe para a main só quando o Bruno pedir.

---

## 9. Pontos a confirmar na implementação

1. **Distância máxima do `POST` (`MAX_DISTANCIA_KM = 2000`)**: uma viagem de 7 dias pode passar disso. Proposta: subir para **10.000 km**.
2. **Tamanho do traçado (`TRACADO_MAX = 20_000` caracteres)**: vários dias de traçado estouram. Proposta: aplicar o limite **por segmento** e no total aumentar para 200.000, simplificando (Douglas-Peucker já usado em `tracado.ts`) quando passar.
3. **Plugin Capgo com o serviço vivo sem GPS** (Q10): confirmar se `BackgroundGeolocation.stop()` derruba o serviço em primeiro plano. Se derrubar, a notificação de pausa passa a ser publicada pelo plugin próprio (`GravacaoNotificacao`), sem foreground service.
4. **Endpoint de pausa no comboio** (§5.4): endpoint dedicado vs flag no POST de posição.
5. **Rolê ao vivo vinculado que dura vários dias**: confirmar que o `encerramento` automático por horário (SPEC 072) respeita um rolê com fim configurado dias depois.
