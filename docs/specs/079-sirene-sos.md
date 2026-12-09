# SPEC 079 — Sirene do SOS

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-09
> **Origem:** o push `sos` (SPEC 073) chega com o som padrão do celular, igual a qualquer notificação. Num acidente, ele precisa chamar atenção como um alerta da Defesa Civil.
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — `lib/notificacoes.ts`, rota `dispositivos`, preferência no usuário
> **Nativo:** plugin Capacitor novo (Android), som no bundle iOS, capability Time Sensitive
> **Depende de:** **SPEC 073** (SOS no rolê), SPEC 013 / 042 / 048 (push)
> **QA:** IDs **SIR1**–**SIR8**, um PR por ID
> **Publicação:** functions primeiro (compatível com apps antigos), depois as versões nas lojas

Quem está no rolê ouve uma sirene própria quando alguém pede SOS. No Android ela toca mesmo no silencioso e, se a pessoa liberar, também no Não Perturbe.

---

## 1. Objetivo

| ID | Entrega | Camada |
|----|---------|--------|
| **SIR1** | Som da sirene original: `.ogg` (Android) e `.caf` (iOS) | Assets |
| **SIR2** | Plugin Android: canal `sos_alerta` com sirene no volume de alarme, abrir ajustes do canal, consultar se ignora o Não Perturbe | Nativo Android |
| **SIR3** | iOS: `sirene.caf` no bundle, entitlement Time Sensitive | Nativo iOS |
| **SIR4** | Dispositivo registrado com `sirene: true` quando o app tem o canal ou o som | Back + Front |
| **SIR5** | Preferência `sosSirene` do usuário (padrão ligada) + rota para alterar | Back |
| **SIR6** | Push `sos` escolhe canal e som pelo dispositivo e pela preferência | Back |
| **SIR7** | Tela explicativa na primeira entrada em rolê, com "Ativar no Não Perturbe" e "Testar sirene" | Front |
| **SIR8** | Seção "Alertas de SOS" nas configurações: chave da sirene, Não Perturbe, Testar sirene | Front |

---

## 2. Recorte

### 2.1 O que entra

- Sirene **original**, sintetizada por nós: dois tons alternados, cerca de 6 s, sem repetir. Não imita o tom da Defesa Civil e não tem problema de direitos autorais.
- **Android:**
  - Canal novo `sos_alerta`, de importância máxima, com vibração longa.
  - Som `res/raw/sirene.ogg` tocado com `AudioAttributes.USAGE_ALARM`, ou seja, pelo volume de alarme. Toca no silencioso e no vibrar, desde que o volume de alarme esteja acima de zero.
- **Android, Não Perturbe:** o canal só fura o Não Perturbe se a chave "Ignorar Não perturbe" estiver ligada. O app abre direto a tela de ajustes do canal (`Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS`) e a pessoa liga a chave. O passo é opcional e não usa a permissão `ACCESS_NOTIFICATION_POLICY`.
- **iOS:**
  - `aps.sound = "sirene.caf"` e `interruption-level: time-sensitive`.
  - O entitlement `com.apple.developer.usernotifications.time-sensitive`, que hoje falta e faz o time-sensitive ser ignorado.
- Preferência por usuário para desligar a sirene. Desligada, o SOS continua chegando pelo canal `sos` atual, com som padrão.
- Botão "Testar sirene", que dispara uma notificação local pelo mesmo canal e som.
- Texto do pedido de **Critical Alerts** à Apple, enviado pelo dono da conta. É um trâmite à parte, que esta spec não implementa.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Cell Broadcast (o canal real da Defesa Civil) | É exclusivo de operadoras e governo. Apps não têm acesso |
| Critical Alerts no iOS | Depende de aprovação da Apple. Se aprovado, vira outra spec |
| Permissão `ACCESS_NOTIFICATION_POLICY` | O aviso do sistema ("pode ligar e desligar o Não perturbe") assusta, e a chave do canal resolve |
| Alerta em tela cheia (`USE_FULL_SCREEN_INTENT`) | O Google Play restringe a apps de alarme e chamada (Android 14+) |
| Sirene no `sos_resposta` | Continua notificação comum. A sirene é só para o pedido de ajuda |
| Web/PWA | O push na web não permite som próprio nem furar o Não Perturbe |
| Repetir a sirene até alguém abrir | Fica para depois do teste com um comboio real |

### 2.3 Decisões travadas

| Decisão | Escolha |
|---------|---------|
| Canal Android | Novo `sos_alerta`. O canal `sos` não pode ganhar outro som porque o Android não deixa mudar o som de um canal já criado |
| Volume | Alarme (`USAGE_ALARM`), não o de notificação |
| Não Perturbe | A chave do canal, ligada pelo usuário com um toque a partir do app. Opcional |
| Apps antigos | O servidor só usa canal e som novos em dispositivos com `sirene: true`. Os demais seguem no `sos` |
| Padrão | Sirene ligada para todos os participantes. Pode ser desligada |
| Quando pedir | Tela explicativa na primeira vez que a pessoa confirma ou entra num rolê, uma vez só, mais a seção fixa nas configurações |
| Teste | Botão "Testar sirene" na tela explicativa e nas configurações |

---

## 3. Dados

### 3.1 `dispositivos` (campo novo)

```
{
  ...,
  sirene?: boolean   // true quando o app criou `sos_alerta` (Android) ou tem `sirene.caf` (iOS)
}
```

Documentos antigos sem o campo contam como `false`.

### 3.2 Usuário (campo novo)

```
{
  ...,
  sosSirene?: boolean   // ausente = true
}
```

---

## 4. Regras do push `sos`

| `dispositivo.sirene` | `usuario.sosSirene` | Android | iOS |
|---|---|---|---|
| `true` | `true` / ausente | canal `sos_alerta`, prioridade `max` | `sound: "sirene.caf"`, `time-sensitive` |
| `true` | `false` | canal `sos`, som padrão | `sound: "default"`, `time-sensitive` |
| `false` / ausente | qualquer | canal `sos`, som padrão (como hoje) | `sound: "default"`, `time-sensitive` |

- No Android o canal define o som. O payload não manda `sound` para o `sos_alerta`.
- Como cada dispositivo pode ter um canal diferente, o envio do `sos` passa a agrupar os tokens por variante, em vez de um único multicast.
- `sos_resposta` e os demais tipos não mudam.

---

## 5. API

| Rota | Mudança |
|------|---------|
| `POST /dispositivos` | Aceita `sirene?: boolean` e atualiza o campo quando o token já existe |
| `PATCH /me/preferencias` (ou a rota de perfil existente) | Aceita `sosSirene: boolean` |
| `GET /me` | Devolve `sosSirene` (ausente = `true`) |

---

## 6. Nativo

### 6.1 Android — plugin `SireneSos`

| Método | Efeito |
|--------|--------|
| `criarCanal()` | Cria `sos_alerta` com `setSound(raw/sirene, USAGE_ALARM)`, importância `HIGH`, vibração longa e visibilidade pública. Idempotente |
| `abrirAjustesCanal()` | Abre `ACTION_CHANNEL_NOTIFICATION_SETTINGS` para `sos_alerta` |
| `estado()` | `{ canalCriado, ignoraNaoPerturbe: channel.canBypassDnd(), notificacoesAtivas }` |
| `testar()` | Notificação local pelo `sos_alerta`: "Teste de sirene do SOS" |

- O app chama `criarCanal()` junto da criação dos canais atuais em `fcm-nativo.ts` e, se der certo, registra o dispositivo com `sirene: true`.
- O canal `sos` antigo continua existindo, para quem desligar a sirene.

### 6.2 iOS

- `ios/App/App/sirene.caf` no target (até 30 s; a nossa tem cerca de 6 s).
- `App.entitlements`: `com.apple.developer.usernotifications.time-sensitive = true`. A capability também precisa ser ligada no App ID, no portal da Apple, e o profile regenerado. Isso é feito pelo dono da conta.
- O registro do dispositivo manda `sirene: true` a partir desta versão.
- "Testar sirene" agenda uma notificação local com `sound: sirene.caf`.

---

## 7. Front

- **Tela explicativa:**
  - Quando aparece: só no app nativo, na primeira vez que a pessoa confirma ou entra num rolê. Fica marcada em `Preferences` para não repetir.
  - Texto: "Se alguém do seu rolê pedir SOS, seu celular toca uma sirene, mesmo no silencioso."
  - Botões: "Testar sirene", "Tocar também no Não Perturbe" (só no Android, abre os ajustes do canal) e "Agora não".
- **Configurações › Alertas de SOS:**
  - Chave "Sirene no SOS", que liga a `sosSirene`.
  - Linha do Não Perturbe, mostrando o estado com `estado()`: "Ativo" ou "Ativar", que abre os ajustes.
  - Botão "Testar sirene".
  - Aviso: "Confira o volume de alarme."
- **Web:** a seção mostra só a explicação de que a sirene existe no app.

---

## 8. Critérios de aceite

| ID | Critério |
|----|----------|
| **SIR1** | Arquivos `.ogg` e `.caf` com cerca de 6 s, sem corte nem estalo. Gerados por script versionado em `scripts/` |
| **SIR2** | Com o celular no silencioso, "Testar sirene" toca pelo volume de alarme. Depois de ligar a chave nos ajustes, `estado().ignoraNaoPerturbe` vira `true` e o teste toca com o Não Perturbe ligado |
| **SIR3** | No iPhone com Foco ligado, o `sos` aparece como Sensível ao Tempo e toca a sirene |
| **SIR4** | Dispositivo do app novo grava `sirene: true`. Dispositivo antigo continua sem o campo |
| **SIR5** | `sosSirene` ausente conta como `true`. Alterar persiste e aparece em `GET /me` |
| **SIR6** | Testes unitários da tabela da seção 4: canal e som certos para cada combinação. Dispositivo sem `sirene` recebe exatamente o payload de hoje |
| **SIR7** | A tela aparece uma vez só, apenas no nativo. "Agora não" não bloqueia a entrada no rolê |
| **SIR8** | A chave desligada faz o próximo SOS chegar no canal `sos`. A linha do Não Perturbe reflete o estado real ao voltar dos ajustes |

---

## 9. Ordem e arquivos previstos

Ordem: SIR1 → SIR4 + SIR5 + SIR6 (back, deploy) → SIR2 → SIR3 → SIR7 → SIR8 → builds nas lojas.

- Assets: `scripts/gerar-sirene.*`, `android/app/src/main/res/raw/sirene.ogg`, `ios/App/App/sirene.caf`.
- Back: `functions/src/lib/notificacoes.ts`, `functions/src/routes/dispositivos.ts`, `functions/src/types/dispositivo.ts`, tipo e rota de preferências do usuário.
- Nativo: `android/app/src/main/java/.../SireneSosPlugin.(kt|java)`, `MainActivity` (registro do plugin), `ios/App/App/App.entitlements`, plugin iOS para o teste local.
- Front: `src/lib/fcm-nativo.ts`, `src/components/sos/` (tela explicativa, seção de configurações), ponto de entrada no fluxo de confirmar ou entrar no rolê.

---

## 10. Pendências fora do código

- **Apple Developer:** ligar Time Sensitive Notifications no App ID `br.com.rolemoto.app` e regenerar o profile.
- **Critical Alerts:** enviar o pedido à Apple com a justificativa (SOS de acidente entre motociclistas, enviado só a participantes do rolê, sirene desligável pelo usuário). O texto será preparado à parte.
- **Teste real:** sirene, silencioso e Não Perturbe precisam ser conferidos em aparelho físico, Android e iPhone.

## 11. Pontos a confirmar na implementação

- Onde ficam hoje as preferências do usuário (rota e tela) para encaixar a `sosSirene` e a seção "Alertas de SOS".
- Fabricantes como Xiaomi e Samsung podem esconder a chave "Ignorar Não perturbe" ou mudar o nome dela. Conferir em pelo menos um aparelho de cada.
