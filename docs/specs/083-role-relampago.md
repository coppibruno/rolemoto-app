# SPEC 083 — Rolê relâmpago (pin efêmero "estamos aqui agora" no Mapa)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-14
> **Origem:** o rolê comum é custoso: exige data futura, partida, destino, ritmo e acesso. Quando a galera se junta num lugar e o rolê começa na hora, ninguém abre essa tela. O rolê relâmpago é um pin efêmero no Mapa, criado em dois toques, para quem está por perto aparecer.
> **Backend:** Cloud Function `api`. Rotas novas `/relampagos` (criar, reagir, renovar, encerrar, denunciar) e leitura embutida em `GET /mapa`. Tarefa de push por proximidade (E2)
> **Coleções:** novas `relampagos/{id}`, `relampagosreacoes/{id_uid}`, `usuariosposicao/{uid}`. Leitura de `usersbloqueio`, amizades. Storage: `relampagos/{id}/foto.jpg`
> **Depende de:** SPEC 082 (Mapa), SPEC 069 (denúncia e bloqueio), `lib/notificacoes.ts` (push), `lib/checkin-local.ts` (lógica de GPS), `middleware/mapa-liberado`

## 0. Entregas

| Entrega | Escopo |
|---------|--------|
| **E1 — Relâmpago no Mapa** | Criar, ver no mapa, "Estou indo" / "Cheguei", marcar amigos, foto e descrição, renovar, encerrar, denunciar, expiração e limpeza |
| **E2 — Push de proximidade** | Posição conhecida do usuário, push para quem está a até 5 km, configuração de aviso. Atrás da flag `config/relampago.pushProximidade` (começa desligada) |

E2 não bloqueia E1.

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | É **uma função só**: o rolê relâmpago |
| Q2 | O relâmpago é um **pin efêmero**, separado do rolê. Não tem data marcada, convite nem planejamento, e **não vira rolê completo** |
| Q3 | Qualquer usuário logado cria, **desde que esteja fisicamente no local** (GPS atual, precisão máxima de 80 m). O pin nasce na posição de quem cria, sem escolher endereço |
| Q4 | Campos: posição (automática), **frase** (opcional, até 60), **descrição** (opcional, até 200), **foto** (opcional, câmera ou galeria) e **amigos marcados** (opcional, até 10). Sem categoria |
| Q5 | Dura **3 horas**. O criador pode **renovar +1h** e **encerrar** antes. Expirou, some do mapa e não deixa histórico visível |
| Q6 | Reações: **"Estou indo"** (contador) e **"Cheguei"** (check-in por GPS a até 200 m, contador). Sem chat nem comentários |
| Q7 | Todos dentro do raio do mapa veem o pin. Ele é uma **sobreposição independente dos chips de tipo**: aparece em qualquer tipo selecionado, com interruptor "⚡ Relâmpago" na barra de filtros (ligado por padrão) e sempre respeitando o raio |
| Q8 | Push para quem está **a até 5 km** do pin (E2), com opt-out nas configurações |
| Q9 | Anti-abuso: **1 ativo por usuário**, **3 por dia**, "Denunciar" no pin, **auto-ocultar com 3 denúncias de usuários diferentes** |
| Q10 | O criador marca só **amigos** (quem ele segue ou que o segue de volta), até 10. A pessoa marcada recebe push ("Fulano te marcou num rolê relâmpago"), conta como "Cheguei" e pode tocar em **"não estou aqui"** para sair do pin. Sem aceite prévio. Marcar respeita o bloqueio |
| Q11 | A posição dos usuários (E2) é a **última posição conhecida**, gravada ao abrir o app ou o Mapa, no máximo 1 vez a cada 15 min, **sem histórico** e arredondada. Só recebe o push quem tem posição de até **6 h**. Sem rastreamento em segundo plano |
| Q12 | Limites do push: até **2 por dia** por pessoa, **nenhum entre 23h e 6h**, sem repetir o mesmo criador na janela. Amigos do criador fora dos 5 km não recebem nada. Texto curto: "⚡ Rolê relâmpago a 2 km: [frase]" |
| Q13 | Coleção nova `relampagos`, com geohash para consulta por área, campo de expiração e contadores. O `GET /mapa` busca em paralelo, com **cache próprio de 15 s**. Posições exatas e últimas posições são apagadas em até **7 dias** (LGPD) |
| Q14 | Pin distinto (amarelo, raio, pulsando). Fica por cima dos demais tipos |
| Q15 | Criação: **botão flutuante "⚡"** no Mapa → bottom sheet com frase, descrição, foto (câmera/galeria), "marcar amigos" e **"Publicar agora"**. Sem tela nova. Com GPS negado ou impreciso (> 80 m), mostra o erro e não publica. Depois de publicar, o mapa centraliza no pin |
| Q16 | **Sem flag própria de acesso**: segue o acesso do Mapa (`middleware/mapa-liberado`). O push de 5 km tem flag separada (`config/relampago.pushProximidade`), desligada até validar o Mapa |
| Q17 | Atualização por **polling a cada 30 s** só com o Mapa aberto e em primeiro plano, mais ao voltar para o app e depois de qualquer ação. Sem websocket na v1 |
| Q18 | Descrição de até **200**. Foto única, comprimida no aparelho (~1280 px no maior lado), em `relampagos/{id}/foto.jpg`, **apagada até 24 h depois da expiração**. A foto não vai no push. A denúncia cobre foto e texto |
| Q19 | Tocar no pin abre **card / bottom sheet**, sem tela de detalhe. Mostra foto, frase, descrição, "há X min", distância, criador e marcados, contadores, **Estou indo**, **Cheguei**, **Como chegar** (abre o app de mapas), **Denunciar**. Para o criador: **Renovar +1h** e **Encerrar** |
| Q20 | Só os **contadores** são públicos, mais criador e marcados (nome e foto). O criador vê a lista completa. "Estou indo" **expira em 3 h** |
| Q21 | Sem push a cada reação. Um push agrupado ao criador quando "Cheguei" passa de 0 para 1, e outro ao chegar a 5 |
| Q22 | O pin é **fixo** no ponto de criação. Se a galera se mexer, o criador encerra e cria outro. Sem rastrear pessoas |
| Q23 | Para criar: conta com **24 h ou mais** e perfil básico (nome e foto). Quem teve pin escondido por denúncias **2 vezes em 30 dias** fica **7 dias** sem criar |

## 2. Modelo de dados

### `relampagos/{id}`

| Campo | Tipo | Observação |
|-------|------|------------|
| `criadorId` | string | uid |
| `lat`, `lng` | number | posição do criador na criação |
| `geohash` | string | precisão 6 (~1,2 km), para consulta por área |
| `frase` | string? | até 60 |
| `descricao` | string? | até 200 |
| `fotoUrl` | string? | Storage |
| `marcados` | string[] | uids, até 10, sem repetir, sem o criador |
| `criadoEm` | ISO | |
| `expiraEm` | ISO | `criadoEm + 3 h`, +1 h a cada renovação |
| `renovacoes` | number | máximo 2 |
| `encerradoEm` | ISO? | |
| `qtdIndo`, `qtdCheguei` | number | contadores desnormalizados |
| `denuncias` | number | contador de denunciantes distintos |
| `oculto` | boolean | `true` com 3 denunciantes |
| `pushEnviadoEm` | ISO? | controle do E2 |

Status derivado (nunca gravado), como em `lib/status-role.ts`: `ativo` se `agora < expiraEm`, `!encerradoEm`, `!oculto`; senão `expirado`.

### `relampagosreacoes/{relampagoId}_{uid}`

`{ relampagoId, uid, tipo: "indo" | "cheguei", criadoEm, expiraIndoEm? }`. Um por usuário e relâmpago. "Cheguei" substitui "Estou indo".

### `usuariosposicao/{uid}` (E2)

`{ lat, lng, geohash, atualizadoEm }`. Sem histórico. Apagado ao excluir a conta.

## 3. API

| Rota | Quem | Regras |
|------|------|--------|
| `POST /relampagos` | logado, mapa liberado | Valida GPS (≤ 80 m), conta ≥ 24 h e perfil básico, sem castigo ativo, **nenhum ativo** do usuário, **máx. 3 nas últimas 24 h**. Cria, notifica marcados, grava `geohash` |
| `POST /relampagos/:id/foto` | criador | URL assinada do Storage; imagem até ~1 MB, tipos jpeg/webp |
| `POST /relampagos/:id/reacao` | logado | `tipo: indo \| cheguei`. `cheguei` exige GPS a ≤ 200 m. Não vale em pin expirado, oculto ou do próprio criador |
| `DELETE /relampagos/:id/reacao` | logado | Remove a reação própria |
| `POST /relampagos/:id/renovar` | criador | +1 h, máx. 2 renovações, só se ativo |
| `POST /relampagos/:id/encerrar` | criador | Idempotente |
| `DELETE /relampagos/:id/marcacao` | marcado | "Não estou aqui": sai de `marcados` |
| `POST /denuncias` (existente) | logado | Novo alvo `relampago`, resolvendo o acusado em `resolverAcusadoId`. Com 3 denunciantes distintos, `oculto = true` |
| `GET /mapa` (existente) | mapa liberado | Passa a devolver `relampagos[]` ativos no raio, com cache de 15 s. Filtra criador bloqueado ou que bloqueou. Não aplica o filtro de tipo |

Todas atrás de `rateLimitAutenticado`. Mensagens de erro em português, no padrão das rotas existentes.

## 4. Front

- `src/app/(app)/mapa/components/`: `BotaoRelampago`, `SheetCriarRelampago`, `CardRelampago`, `PinRelampago` (variante pulsando), interruptor "⚡ Relâmpago" em `BarraFiltrosMapa.tsx`.
- Hooks: `useRelampagos` (polling 30 s), `useCriarRelampago` (GPS, foto, marcados).
- Câmera e galeria: plugin de câmera já usado no app (`@capacitor/camera`), com compressão no aparelho antes do envio.
- Marcar amigos: seletor reaproveitando a lista de seguidos/amigos.
- Configurações: interruptor "Avisar rolê relâmpago perto de mim" (E2), ligado por padrão.
- Sem permissão de GPS: o botão "⚡" abre o aviso e a opção de abrir os ajustes.

## 5. E2 — Push de proximidade

1. Ao abrir o app ou o Mapa, grava `usuariosposicao/{uid}` (limite de 1 a cada 15 min).
2. `POST /relampagos` dispara uma tarefa que consulta `usuariosposicao` pelos geohashes vizinhos, filtra por 5 km (haversine), posição de até 6 h, aviso ligado, sem bloqueio, fora de 23h–6h, abaixo de 2 pushes no dia.
3. Envia o push em lotes, grava `pushEnviadoEm` e o contador diário por usuário.
4. Atrás de `config/relampago.pushProximidade`.

## 6. Privacidade e segurança

- O pin mostra a posição do criador na hora de criar. A sheet avisa isso antes de publicar.
- Posição de usuários (E2) sem histórico, apagada na exclusão da conta. Posições exatas dos relâmpagos apagadas em até 7 dias, e a foto em até 24 h após expirar. Fica só o necessário para moderação.
- Bloqueio respeitado no mapa, em marcação e em reações.
- Denúncia com auto-ocultação (Q9) e castigo de 7 dias (Q23). A moderação continua humana, como na SPEC 069.

## 7. Limpeza

Tarefa agendada (a cada hora) que: marca como expirados, apaga fotos de relâmpagos com mais de 24 h de expirados, apaga documentos e reações com mais de 7 dias, e apaga `usuariosposicao` mais velha que 7 dias.

## 8. Critérios de teste

**E1**
1. Criar com GPS bom publica o pin, e ele aparece no Mapa de outro usuário no raio em até ~45 s (cache 15 s + polling 30 s).
2. GPS impreciso (> 80 m) ou negado não publica e mostra o erro.
3. O segundo relâmpago com o primeiro ativo e o quarto no dia são recusados.
4. Conta com menos de 24 h ou sem foto/nome é recusada.
5. Foto (câmera e galeria) e descrição são opcionais e aparecem no card. A foto some até 24 h depois da expiração.
6. Marcar amigo notifica e conta como "Cheguei". "Não estou aqui" remove. Não amigo e bloqueado são recusados.
7. "Estou indo" soma e expira em 3 h. "Cheguei" a mais de 200 m é recusado.
8. Renovar +1h funciona 2 vezes. A terceira é recusada. Encerrar remove do mapa.
9. 3 denúncias de pessoas diferentes ocultam o pin. A segunda ocultação em 30 dias bloqueia a criação por 7 dias.
10. O pin aparece em qualquer chip de tipo, o interruptor o liga e desliga, e o raio é respeitado.
11. Criador bloqueado não aparece.
12. Testar no celular real (skill `testar-celular`): câmera, galeria, GPS, segundo plano e voltar para o app.

**E2**
13. Quem está a até 5 km com posição de até 6 h e aviso ligado recebe o push. Quem está a mais de 5 km, sem posição recente, com aviso desligado ou entre 23h e 6h, não recebe.
14. O terceiro push do dia não sai. O mesmo criador não repete.
15. Com a flag desligada, nenhum push sai.

## 9. Fora da v1

Pin que segue o criador, chat ou comentários, push por clique de reação, categorias, relâmpago de motoclube, histórico visível de relâmpagos, conversão em rolê completo, websocket em tempo real, e push para amigos fora dos 5 km.
