# SPEC 077 — Trecho A→B com ranking por tempo

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-03
> **Origem:** “ponto a ponto” no mapa, com placar por tempo, como extensão dos pinos de velocidade
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — catálogo e placar em `/conquistas`; concessão no `POST /telemetria` que já existe
> **Coleções:** `conquistas` ganha `tipo` e o ponto B. `usersconquista` ganha o tempo. `rolestelemetria.medalhas` ganha o tempo e o ponto B. Nenhuma coleção nova
> **Depende de:** SPEC 056 (conquista, passagem, concessão, amostras), SPEC 058 (medalha no mapa, placar da roda), SPEC 053 (seguir)
> **QA:** IDs **TR1**–**TR7**, um PR por ID

O pino continua sendo o que é: um círculo, e o placar de quem passou mais rápido. A conquista ganha um segundo tipo, o **trecho**, com dois círculos, A e B. Quem grava o rolê e vai de A até B carimba o trecho, e o placar compara o **tempo** entre os dois.

---

## 1. Objetivo

O administrador marca no mapa um trecho conhecido, como a subida de uma serra, com o círculo A no começo e o B no fim. O piloto que grava o rolê e cruza A e depois B ganha o carimbo do trecho, com o tempo que levou. O placar é o mesmo da SPEC 058, a roda de quem ele segue, ordenado pelo menor tempo.

| ID | Entrega | Camada |
|----|---------|--------|
| **TR1** | `tipo` na conquista, ponto B, validação, catálogo com compatibilidade de versão | Back |
| **TR2** | Cadastro de trecho na tela do admin | Front |
| **TR3** | Regra do trecho: saída de A, entrada em B, tempo, plausibilidade | Back (lib pura) |
| **TR4** | Concessão e medalha do trecho no `POST /telemetria` | Back |
| **TR5** | Cache do catálogo e amostra do trecho no `stop()` nativo | Front + adapter nativo |
| **TR6** | Placar por tempo em `GET /conquistas/:id/ranking`, `/minhas` e perfil | Back |
| **TR7** | Ranking com filtro, placar em tempo, medalha no mapa, folha, toast e faixa do perfil | Front |

Fases de entrega:

1. **Modelo e admin:** TR1 e TR2.
2. **Medição e concessão:** TR3, TR4 e TR5.
3. **Placar e telas:** TR6 e TR7.

---

## 2. Recorte

### 2.1 O que entra

- `conquistas.tipo`: `"pino"` (o de hoje) ou `"trecho"`. Doc sem o campo lê como `"pino"`. Não há migração.
- O trecho tem A (`lat`, `lng`), B (`latFim`, `lngFim`), um raio que vale para os dois e uma duração máxima.
- Só o administrador cadastra, pela mesma tela **Cadastrar Conquistas**.
- Conta só A→B. Passar por B e depois por A não carimba.
- O tempo vai do último ponto dentro de A até o primeiro ponto dentro de B, na mesma gravação. São segundos inteiros, sem interpolação.
- O carimbo guarda o melhor tempo de todos os passeios. A medalha do passeio guarda o tempo daquele passeio.
- O placar é o da SPEC 058: o token mais até 100 seguidos, ordenado pelo menor tempo.
- No mapa do passeio, os dois círculos aparecem ligados por uma linha tracejada, e a medalha fica em B.
- A tela `/ranking` lista pinos e trechos juntos, com chips **Todos**, **Pinos** e **Trechos**.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Ranking de tempo para pinos ou de velocidade para trechos | Cada tipo tem um critério. O trecho mostra a velocidade média só como dado secundário |
| Conferir o caminho entre A e B, ou pontos intermediários | O placar é da roda de quem eu sigo. Atalho fica para uma spec futura, se virar problema |
| Exigir GPS contínuo entre A e B | Túnel e serra sem sinal são normais num trecho longo. A regra do buraco de 10 s continua só dentro do círculo |
| Trecho ao vivo no comboio | O servidor não guarda pontos brutos. A medição é a do passeio salvo |
| Trecho pela PWA | O adapter web não grava, como na SPEC 056 |
| Reprocessar passeio antigo | Como os pinos. Só passeio gravado depois de o trecho existir e o app atualizar |
| Usuário criar trecho | Só administrador, como os pinos |
| Rota por ruas entre A e B no mapa | A linha tracejada só liga os círculos. Não é o caminho |
| Mudar o `tipo` de uma conquista já criada | Carimbos de velocidade e de tempo não se convertem |
| Raio diferente em A e em B | Um raio para os dois simplifica o cadastro e a comparação |

### 2.3 O que continua da SPEC 056 e da SPEC 058

| Regra | Vale para o trecho |
|-------|--------------------|
| Prova é a sessão nativa e o `POST /telemetria` | Sim |
| O servidor refaz a conta, o número do aparelho não vai no body | Sim. O aparelho só escolhe os pontos |
| Passeio privado carimba | Sim |
| Arquivar para de conceder e não apaga carimbo | Sim |
| Mover A, B ou o raio não revê carimbos | Sim |
| Nome único normalizado, entre pinos e trechos | Sim, um espaço de nomes só |
| Ponto no Sul (`pontoEstaNoSul`) | A e B |
| O número de outro piloto só sai no placar da roda | O tempo segue a mesma regra da velocidade |
| Falha da concessão não derruba o 201 do passeio | Sim |
| Body malformado em `amostras` é ignorado | Sim, inclusive o formato novo |
| Cliente Firestore deny-all | Sim |

### 2.4 Decisões travadas

| Decisão | Escolha |
|---------|---------|
| Onde A mora | Em `lat` e `lng`, os campos que já existem. Leitores antigos veem A como o pino |
| Onde B mora | `latFim`, `lngFim`, só no trecho |
| Raio | O mesmo `raioMetros` (150..2000, passo 50, default 500) para A e para B |
| Distância entre A e B | Os centros a mais de `2 × raioMetros`. Os círculos não se tocam |
| Duração máxima | `duracaoMaxSegundos`, de 60 a 21.600 (6 h). Default 7.200 (2 h) |
| Sentido | Só A→B |
| Início do tempo | `t` do último ponto dentro de A antes do primeiro ponto dentro de B |
| Fim do tempo | `t` do primeiro ponto dentro de B depois daquele ponto de A |
| Unidade | Segundos inteiros, `Math.round((fim − inicio) / 1000)` |
| Mínimo | 1 s. Abaixo disso a passagem é descartada |
| Plausibilidade | A distância mínima possível, `haversine(A, B) − 2 × raio`, dividida pelo tempo, não passa de **350 km/h**, o teto da telemetria |
| Continuidade entre A e B | Não exigida |
| Várias passagens no mesmo passeio | Vale a de menor tempo |
| De novo, em outro passeio | Atualiza o carimbo se o tempo for **menor**. Igual ou maior: `passagem`, não escreve |
| Velocidade média | `distanciaKm` do traçado salvo entre o vértice mais perto da saída de A e o mais perto da entrada em B, dividida pelo tempo, com uma casa. Só exibição, não critério |
| Empate no placar | `recordeEm` mais antigo, depois `uid` crescente |
| Cota de amostras | Trechos têm cota própria de **6**, separada dos 6 pinos |
| Cota de medalhas | Até 6 de pino mais 6 de trecho por passeio |
| App antigo | Não recebe trechos no catálogo (seção 5.1). Não envia amostra de trecho. Não quebra |

---

## 3. Dados

### 3.1 `conquistas`

```
{
  id, nome, lat, lng, raioMetros, ativa, criadorId, createdAt, updatedAt,   // SPEC 056
  tipo?: "pino" | "trecho",          // ausente = "pino"
  latFim?: number,                   // só trecho, obrigatório nele
  lngFim?: number,                   // só trecho, obrigatório nele
  duracaoMaxSegundos?: number        // só trecho, 60..21600, default 7200
}
```

No pino, `latFim`, `lngFim` e `duracaoMaxSegundos` não existem. O `POST` de pino que os envie responde 400.

`tipo` só é aceito no `POST`. O `PATCH` que envie `tipo` diferente do gravado responde 400 com `Não dá para mudar o tipo da conquista`.

### 3.2 `usersconquista`

Mesmo id `{usuarioId}_{conquistaId}`, mesmo doc por par.

```
{
  id, usuarioId, conquistaId, telemetriaId, primeiraVezEm, recordeEm, createdAt, updatedAt,   // SPEC 056
  velocidadeMaxKmh?: number,      // só pino (obrigatório nele, como hoje)
  tempoSegundos?: number,         // só trecho: o melhor tempo
  velocidadeMediaKmh?: number     // só trecho: a média da passagem do recorde
}
```

`registrarPassagem` ganha uma variante por tempo, na mesma transação:

| Situação | Novidade | Escrita |
|----------|----------|---------|
| Sem doc | `primeira` | Cria com `tempoSegundos` e `velocidadeMediaKmh` |
| Doc e tempo menor | `recorde` | Atualiza tempo, média, `telemetriaId`, `recordeEm` |
| Doc e tempo igual ou maior | `passagem` | Não escreve |

### 3.3 `rolestelemetria.medalhas`

O item da SPEC 058 §3.1 ganha campos opcionais:

```
{
  conquistaId, nome, lat, lng, novidade,     // SPEC 058
  velocidadeMaxKmh?: number,                 // só pino
  tipo?: "trecho",                           // ausente = pino
  latFim?: number, lngFim?: number,          // só trecho: B congelado na hora do POST
  raioMetros?: number,                       // só trecho: para desenhar os círculos
  tempoSegundos?: number,                    // só trecho: o tempo deste passeio
  velocidadeMediaKmh?: number                // só trecho
}
```

No máximo 12 itens: 6 de pino e 6 de trecho. A e B ficam congelados como na SPEC 058. Mover o trecho depois não muda a medalha.

### 3.4 Índices

Nenhum novo. O placar continua lendo por id.

---

## 4. Regra do trecho

TR3. Lib pura, `functions/src/lib/passagem-trecho.ts`, ao lado de `passagem-conquista.ts`. Sem Firestore. Reaproveita `tracadoPassaPelaArea`, `distanciaAoPinoM` e `haversineKm`, exportados da lib do pino. Não duplicar.

Entrada:

```
{
  tracado: string,
  iniciadoEmMs: number,
  encerradoEmMs: number,
  trechos: { id, lat, lng, latFim, lngFim, raioMetros, duracaoMaxSegundos }[],
  amostras: { conquistaId: string, pontosA: PontoGps[], pontosB: PontoGps[] }[]
}
```

Para cada trecho ativo citado numa amostra:

1. Descartar a amostra se o id não está entre os trechos recebidos.
2. Decodificar `tracado`. Sem pelo menos dois vértices, nada sai.
3. O traçado passa pela área de A **e** pela área de B, com a margem de 80 m da SPEC 056 §4.3. Senão, descarta.
4. Em `pontosA`, ficar com os pontos a `≤ raioMetros` de A e com `t` dentro da janela da sessão (±120 s), a mesma do pino. O mesmo em `pontosB` em relação a B.
5. `saida` = maior `t` em `pontosA`. `entrada` = menor `t` em `pontosB` que seja maior que `saida`. Sem `entrada`, descarta.
6. `tempoSegundos = round((entrada − saida) / 1000)`. Descarta se `< 1` ou `> duracaoMaxSegundos`.
7. Plausibilidade: `max(0, haversineKm(A, B) − 2 × raioMetros / 1000) / (tempoSegundos / 3600) ≤ 350`. Senão, descarta.
8. Velocidade média: no traçado decodificado, o vértice mais perto do ponto de `saida` e o mais perto do ponto de `entrada`. Some as distâncias haversine entre eles, na ordem do polyline. Se o índice de B vier antes do de A, ou se a soma for 0, a média sai como `null`. A medalha e o carimbo concedem assim mesmo.

Saída: `{ conquistaId, tempoSegundos, velocidadeMediaKmh: number | null }[]`. A lib não lê recorde e não escreve no banco.

A ordem A antes de B é provada pelo `t` dos pontos. O polyline salvo não tem tempo. Ele só confirma que a rota passou pelas duas áreas.

### 4.1 Lib do aparelho

TR5. `src/lib/telemetria/amostras-trecho.ts`, irmã de `amostras-conquista.ts`. Só **escolhe** pontos e não concede.

Para cada trecho do cache:

1. Usar o mesmo filtro de `accuracy ≤ 100 m`.
2. Achar as sequências dentro de A e dentro de B com `sequenciasDentro`, reaproveitado (exportar se preciso).
3. Para cada sequência de B, o par é a última sequência de A que termina antes do início dela.
4. O tempo do par é `inicioB − fimA`. Ficam só os pares com tempo `≥ 1 s` e `≤ duracaoMaxSegundos`. Vence o par de menor tempo.
5. `pontosA` são os **últimos 20** pontos daquela sequência de A. `pontosB` são os **primeiros 20** da sequência de B.
6. Ficam no máximo 6 trechos, os de menor tempo.

O body leva o campo novo `amostrasTrecho`, separado de `amostras`:

```
amostrasTrecho?: { conquistaId: string, pontosA: PontoGps[], pontosB: PontoGps[] }[]
```

O parser do servidor, `parseAmostrasTrecho`, segue o estilo de `parseAmostrasConquista`:
- corta em 6 amostras e 20 pontos por lado;
- descarta o que não tem tipo válido;
- nunca recusa o passeio.

Um campo separado é melhor que estender `amostras`, porque o app antigo e o parser antigo não mudam.

---

## 5. API

### 5.1 Catálogo `GET /conquistas`

O app antigo valida o item com `id`, `nome`, `lat`, `lng` e `raioMetros`. Se recebesse um trecho, trataria A como pino. Por isso:

- `GET /conquistas` sem parâmetro continua devolvendo **só pinos**, no formato de hoje.
- `GET /conquistas?tipos=pino,trecho` devolve os dois. O trecho vem com `tipo`, `latFim`, `lngFim` e `duracaoMaxSegundos`. O pino vem com `tipo: "pino"`.

O app novo sempre chama com `tipos=pino,trecho`. Tipo desconhecido no parâmetro é ignorado.

Se uma amostra de pino (`amostras`) citar o id de um trecho, ela é descartada. Na concessão de pino só entram `ativas` de tipo pino.

### 5.2 Admin

- `GET /conquistas/admin` devolve todos, com `tipo` sempre preenchido.
- `POST /conquistas` aceita `tipo`. Para trecho, `latFim`, `lngFim` e `duracaoMaxSegundos` (opcional, default 7.200).
- `PATCH /conquistas/:id` aceita mudar A, B, raio, duração, nome e `ativa`. Não aceita mudar `tipo`.

A validação fica em `validar-conquista.ts`. Mensagens de erro (400):

| Regra | Mensagem |
|-------|----------|
| B fora do Sul | `Só cadastramos pontos em SC, PR e RS` (a mesma do pino) |
| Centros a `≤ 2 × raio` | `A e B estão perto demais para este raio` |
| Duração fora de 60..21.600 | `A duração máxima vai de 1 minuto a 6 horas` |
| Campos de trecho num pino | `Pino não tem ponto B` |
| Mudar o tipo | `Não dá para mudar o tipo da conquista` |

### 5.3 `POST /telemetria`

TR4. Depois da concessão de pinos da SPEC 056/058, a rota roda a concessão de trechos com `amostrasTrecho`.

`concederConquistas` separa as ativas por tipo:
- os pinos seguem como hoje;
- os trechos passam por `avaliarTrechos` e `registrarPassagemTempo`.

As medalhas dos dois tipos entram no mesmo update de `medalhas`.

O 201 continua com `conquistas` só para `primeira` e `recorde`. O item de trecho em `conquistas` leva `tipo: "trecho"` e `tempoSegundos`, para o toast.

Falha na concessão de trecho não desfaz a de pino, e vice-versa. Cada uma tem o seu `try`, e o log diz `Trecho`.

### 5.4 Leitura

- `GET /telemetria/:id`: o dono recebe `tempoSegundos` e `velocidadeMediaKmh` na medalha de trecho. Os outros recebem a medalha sem esses dois campos, como a velocidade do pino na SPEC 058 §5.2.
- `GET /perfil`: o item de trecho traz `tipo: "trecho"` e `tempoSegundos`.
- `GET /usuarios/:uid`: traz o nome e `tipo`. Nunca traz tempo nem velocidade.
- `GET /conquistas/minhas`: ganha `tipo` em cada item, para o chip da tela de ranking.

### 5.5 Placar `GET /conquistas/:id/ranking`

TR6. A montagem da SPEC 058 §7.1 se mantém: roda, teto, `getAll`, quem não tem carimbo sai, o token sem carimbo é a última linha.

A resposta ganha campos:

```
{
  conquista: { id, nome, tipo: "pino" | "trecho" },
  teto: 100,
  itens: {
    posicao, uid, apelido, fotoUrl, eu,
    velocidadeMaxKmh: number | null,     // pino; null no trecho
    tempoSegundos?: number | null,        // trecho
    velocidadeMediaKmh?: number | null    // trecho
  }[]
}
```

A ordenação do trecho em `montarRanking` é `tempoSegundos` asc, depois `recordeEm` asc, depois `uid` asc. O pino continua como está. A lib recebe o critério pelo tipo e não duplica a lógica de roda, posição e linha do token.

---

## 6. Telas

### 6.1 Admin

TR2. O `FormularioConquista` ganha no topo um seletor segmentado, **Pino** ou **Trecho**. Ele só aparece na criação. Na edição, o tipo aparece como rótulo e não muda.

Trecho:
- O mapa mostra dois marcadores, A em azul e B em laranja, as mesmas cores do `MapaPontosAB`, cada um com o seu círculo e uma linha tracejada entre eles.
- Um toque no mapa move o ponto selecionado. Dois botões, **Ponto A** e **Ponto B**, escolhem qual ponto se move. O `MapaSelecaoLocalClient` hoje é de um ponto; a extensão pode ser um componente irmão.
- O `ControleRaio` muda os dois círculos.
- O campo **Duração máxima** é em minutos (1 a 360), com o default de 120.
- O erro de proximidade aparece embaixo do mapa, com o texto da seção 5.2.

A lista do admin mostra o ícone do tipo em cada item.

### 6.2 Ranking

TR7.

`/ranking`:
- Chips **Todos**, **Pinos** e **Trechos** acima da lista. O default é **Todos**. O chip escolhido é lembrado só na sessão.
- Cada linha tem um ícone (`military_tech` no pino e `flag` no trecho) e uma linha curta com o critério: “Pino · mais rápido” ou “Trecho · menor tempo”.
- A lista tem duas seções:
  - **Onde você já passou**: os carimbos de `/conquistas/minhas`.
  - **Para fazer**: o resto do catálogo ativo (`GET /conquistas?tipos=pino,trecho`), com o ícone apagado e a dica “Grave o rolê pelo app e passe por eles para entrar no ranking”.
- O admin vê o catálogo inteiro, arquivados inclusive, nas mesmas duas seções.
- Vazio de um filtro: “Nenhum pino ainda” ou “Nenhum trecho ainda”.

`/ranking/[id]` de trecho:
- O cabeçalho mostra o nome e o subtítulo **A → B**.
- Cada linha mostra o tempo, com a velocidade média em texto secundário menor (`62 km/h média`). Sem média, só o tempo.
- O token sem carimbo vê **Você ainda não fez este trecho**.
- Sem ninguém da roda: **Ninguém que você segue fez este trecho**.

Formato do tempo, numa função única em `src/lib/conquistas.ts`:
- abaixo de 1 hora, `m:ss` (`4:32`);
- a partir de 1 hora, `h:mm:ss` (`1:04:32`).

### 6.3 Mapa do passeio e folha

`MapaPontosAB`, medalha de trecho:
- O caminho real do piloto já está desenhado pelo traçado. Por isso o trecho não ganha linha reta tracejada nem círculo, porque eles competiriam com o caminho de verdade.
- Um marcador `play_arrow` em A, nome acessível `Início do trecho {nome}`.
- Um marcador `flag` em B, nome acessível `Trecho {nome}`. É a medalha.
- Os dois usam a cor da novidade da SPEC 058 §6, e o toque em qualquer um abre a folha.
- A lista de nomes abaixo do mapa inclui o trecho, com o ícone `flag`.

`raioMetros` continua gravado na medalha, para um desenho futuro dos círculos.

A folha (`FolhaMedalha`) do trecho:
- O título é o nome. A linha da novidade é **Primeira vez**, **Recorde** ou **Passagem**.
- O dono vê o tempo daquele passeio e a média, quando houver. Os outros não veem números.
- **Ver ranking** abre `/ranking/[conquistaId]`.

### 6.4 Toast e perfil

`ToastConquista`:
- Na primeira vez: **Primeira vez no trecho {nome}: 4:32**.
- No recorde: **Novo recorde no trecho {nome}: 4:32**.

`FaixaConquistas`:
- No próprio perfil, o chip do trecho mostra o melhor tempo.
- No perfil de outro piloto, só o nome, como o pino.

---

## 7. Cache no aparelho

TR5.

- `atualizarCacheConquistas` chama `GET /conquistas?tipos=pino,trecho`.
- `itemValido` e `limpar` aceitam `tipo`, `latFim`, `lngFim` e `duracaoMaxSegundos`. Trecho sem `latFim` ou sem `lngFim` é descartado.
- Cache gravado por uma versão antiga, sem `tipo`, lê como pino. A próxima atualização com rede corrige.
- `montarAmostrasConquista` recebe só os pinos. `montarAmostrasTrecho` recebe só os trechos.
- `montarDados` em `telemetria-gps.native.ts` põe as duas listas no body.
- O resumo pendente offline (SPEC 043) guarda `amostrasTrecho` junto de `amostras`, para o envio depois.

---

## 8. Critérios de aceite

### TR1 — modelo e catálogo

- [ ] `POST` de trecho com A e B no Sul, centros a mais de 2× o raio e duração default grava `tipo: "trecho"` e `duracaoMaxSegundos: 7200`.
- [ ] Centros a `≤ 2 × raio`: 400 com a mensagem da seção 5.2.
- [ ] B fora do Sul: 400.
- [ ] `PATCH` que muda `tipo`: 400. `PATCH` que move B grava e não altera carimbos.
- [ ] Pino com `latFim`: 400.
- [ ] Doc antigo sem `tipo` sai como `"pino"` no admin.
- [ ] `GET /conquistas` sem parâmetro não traz trecho e mantém o formato de hoje.
- [ ] `GET /conquistas?tipos=pino,trecho` traz os dois, com os campos do trecho.
- [ ] Nome igual entre um pino e um trecho: 409.

### TR2 — admin

- [ ] A criação mostra **Pino** e **Trecho**. A edição mostra o tipo fixo.
- [ ] No trecho, **Ponto A** e **Ponto B** escolhem o marcador que se move, e o raio muda os dois círculos.
- [ ] O erro de proximidade aparece antes do envio.
- [ ] 390 px: o mapa, os botões e o campo de duração cabem sem rolagem lateral.

### TR3 — regra

- [ ] A às 10:00:00 e B às 10:04:32: `tempoSegundos: 272`.
- [ ] Pontos de B antes dos de A (sentido B→A): nada sai.
- [ ] Duas passagens no mesmo passeio: sai a de menor tempo.
- [ ] Tempo acima de `duracaoMaxSegundos`: nada sai.
- [ ] Velocidade mínima implícita acima de 350 km/h: nada sai.
- [ ] Traçado que não passa por B (com a margem de 80 m): nada sai.
- [ ] Buraco de 5 minutos de GPS entre A e B: ainda concede.
- [ ] Pontos fora da janela ±120 s da sessão são ignorados.
- [ ] A média sai do traçado entre os vértices mais próximos. Com o índice invertido, sai `null` e o trecho concede.

### TR4 — concessão

- [ ] A primeira passagem cria o carimbo com `tempoSegundos`, e a medalha sai com `novidade: "primeira"`.
- [ ] Tempo menor: `recorde`, e o carimbo é atualizado.
- [ ] Tempo igual ou maior: `passagem`, sem escrita no carimbo.
- [ ] Passeio com 6 pinos e 2 trechos: as 8 medalhas são gravadas.
- [ ] Amostra de pino com o id de um trecho é ignorada.
- [ ] `amostrasTrecho` malformado: o 201 continua e os pinos concedem normalmente.
- [ ] Exceção forçada na concessão de trecho não desfaz o carimbo de pino do mesmo passeio.
- [ ] O 201 traz o trecho em `conquistas` com `tempoSegundos` só para `primeira` e `recorde`.

### TR5 — aparelho

- [ ] Um buffer com passagem A→B gera `amostrasTrecho` com no máximo 20 pontos de cada lado.
- [ ] Com duas passagens, vai o par de menor tempo.
- [ ] Ponto com `accuracy` acima de 100 m não entra.
- [ ] Com 8 trechos passados, vão os 6 de menor tempo, e os 6 pinos continuam com a cota deles.
- [ ] Cache antigo sem `tipo` não gera amostra de trecho.
- [ ] Resumo salvo offline e enviado depois leva `amostrasTrecho`.

### TR6 — placar e leitura

- [ ] Placar de trecho ordena pelo menor tempo. No empate, `recordeEm` mais antigo vem antes.
- [ ] O placar de pino não muda nada da SPEC 058.
- [ ] O token sem carimbo fica na última linha, com `tempoSegundos: null`.
- [ ] `GET /usuarios/:uid` não traz `tempoSegundos`.
- [ ] `GET /telemetria/:id` alheio traz a medalha de trecho sem tempo e sem média.

### TR7 — telas

- [ ] Os chips filtram a lista. **Trechos** sem itens mostra o vazio.
- [ ] O placar de trecho mostra `4:32` e `1:04:32` no formato da seção 6.2.
- [ ] No mapa do passeio, o trecho mostra o início em A e a bandeira em B. O toque em qualquer um abre a folha com o tempo para o dono.
- [ ] No passeio de outro piloto, a folha do trecho não mostra números.
- [ ] O toast de recorde mostra o tempo.
- [ ] O chip do trecho no próprio perfil mostra o tempo. No perfil de outra pessoa, só o nome.
- [ ] 390 px: a linha do placar com tempo e média não estoura a largura.

---

## 9. Ordem

TR1 → TR2.

TR3 pode andar junto de TR1. TR4 depende de TR1 e TR3. TR5 depende de TR1 (catálogo) e do contrato de `amostrasTrecho` da seção 4.1.

TR6 depende de TR4. TR7 depende de TR6, e a parte do mapa e da folha depende de TR4.

Um app instalado antes de TR5 não envia `amostrasTrecho`, e o servidor de TR4 aceita o body sem o campo. O deploy das functions pode ir antes do app.

---

## 10. Arquivos previstos

| Arquivo | Ação |
|---------|------|
| `functions/src/types/conquista.ts` | Alterar — `tipo`, B, duração, tempo no carimbo, na medalha e no placar |
| `functions/src/lib/validar-conquista.ts` | Alterar — regras do trecho |
| `functions/src/routes/conquistas.ts` | Alterar — `?tipos=`, admin com tipo, placar por tempo |
| `functions/src/repositories/interfaces/conquista.repository.ts` | Alterar — `registrarPassagemTempo` |
| `functions/src/repositories/firestore/firestore-conquista.repository.ts` | Alterar — transação por tempo, `tipo` ausente lido como pino |
| `functions/src/lib/passagem-conquista.ts` | Alterar — exportar os utilitários de geometria |
| `functions/src/lib/passagem-trecho.ts` | Novo — regra da seção 4 |
| `functions/src/lib/passagem-trecho.test.ts` | Novo — TR3 |
| `functions/src/lib/role-telemetria.ts` | Alterar — `parseAmostrasTrecho` |
| `functions/src/lib/conquistas.ts` | Alterar — concessão separada por tipo, medalha e perfil |
| `functions/src/lib/ranking-conquista.ts` (+ teste) | Alterar — critério por tipo |
| `functions/src/routes/telemetria.ts` | Alterar — ler `amostrasTrecho`, cortar tempo no detalhe alheio |
| `functions/src/routes/conquistas.test.ts` | Alterar — TR1, TR4, TR6 |
| `src/types/conquista.ts`, `src/types/role-telemetria.ts` | Alterar — espelho dos tipos |
| `src/lib/telemetria/amostras-conquista.ts` | Alterar — exportar `sequenciasDentro` |
| `src/lib/telemetria/amostras-trecho.ts` (+ teste) | Novo — TR5 |
| `src/lib/telemetria/cache-conquistas.ts` | Alterar — `?tipos=`, campos do trecho |
| `src/lib/telemetria/telemetria-gps.native.ts` | Alterar — `amostrasTrecho` no body |
| `src/app/(app)/gravar-role/services/sync-resumo-pendente.ts` | Alterar — guardar `amostrasTrecho` |
| `src/lib/conquistas.ts` | Alterar — `formatarTempoTrecho` |
| `src/app/(app)/conquistas/` | Alterar — seletor de tipo, mapa A/B, duração |
| `src/components/maps/` | Novo — seleção de dois pontos (irmão de `MapaSelecaoLocal`) |
| `src/components/telemetria/MapaPontosAB.tsx` | Alterar — círculos, linha tracejada, medalha em B |
| `src/app/(app)/telemetria/[id]/components/FolhaMedalha.tsx` | Alterar — tempo e média |
| `src/app/(app)/ranking/` | Alterar — chips, ícone por tipo, placar por tempo |
| `src/app/(app)/gravar-role/components/ToastConquista.tsx` | Alterar — texto do trecho |
| `src/app/(app)/perfil/[uid]/components/FaixaConquistas.tsx` | Alterar — tempo no chip do próprio perfil |

A rota não importa Firestore. A regra do trecho e a ordenação do placar ficam em libs puras.

---

## 11. Riscos

| Risco | Tratamento |
|-------|------------|
| App antigo recebe trecho e trata A como pino | O catálogo só manda trecho com `?tipos=`, e a concessão de pino ignora ids de trecho |
| App antigo abre um passeio com medalha de trecho | Ele desenha um pino em A sem número. Aceitável: o toque abre a folha com o nome e o placar. A rota do placar responde ao tipo |
| Raio grande encurta o trecho | Vale igual para todos do mesmo trecho. O admin ajusta o raio |
| Atalho entre A e B | Fora do recorte. A plausibilidade de 350 km/h corta o absurdo |
| Ponto de GPS a cada 2 s | Erro em torno de ±2 s, igual para todos. O placar mostra segundos inteiros |
