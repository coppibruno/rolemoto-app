# SPEC 072 — Comboio: telemetria no rolê e localização ao vivo

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-02
> **Origem:** em comboio grande o líder não sabe onde estão os outros nem se alguém se perdeu. A telemetria hoje é avulsa, sem vínculo com o rolê, e não existe posição em tempo real
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — `telemetriaRouter`, rota nova `comboioRouter`, `config/comboio`
> **Coleções:** `rolestelemetria` (campo `roleId`), `rolespresenca` (**nova**), `rolesavaliacao` (**nova**)
> **Depende de:** SPEC 029 / 030 / 043 (telemetria e buffer nativo), SPEC 051 (mapas Google e cota), SPEC 069 (bloqueio), SPEC 070 (par piloto e mochilinha), **SPEC 071** (rolê ao vivo)
> **QA:** IDs **CB1**–**CB10**, um PR por ID
> **Flag:** `config/comboio.ativo` — só liga depois do teste com um comboio real

O participante grava o rolê e, se quiser, compartilha a posição com o grupo. Todos que compartilham veem todos. O líder recebe alerta de quem ficou para trás.

---

## 1. Objetivo

| ID | Entrega | Camada |
|----|---------|--------|
| **CB1** | `roleId` opcional em `rolestelemetria` e na sessão de telemetria; "Gravar este rolê" | Back + Front |
| **CB2** | Lib pura: estado do ponto (`ok` / `sem_sinal`), distância ao vizinho mais próximo, fusão do par piloto e mochilinha | Back (lib) |
| **CB3** | Coleção `rolespresenca` + repositório (upsert, listar por rolê, apagar por rolê e por uid) | Back |
| **CB4** | `POST /roles/:id/comboio/compartilhar` e `POST /roles/:id/comboio/posicao` | Back |
| **CB5** | `GET /roles/:id/comboio` (lista com estado e acompanhantes) | Back |
| **CB6** | Avaliação de afastamento (no máximo 1 por minuto por rolê) e push `comboio_afastado` ao líder | Back |
| **CB7** | Limpeza: ao encerrar, ao sair do rolê, ao apagar conta e por tarefa em `fim + 15 min` | Back |
| **CB8** | Envio de posição pelo app nativo em segundo plano e fallback web em primeiro plano | Front (nativo) |
| **CB9** | Mapa do comboio e lista na central do rolê (`/roles/[id]/ao-vivo/comboio`) | Front |
| **CB10** | Visão do líder: "fora do comboio" com sem sinal e afastados | Front |

---

## 2. Recorte

### 2.1 O que entra

- Gravação vinculada ao rolê, independente do compartilhamento. Dá para gravar sem compartilhar.
- Compartilhamento **opt-in por rolê**, desligado por padrão.
- Posição enviada a cada ~12 s. Quem está na tela busca por polling no mesmo ritmo.
- Todos que compartilham veem todos que compartilham.
- Ponto "sem sinal" depois de 120 s sem atualização.
- Alerta ao líder: participante a 3 km ou mais do vizinho mais próximo, ou 5 min sem sinal.
- Par piloto e mochilinha vira um ponto só ("+ mochilinha"). Se só ela compartilha, aparece o ponto dela.
- Posição apagada quando o rolê termina.
- No PWA, só com o app aberto, com aviso.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Realtime (RTDB ou listener Firestore) | Decidido: polling pela API, regras seguem deny-all |
| Histórico do trajeto de todos | A gravação própria já guarda o traçado de quem gravou |
| Ver a posição fora de rolê ao vivo | Fora do escopo |
| Navegação até o participante | Só abre o Maps pela posição |
| Compartilhamento sem participar do rolê | Exige `aceito = true` ou ser o criador |
| iOS em segundo plano além do que o plugin permite | Limite da plataforma, ver §10 |

### 2.3 Decisões travadas

| Decisão | Escolha |
|---------|---------|
| Config | `config/comboio`: `ativo`, `intervaloEnvioSeg` (12), `semSinalSeg` (120), `distanciaAfastadoM` (3000), `semSinalAlertaSeg` (300), `intervaloAvaliacaoSeg` (60) |
| Referência de afastamento | Distância ao **participante mais próximo** que também compartilha, e não ao centro do grupo. Em comboio comprido o centro dá falso alarme |
| Alerta repetido | Um push por episódio. Volta a avisar só depois que a pessoa retorna ao grupo e se afasta de novo |
| Quem recebe o alerta | Só o criador do rolê. Ele mesmo não gera alerta |
| Intervalo mínimo entre posições | 5 s por uid (429 abaixo disso) |
| Bloqueio (069) | Bloqueados não se veem na lista |
| Sair do rolê, ser removido | Para o compartilhamento e apaga a presença |
| Mapa | `MapaLeituraGoogle`, com a cota da SPEC 051. Trocar marcador não gasta carga extra de mapa |

---

## 3. Dados

### 3.1 `rolespresenca`

Id `{roleId}_{uid}`. Índice: `roleId`.

```
{
  roleId, usuarioId: string,
  lat, lng: number,
  precisaoM: number | null,
  velocidadeKmh: number | null,
  rumo: number | null,
  atualizadoEm: timestamp,
  afastadoDesde: timestamp | null,
  alertaEnviadoEm: timestamp | null
}
```

### 3.2 `rolesavaliacao`

Id `{roleId}`. Guarda `ultimaAvaliacaoEm`, usado em transação para limitar a avaliação a 1 por minuto por rolê.

### 3.3 `rolestelemetria`

Campo novo `roleId: string | null`. A tela `/roles/[id]/telemetria` passa a listar as gravações do próprio usuário vinculadas àquele rolê.

---

## 4. Regras

- Compartilhar exige: flag ligada, rolê `ao_vivo` (071) e participante aceito ou criador.
- Posição fora de `ao_vivo` retorna 409 e apaga a presença do uid.
- `GET /comboio` só devolve itens enquanto o rolê está `ao_vivo`. Fora disso, lista vazia.
- Estado do ponto: `agora − atualizadoEm > semSinalSeg` → `sem_sinal`.
- O par fica um ponto só quando ambos compartilham e o vínculo da SPEC 070 está `ativo`. A posição usada é a do piloto.
- Como o servidor não tem gatilho, a avaliação roda dentro de `POST /posicao`: se passou `intervaloAvaliacaoSeg` desde a última, a requisição que ganhou a transação lê as presenças do rolê (uma leitura por participante por minuto) e decide os alertas. Se ninguém envia posição, ninguém é avaliado, o que também significa que o líder já deve ver pelo mapa que todos estão `sem_sinal`.

---

## 5. API

Todas com `autenticar`.

| Rota | Efeito |
|------|--------|
| `POST /roles/:id/comboio/compartilhar` `{ ativo }` | Liga ou desliga. Desligar apaga a presença |
| `POST /roles/:id/comboio/posicao` `{ lat, lng, precisaoM?, velocidadeKmh?, rumo? }` | Upsert da presença. Dispara a avaliação quando devida |
| `GET /roles/:id/comboio` | `{ itens: [{ uid, nome, fotoUrl, lat, lng, velocidadeKmh, estado, atualizadoEm, acompanhante? }], eu: { compartilhando } }`. Para o líder, cada item traz `afastado` e `distanciaVizinhoM` |
| `POST /interno/roles/:id/limpar-presenca` | Tarefa agendada: apaga presenças do rolê |
| `POST /telemetria`, `POST /telemetria/sessao` | Aceitam `roleId` |

---

## 6. Push e inbox

Tipo novo `comboio_afastado`: "{nome} ficou para trás" ou "{nome} está sem sinal há 5 min". `url`: `/roles/{id}/ao-vivo/comboio`. Entra na inbox (068). Respeita `notificar`.

---

## 7. Front

- **Gravar:** com rolê `ao_vivo` do qual o usuário participa, `/gravar-role` oferece "Gravar este rolê" e o interruptor "Compartilhar minha localização com o comboio", com texto claro: quem vê, quando para.
- **Nativo:** reaproveita o canal de segundo plano da gravação para enviar a posição (CB8).
- **Web:** só envia com o app aberto, com aviso "Para compartilhar com a tela bloqueada, use o app".
- **Mapa do comboio:** pinos com nome curto, cor por estado, lista abaixo com tempo desde a última posição e botão de abrir no Maps.
- **Líder:** aba "Fora do comboio" com afastados e sem sinal, em ordem de gravidade.

---

## 8. Critérios de aceite

| ID | Critério |
|----|----------|
| **CB1** | Gravação com `roleId` aparece no histórico do rolê. Sem `roleId` segue como hoje |
| **CB2** | Teste sem rede: sem sinal em 120 s, vizinho mais próximo, fusão do par |
| **CB3** | Upsert não duplica. Apagar por rolê e por uid funcionam |
| **CB4** | Não participante dá 403. Fora do ao vivo dá 409. Flag desligada dá 404 |
| **CB5** | Bloqueado não aparece. Par vira um ponto |
| **CB6** | Um push por episódio. A avaliação roda no máximo 1 vez por minuto por rolê |
| **CB7** | Depois de `encerrar` e de `fim + 15 min`, `rolespresenca` do rolê fica vazia |
| **CB8** | Posição chega com tela bloqueada no nativo. Web avisa a limitação |
| **CB9** | Mapa e lista atualizam no polling sem recarregar a página |
| **CB10** | Aba do líder lista só quem está afastado ou sem sinal |

---

## 9. Ordem e arquivos previstos

Ordem: CB2 → CB3 → CB1 → CB4 → CB5 → CB6 → CB7 → CB8 → CB9 → CB10.

- Back: `functions/src/routes/{comboio,telemetria}.ts`, `lib/comboio.ts`, `repositories/firestore/firestore-presenca.repository.ts`, `lib/notificacoes.ts`, `lib/notificacao-inbox.ts`.
- Front: `src/app/(app)/gravar-role`, `src/app/(app)/roles/[id]/ao-vivo/comboio`, `src/lib/telemetria/telemetria-gps.{native,web}.ts`, `src/components/maps`.
- Nativo: plugin Java de buffer/telemetria, se o envio da posição precisar sair de lá.

---

## 10. Pontos a confirmar na implementação

- **Canal de envio em segundo plano:** o nativo já faz POST de agregados com tela desligada em `/telemetria/sessao`. A proposta é estender esse POST com `roleId` e último ponto, em vez de abrir um segundo laço de GPS. Confirmar se o payload e o token de sessão comportam isso, ou se o plugin precisa de ajuste.
- **Permissões do iOS:** o plugin `@capgo/background-geolocation` pede permissão "sempre". Validar o comportamento em segundo plano com teste em aparelho.
- **Custo de leitura:** no pior caso, 50 participantes geram 50 leituras por minuto na avaliação e 50 documentos lidos por participante por GET de polling. Medir antes de ligar a flag em comboio grande.
