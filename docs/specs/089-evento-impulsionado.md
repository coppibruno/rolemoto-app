# SPEC 089 — Evento impulsionado e cupom do evento

> **Status:** Implementada (revisada em 2026-12-16: cupom só informativo, sem vagas); EI7 (celular real) a refazer
> **Autor:** Assistente IA
> **Data:** 2026-12-16
> **Origem:** um parceiro vai inaugurar uma lounge e quer dar **10 energéticos para os 10 primeiros que confirmarem presença pelo app**. O Bruno quer impulsionar o evento: aparecer antes de todos, com destaque, em **Próximos eventos / Eventos perto de você** (Início) e na aba **Eventos** do Explorar, mostrando o cupom exclusivo do app quando o evento é de um local cadastrado com cupom.
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — `eventosRouter` (listagem, detalhe, impulsionamento, cupom do evento), `inscricaoEventoRouter` (garantir/liberar vaga), `ofertaLocalRouter` (balcão)
> **Coleções:** `eventos` (campos novos `impulsionamento` e `cupomEvento`)
> **Depende de:** SPEC 059 (local parceiro, ofertas e balcão), SPEC 080 (organizador), SPEC 085 (cards do Explorar), SPEC 063 (Início)
> **Altera:** SPEC 084 §fora de escopo — o "impulsionamento" daqui é **manual do admin e não pago**; o pago continua fora
> **QA:** IDs **EI1**–**EI7**, um PR por ID

---

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Só o admin impulsiona**, manualmente. Sem pedido do organizador e sem pagamento. O modelo de dados guarda quem impulsionou e o período, para evoluir depois para pedido/pago |
| Q2 | **Região = o raio que o feed já usa (100 km, `RAIO_PERTO_KM`)** a partir do local do evento. Usuário sem localização vê o destaque (como hoje vê a lista sem filtro) |
| Q3 | **Um destaque por região.** O admin não consegue impulsionar um evento a menos de 100 km de outro impulsionado com período sobreposto (409). Se um usuário estiver no raio de dois destaques ativos, aparece o mais próximo |
| Q4 | **Período definido pelo admin** (início e fim). O fim nunca passa do término do evento |
| Q5 | **Card grande no topo**, separado da lista, com capa, selo e o cupom visível. O evento **não se repete** na lista abaixo |
| Q6 | Selo **"Destaque"** (não "Patrocinado", porque não há pagamento) |
| Q7 | **Os N primeiros que confirmarem presença** no evento garantem a vaga do cupom. No local, basta mostrar a tela. Não depende de check-in por GPS |
| Q8 | **"Marcar como usado" fica fora.** Risco aceito: confirmar e não ir, ou contas falsas pegando vaga. O Q19 ameniza |
| Q9 | **Operação do caso concreto:** o admin cadastra a lounge como local, define o parceiro como **dono** (`PUT /locais/:id/dono`) e cria o evento ligado ao local. O dono cadastra a oferta e acompanha o balcão |
| Q10 | **Cupom do evento** = campo do evento que **aponta para uma oferta do local** (título, tipo, valor, regra, código) e tem **vagas** próprias. As ofertas do dia a dia do local não mudam |
| Q11 | Evento com `localId` cujo local tem **oferta vigente**, mas **sem** cupom do evento: card e detalhe mostram "Cupom no local: {título}" como informação, sem vagas |
| Q12 | Após garantir: **"Cupom garantido — você é o nº X de N"**. **Código e regra só aparecem no dia do evento.** Quem não pegou vaga vê **Esgotado**. O card mostra **"Restam X de N"** |
| Q13 | **Desistência devolve a vaga** enquanto o evento não começou. Ninguém é promovido automaticamente: a vaga fica para a próxima confirmação |
| Q14 | Evento com aprovação (`fechado`, `so_membros`, `membros_e_pedidos`): a vaga é garantida **na aprovação**, quando a pessoa vira participante |
| Q15 | **Explorar:** o destaque vai para o topo **só se atender aos filtros ativos e ao raio** (data, tipo, busca). Sempre com o selo |
| Q16 | **Impulsionar** no menu ⋮ do evento, **só admin**. Folha com início e fim e o botão **Encerrar destaque** |
| Q17 | Seção **Cupom do evento** no formulário de criar/editar evento. Aparece só se o local escolhido tem oferta ativa **e** quem edita é **admin ou dono desse local**. Escolhe a oferta e as vagas (1–999) |
| Q18 | O cupom do evento **vale da abertura ao fim do evento**, ignorando os dias e horários da oferta |
| Q19 | O **balcão do local** ganha, por evento, a lista de quem garantiu vaga: posição, nome e moto |
| Q20 | Só evento **sem sigilo** pode ser impulsionado. Só evento **sem série semanal** pode ter cupom do evento. Evento cancelado ou encerrado sai do destaque sozinho |
| Q21 | Teste no **celular real** (skill `testar-celular`) antes de dar como pronto. Sobe para a main só quando o Bruno pedir |

---

## 2. Recorte

### 2.1 O que entra

- Impulsionamento manual do admin, com período e trava de um por região.
- Card de destaque no topo de **Eventos perto de você / Próximos eventos** (Início) e da aba **Eventos** do Explorar.
- Cupom do evento com N vagas, garantidas pela confirmação de presença, liberadas na desistência.
- Exibição da oferta vigente do local em eventos sem cupom do evento.
- Lista de vagas garantidas no balcão do local.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Impulsionamento pago ou pedido pelo organizador | Q1 |
| Mais de um destaque por região / carrossel de destaques | Q3 |
| Push avisando do destaque ou da vaga | Q21 da rodada (fora da v1) |
| Métricas de visualização e clique do destaque | Fora da v1 |
| Fila de espera de vagas | Q13 |
| Marcar cupom como usado, QR no balcão | Q8 |
| Check-in por GPS para pegar o cupom | Q7 |
| Cupom do evento em série semanal | Q20 |

---

## 3. Dados

### 3.1 `eventos` — campos novos

```ts
impulsionamento: {
  inicio: Timestamp;
  fim: Timestamp;        // ≤ término do evento
  porUid: string;        // admin que impulsionou
  atualizadoEm: Timestamp;
} | null;                // ausente = null

cupomEvento: {
  ofertaId: string;      // oferta de `locais/{localId}/ofertas` (SPEC 059)
  vagas: number;         // 1..999
  ocupadas: number;      // contador mantido em transação (§4.3)
} | null;
```

Docs antigos não mudam. O campo `impulsionamento` **nunca** sai para o cliente comum; ele vê só `destaque` (§5.1).

### 3.2 `eventoscupomvaga` (nova)

Doc id `{eventoId}_{usuarioId}`:

```ts
{
  eventoId: string;
  usuarioId: string;
  localId: string;
  posicao: number;       // 1..vagas, menor número livre no momento da garantia
  createdAt: Timestamp;
}
```

Índice: `eventoId asc, posicao asc`.

### 3.3 Índice de impulsionamento

Consulta dos destaques ativos: `eventos where impulsionamento.fim >= agora`. Poucos documentos. O filtro de início, cancelamento, sigilo e distância é feito em memória.

---

## 4. Lib pura (EI1)

`functions/src/lib/evento-impulsionado.ts`

- `impulsionamentoAtivo(evento, agora)` → `true` se `impulsionamento` existe, `inicio ≤ agora < fim`, o evento não está cancelado, não terminou e não tem sigilo.
- `escolherDestaque(eventosAtivos, ponto | null)` → com ponto: o ativo mais próximo dentro de `RAIO_PERTO_KM`, ou `null`. Sem ponto: o ativo com `inicio` mais antigo.
- `conflitoRegiao(novo, outrosAtivos)` → o primeiro outro evento impulsionado a menos de `RAIO_PERTO_KM` do novo e com período sobreposto, ou `null`.
- `validarImpulsionamento({inicio, fim}, evento)` → erros: fim ≤ início, fim > término do evento, evento cancelado/encerrado, evento com sigilo.

`functions/src/lib/cupom-evento.ts`

- `validarCupomEvento({ofertaId, vagas}, evento, oferta, editor)` → erros: editor não é admin nem dono do `localId`, oferta de outro local ou inativa, vagas fora de 1..999, evento com `serieId`, vagas < `ocupadas`.
- `menorPosicaoLivre(posicoesOcupadas, vagas)` → número ou `null` (esgotado).
- `codigoVisivel(evento, agora)` → `true` do início do **dia** da abertura (fuso São Paulo) até o fim do evento.
- `cupomValendo(evento, agora)` → `true` da abertura ao fim (Q18). Só exibição; o código é o da oferta.

Testes unitários cobrem todas as bordas acima.

---

## 5. API

### 5.1 `GET /eventos` (EI2 — altera listagem)

- Busca os impulsionados ativos (§3.3), aplica `impulsionamentoAtivo` e `escolherDestaque(ponto da query)`.
- O destaque precisa **passar pelos mesmos filtros** da listagem (`raioKm`, `q`, `quando`/`data`, tipo, bloqueados, sigilo). Se não passar, não há destaque (Q15).
- Resposta: o evento escolhido vem **primeiro** com `destaque: true`. Ele **não se repete** mais abaixo. Os demais vêm com `destaque: false`, na ordem atual.
- Cada item ganha `cupom` (§5.3, versão resumida: título, `restantes`, `vagas`, `esgotado`) ou `ofertaLocal` (`OfertaVigenteResumo` do local, Q11). Nunca os dois.

### 5.2 `PUT /eventos/:id/impulsionamento` e `DELETE` (EI3)

- `exigirAdmin`.
- PUT body `{inicio, fim}` (ISO). Roda `validarImpulsionamento` e `conflitoRegiao` contra os outros ativos. 409 com o título do evento em conflito.
- PUT grava `impulsionamento` com `porUid`. DELETE grava `null`.
- `GET /eventos/:id` devolve `impulsionamento` completo **só para admin**, para preencher a folha.

### 5.3 Cupom do evento no evento (EI4)

- `POST /eventos` e `PATCH /eventos/:id` aceitam `cupomEvento: {ofertaId, vagas} | null` e rodam `validarCupomEvento`.
- Trocar `localId` ou remover o cupom com `ocupadas > 0` → 409 "Já tem gente com vaga garantida".
- `GET /eventos/:id` devolve:

```ts
cupom: {
  titulo: string; tipo: "preco" | "percentual" | "brinde"; valor: number | null;
  vagas: number; restantes: number; esgotado: boolean;
  minhaVaga: { posicao: number } | null;
  codigo: string | null;   // só se minhaVaga e codigoVisivel
  regra: string | null;    // idem
  valeDe: string; valeAte: string; // abertura e fim do evento
} | null;
ofertaLocal: OfertaVigenteResumo | null; // só quando cupom = null
```

### 5.4 Garantir e liberar vaga (EI5)

`tentarGarantirVaga(eventoId, usuarioId)`, em **transação**:

1. Lê o evento. Sem `cupomEvento`, evento já iniciado ou vaga já existente → sai sem erro.
2. Lê as vagas do evento em `eventoscupomvaga` e calcula `menorPosicaoLivre`. `null` → sai (esgotado).
3. Cria o doc de vaga e incrementa `cupomEvento.ocupadas`.

`liberarVaga(eventoId, usuarioId)`, em transação: só se o evento ainda não começou. Apaga o doc e decrementa `ocupadas`.

Ganchos:

- `POST /eventos/:id/inscricao` com participação `aberto`: depois de criar o `usersevento`, chama `tentarGarantirVaga`.
- Aprovação de `pedidosevento` (Q14): ao virar `usersevento`, chama `tentarGarantirVaga`.
- `DELETE /eventos/:id/inscricao`: chama `liberarVaga`.
- **Falha ao garantir ou liberar não derruba a inscrição.** Loga o erro e segue.
- A resposta do POST de inscrição inclui `cupom.minhaVaga` (ou `esgotado`) para a tela atualizar sem recarregar.

### 5.5 `GET /locais/:id/balcao` (EI6 — altera SPEC 059)

Acrescenta:

```ts
eventos: Array<{
  eventoId: string; titulo: string; dataHoraAbertura: string;
  vagas: number;
  garantidos: Array<{ posicao: number; nome: string; moto: string }>;
}>;
```

Inclui os eventos do local com `cupomEvento` que ainda não terminaram, ordenados por abertura. Os garantidos vêm ordenados por posição. Nome e moto usam a mesma regra do cupom (`apelidoExibicao`, `perfil.moto`).

---

## 6. Front

### 6.1 Card de destaque (EI2)

Componente `CardEventoDestaque` em `src/components/eventos/`:

- capa grande, título, data, local, distância;
- selo **Destaque**;
- faixa de cupom: "🎁 {título} — restam X de N", ou **Esgotado**, ou "Cupom no local: {título}" (Q11).

O toque leva ao detalhe do evento.

- **Início** (`FaixaPertoDeVoce.tsx`): se o primeiro item vier com `destaque`, ele é renderizado como `CardEventoDestaque` **acima** do carrossel, e o carrossel recebe o resto. `perto-de-voce.ts` (`porDistanciaEData`, filtro de 30 dias, `LIMITE_PERTO`) **não pode** reordenar nem cortar o destaque. Ele é separado antes do filtro e reposto no topo.
- **Explorar** (`ListaEventos.tsx`): o mesmo card no topo da aba Eventos quando o item vier com `destaque`.

### 6.2 Folha Impulsionar (EI3)

Menu ⋮ do detalhe do evento, item **Impulsionar** só para admin. A folha tem:

- início, que por padrão é agora;
- fim, que por padrão é o término do evento e tem o término como máximo;
- **Salvar**;
- **Encerrar destaque**, quando já está ativo.

O erro 409 de conflito mostra o evento concorrente. Os campos de data seguem as limitações do WebView (sem `prompt`).

### 6.3 Seção Cupom do evento no formulário (EI4)

Aparece quando o local tem oferta ativa e o usuário é admin ou dono do local. Tem:

- um select da oferta (título e regra);
- o número de vagas;
- o aviso "Os N primeiros que confirmarem presença garantem o cupom. O código aparece para eles no dia do evento."

Evento recorrente: a seção fica escondida com uma nota explicando o motivo.

### 6.4 Detalhe do evento (EI5)

Bloco **Cupom do app**, que muda conforme o estado:

| Estado | O que aparece |
|--------|---------------|
| Sem vaga e não confirmado | "Confirme presença e garanta: restam X de N" |
| Garantido, antes do dia | "Cupom garantido — você é o nº X de N. O código aparece no dia do evento." |
| Garantido, no dia | Código grande, regra, nome e moto (mesmo visual da `FolhaCupom`) e "Vale até {fim}" |
| Esgotado | Selo **Esgotado** |

Confirmar ou cancelar a presença atualiza o bloco pela resposta da API. Cancelar mostra o aviso "Você vai perder a vaga do cupom".

### 6.5 Balcão (EI6)

Na tela do balcão do local, a seção **Cupons de eventos** mostra cada evento com "X de N garantidos" e a lista de posição, nome e moto.

---

## 7. Critérios de aceite

### EI1 — lib
- Testes unitários de `impulsionamentoAtivo`, `escolherDestaque`, `conflitoRegiao`, `validarImpulsionamento`, `validarCupomEvento`, `menorPosicaoLivre` e `codigoVisivel` (fuso SP na virada do dia).

### EI2 — listagem e destaque
- Um evento impulsionado ativo a 40 km do usuário vem primeiro com `destaque: true` e não se repete na lista.
- Um evento a 150 km não é destaque. Sem ponto, o destaque aparece.
- Um filtro de busca ou de data que o destaque não atende → sem destaque.
- Evento cancelado, encerrado, com sigilo ou fora do período → sem destaque.
- O Início mostra o card grande acima do carrossel. O Explorar mostra o card no topo da aba Eventos.

### EI3 — impulsionar
- Quem não é admin recebe 403.
- Fim depois do término do evento → 400.
- Um segundo evento a 60 km com período sobreposto → 409. A 200 km → ok.
- Encerrar remove o destaque na próxima listagem.

### EI4 — cupom no evento
- Quem só criou o evento (não é admin nem dono do local) recebe 403 ao configurar o cupom.
- Oferta de outro local → 400. Evento recorrente → 400.
- Reduzir as vagas abaixo das ocupadas → 409.
- Evento sem cupom do evento em local com oferta vigente mostra `ofertaLocal`.

### EI5 — vagas
- Com 10 vagas, 12 inscrições simultâneas → exatamente 10 docs, posições 1 a 10, e `ocupadas = 10`.
- A 11ª pessoa vê **Esgotado**. A inscrição dela é criada normalmente.
- Cancelar a nº 4 antes do início libera a posição 4, e a próxima confirmação recebe a 4. Cancelar depois do início não libera.
- Um evento com aprovação só garante a vaga na aprovação.
- O código não aparece antes do dia. No dia aparece só para quem tem vaga.

### EI6 — balcão
- O dono vê os garantidos por evento, em ordem de posição, com nome e moto. Quem não é dono nem admin recebe 403 (como hoje).

### EI7 — celular real
- Fluxo completo no aparelho (skill `testar-celular`): admin impulsiona; outro usuário vê o destaque no Início e no Explorar, confirma presença e vê "garantido nº X"; no dia (simulado no emulador), vê o código; o dono vê a lista no balcão.

---

## 8. Testes e deploy

- Unitários das libs (EI1) e de rota com emulador (EI2–EI6), incluindo o teste de concorrência do EI5.
- Índice novo de `eventoscupomvaga` em `firestore.indexes.json`. Regras: coleção só via functions (sem acesso direto pelo cliente).
- Deploy das functions e dos índices pela skill `subir-main`, só quando o Bruno pedir.

---

## 9. Revisão de 2026-12-16 — cupom só informativo (vale no lugar das decisões Q7, Q8, Q10, Q12, Q13, Q14, Q17, Q19 e das seções §3.2, §5.4, §5.5, §6.3–§6.5 e EI5/EI6)

O cupom **não é garantido ao confirmar presença**: só vale se a pessoa retirar no balcão, e a quantidade é **controle do estabelecimento**. O app não conta nem limita nada.

- `cupomEvento` passa a ser só `{ofertaId}`. Sem `vagas`, sem `ocupadas`.
- A coleção `eventoscupomvaga`, `tentarGarantirVaga`, `liberarVaga` e o índice dela foram **removidos**. Confirmar ou cancelar presença não mexe no cupom.
- O card e o detalhe mostram o título do cupom ("Cupom no local: …"). Sem "restam X de N", sem "Esgotado", sem "nº X de N".
- `GET /eventos/:id` → `cupom: {titulo, tipo, valor, codigo, regra, valeDe, valeAte}`. `codigo` e `regra` só aparecem para **quem confirmou presença**, a partir do início do dia do evento (fuso São Paulo) até o fim. O detalhe diz "Retire no balcão do local".
- `validarCupomEvento` deixa de validar vagas; continua exigindo admin ou dono do local, evento sem série, com local e oferta ativa do mesmo local. Não há mais 409 por vagas ocupadas.
- O balcão do local **não** ganha a lista de garantidos (EI6 cancelada).
- O formulário de criar evento escolhe só a oferta (sem campo de vagas).
