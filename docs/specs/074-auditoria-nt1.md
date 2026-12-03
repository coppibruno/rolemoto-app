# SPEC 074 — NT1: auditoria do `@capgo/background-geolocation` (Android)

> Versão auditada: `@capgo/background-geolocation` **8.4.6** (`node_modules/.../android/src/main/java/com/capgo/capacitor_background_geolocation`).

## O que o plugin expõe sobre a notificação e o serviço

| Ponto | O que existe |
|-------|--------------|
| Serviço | `BackgroundGeolocationService`, FGS `foregroundServiceType="location"` já no manifesto do plugin. Segura wake lock, faz o POST nativo dos pontos (`url` + `headers`) e sobrevive ao app removido da memória quando há `url` (modo "native delivery", `START_STICKY`). |
| Notificação | Montada dentro do serviço (`createBackgroundNotification`), id fixo `NOTIFICATION_ID = 28351` (privado). |
| Customização | Só `backgroundTitle` e `backgroundMessage` no `start()`, ícone e cor por `strings.xml` (`capacitor_background_geolocation_notification_icon` / `_color`) e o nome do canal (`..._channel_name`). |
| Canal | Um só, id = nome do pacote Java do plugin, `IMPORTANCE_DEFAULT`. |
| Ações | **Nenhuma.** Não há API para botões, para trocar o texto depois do `start()` nem para mudar o canal. O toque abre o app pelo launch intent. |
| Permissões | `requestPermissions({ permissions: ["notification"] })` já pede `POST_NOTIFICATIONS` (Android 13+). O manifesto do plugin declara `FOREGROUND_SERVICE_LOCATION` e `POST_NOTIFICATIONS`. |

## Decisão

**Não** criar um segundo FGS (o piloto veria duas notificações fixas) e **não** modificar `node_modules`.

O FGS continua sendo o do Capgo (wake lock + envio nativo, que a SPEC 072 vai estender). O app **substitui a notificação desse serviço**: `NotificationManager.notify()` com o **mesmo id** do FGS troca o conteúdo da notificação do serviço (o sistema mantém a flag de serviço em primeiro plano). Assim temos canal próprio, texto vivo e ações sem tocar no plugin.

- Id lido por reflexão de `BackgroundGeolocationService.NOTIFICATION_ID`, com fallback `28351` (o R8 do release pode remover o campo).
- Só posta enquanto o serviço do Capgo está em primeiro plano (`ActivityManager.getRunningServices`), para nunca criar notificação solta.
- Se uma versão futura do plugin mudar o id, o efeito é uma segunda notificação (a nossa) e a do plugin: nada quebra. Rever ao atualizar o plugin.

## Implementação (código Java em `android/app/src/main/java/br/com/rolemoto/app/telemetria/`)

| Arquivo | Papel |
|---------|-------|
| `GravacaoNotificacao.java` | Canal "Gravação de rolê" (`rolemoto_gravacao_role`, importância baixa, sem som). Texto "Gravando rolê" + "12,4 km · 00:34" (h:min), distância por haversine sobre o buffer (leitura incremental do `.jsonl`, filtros alinhados com `calcular-metricas.ts`). Tick em `HandlerThread`, no máximo 1 atualização de texto por 30 s. Variante "Gravando rolê · compartilhando com o comboio". Confirmação de dois passos que volta ao normal após 15 s. Parada sem WebView. |
| `GravacaoNotificacaoReceiver.java` | Receiver não exportado para Parar / Sim, parar / Continuar. |
| `TelemetriaBufferPlugin.java` | Novos métodos do bridge e evento `telemetriaParada`. `iniciar` liga a notificação, `parar` desliga, `garantir` retoma após o WebView ser recriado. |
| `TelemetriaBufferStore.java` | `lerDesde(offset)` para a leitura incremental. |
| `AndroidManifest.xml` | Receiver; serviço do Capgo declarado de novo com `foregroundServiceType="location"` (explícito para o Android 14+). `POST_NOTIFICATIONS` e `FOREGROUND_SERVICE_LOCATION` já estavam. |
| `res/drawable/ic_stat_gravacao.xml` | Ícone monocromático da notificação. |

"Abrir" usa `ACTION_VIEW https://www.rolemoto.com.br/gravar-role` na `MainActivity` (singleTask): o `appUrlOpen` / `getLaunchUrl` de `deep-link-nativo.ts` navega.

"Sim, parar" (NT5): para o listener do buffer (pontos ficam no disco), grava `paradaPendente` + `paradoEmMs` em SharedPreferences, encerra o watcher do Capgo (pelo bridge se o WebView está vivo, senão `stopService` + limpa os prefs do Capgo para não haver restart sticky), cancela a notificação e emite `telemetriaParada` `{ origem: "notificacao", paradoEmMs }` (retido até a tela ouvir). O JS fecha a sessão pelo **mesmo caminho do Parar da tela** na próxima `getSession()` / `start()` / `stop()`, com `encerradoEm = paradoEmMs`, e grava o resumo pendente com `paradoPelaNotificacao: true`.

## Bridge TS (`src/lib/telemetria/telemetria-buffer.ts`)

- `iniciar({ iniciadoEmMs })`, `encerrarNotificacao()`, `definirContextoGravacao({ roleId, compartilhando })`, `paradaPendente()`, `limparParadaPendente()`, `statusNotificacoes()`.
- Evento `telemetriaParada` → `telemetriaBuffer.onParada(cb)` (devolve o remover).
- Web (`telemetria-buffer.web.ts`): tudo no-op. APK antigo sem os métodos: wrappers silenciam e respondem "sem parada".
- No adapter: `nativeAdapter.onParadaExterna(cb)` e `nativeAdapter.definirContextoGravacao(ctx)` (opcionais no tipo; o web não implementa). **Para a 072:** chamar `definirContextoGravacao({ roleId, compartilhando: true })` depois do `start()`. O texto muda no próximo tick (≤ 30 s).

## Limitações conhecidas

- Se o sistema matar o processo e o Capgo reiniciar o FGS (sticky), a notificação volta a ser a do plugin ("Gravando rolê / Toque para abrir a gravação") e o listener do buffer só volta quando o app abrir (`garantir`). Isso já era assim antes da 074 para o buffer.
- Com o WebView vivo mas pausado, o resumo é gerado quando o JS voltar a rodar (evento retido ou próxima `getSession`).
- Xiaomi / Samsung podem matar o serviço com otimização de bateria: o `ModalEconomiaBateria` ganhou a linha sobre manter a notificação e liberar o app na bateria.
- iOS: nada muda (indicador do sistema).

## Roteiro de teste manual (aparelho Android real)

1. **Permissão (NT6)** — Android 13+, app recém-instalado: em `/gravar-role` aparece a orientação sobre notificações; "Iniciar gravação" pede localização, localização sempre e notificações. Negar notificações mostra o erro com "Abrir ajustes".
2. **Canal (NT2)** — Iniciar: em até ~2 s a notificação mostra "Gravando rolê" com Abrir/Parar. Ajustes do app → Notificações: existe o canal "Gravação de rolê". Android 14+: a gravação não cai (sem `ForegroundServiceTypeException` no logcat).
3. **Texto vivo (NT3)** — Andar/rodar ≥ 2 min com a tela apagada: distância e tempo mudam; `adb logcat` / observação: atualização no máximo a cada 30 s.
4. **Abrir (NT4)** — Com o app em segundo plano e depois removido dos recentes: "Abrir" abre `/gravar-role` com a gravação ativa.
5. **Confirmação (NT4)** — "Parar" troca para "Parar a gravação?" com "Sim, parar" / "Continuar". Sem tocar, volta ao normal em 15 s. "Continuar" volta na hora.
6. **Parar com a tela aberta (NT5)** — Na tela de gravação, "Parar" → "Sim, parar": a notificação some, a tela vai para o resumo com o aviso "Gravação encerrada pela notificação".
7. **Parar sem WebView (NT5)** — Iniciar, remover o app dos recentes, rodar um pouco, "Parar" → "Sim, parar": a notificação some e o GPS do sistema apaga. Abrir o app: banner/resumo "Gravação encerrada pela notificação", resumo com distância e traçado até a hora da parada; com internet o resumo sincroniza e aparece em `/telemetria`.
8. **Parar pela tela** — Parar pelo botão da tela: a notificação some sem piscar uma notificação solta.
9. **Comboio (072)** — Depois de `definirContextoGravacao({ roleId, compartilhando: true })`, em até 30 s o título vira "Gravando rolê · compartilhando com o comboio"; "Sim, parar" encerra gravação e envio nativo.
