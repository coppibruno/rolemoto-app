# SPEC 087 — Aba Fotos no Explorar e permissão de fotógrafo

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-15
> **Origem:** o fotógrafo entra no app e não descobre onde publicar as fotos. O álbum (SPEC 065) só aparece dentro do detalhe do evento e depende de o admin autorizar evento por evento. Agora as fotos ganham uma aba própria no Explorar e o fotógrafo ganha uma permissão que vale para todos os eventos.
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — `albumEventoRouter` (permissão e vários fotógrafos), `feedRouter` (contagem e lista de álbuns), `perfilRouter` (pedido de organizador)
> **Coleções:** `eventos` (campo novo `ultimoAlbumEm`), `users.organizador.permissoes` (valor novo `fotografo`), `atividades` (id por fotógrafo)
> **Depende de:** SPEC 065 (álbum do evento), SPEC 080 (organizador), SPEC 085 (cards e botão do Mapa no Explorar), SPEC 063 (feed do Início)
> **Altera:** SPEC 065 — teto de 5 para 10 links, mais de um fotógrafo por evento, atividade por fotógrafo, remoção só pelo autor ou admin
> **QA:** IDs **FT1**–**FT8**, um PR por ID

---

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Permissão nova `fotografo`** em `PermissaoOrganizador` (SPEC 080). O admin liga em `/admin/organizadores`. Organizador **aprovado** com a permissão publica álbum em **qualquer** evento, sem autorização por evento. A autorização por evento da SPEC 065 (`fotografoId`) continua para quem não tem a permissão |
| Q2 | **Vários fotógrafos no mesmo evento.** Cada um publica o próprio link e cada álbum guarda quem publicou (`criadoPor`, que já é gravado). Teto sobe de **5 para 10** links por evento |
| Q3 | A aba Fotos lista **só eventos com álbum**, do álbum publicado mais recente para o mais antigo |
| Q4 | **Filtros:** busca e raio valem como nas outras abas. Os chips de data (Próximos, Hoje…) e de ritmo somem |
| Q5 | **Acessar** abre o link externo do álbum direto (navegador do sistema). Tocar na capa ou no título leva ao detalhe do evento |
| Q6 | **Janela de publicação** para quem tem a permissão: eventos dos **últimos 60 dias**, de hoje e os futuros. Admin e fotógrafo autorizado no evento (`fotografoId`) seguem sem janela (regra da SPEC 065) |
| Q7 | **Publicar álbum** fica no topo da aba Fotos, só para quem tem a permissão e para admin. Não entra no cabeçalho do Explorar |
| Q8 | **Push** igual à SPEC 065: só inscritos, só no **primeiro** álbum do evento. O segundo fotógrafo não dispara push |
| Q9 | **Um card por álbum:** capa e título do evento, data, fotógrafo (foto e apelido) e **Acessar**. Dois fotógrafos no mesmo evento = dois cards. O **(X)** da aba conta álbuns |
| Q10 | **Pedido da permissão** pelo formulário de organizador (SPEC 080), com a opção **Sou fotógrafo**. Na aba Fotos, quem não tem a permissão vê o link **É fotógrafo? Peça acesso** |
| Q11 | **Remover álbum:** só quem publicou e o admin. O `fotografoId` do evento não remove álbum de outro fotógrafo |
| Q12 | **Permissão retirada:** os álbuns continuam no ar. A pessoa perde o direito de publicar e de remover; só o admin remove |
| Q13 | **Atividade no Início por fotógrafo:** id `album_evento_{eventoId}_{uid}`. Quem segue o segundo fotógrafo também vê o card |
| Q14 | **Escolha do evento:** tela com busca e duas seções, **Já aconteceram** (60 dias) e **Próximos**. Cada evento mostra se já tem álbum da pessoa. Ao escolher, um campo pede o link https |
| Q15 | **Selo Fotógrafo** no perfil público de quem tem a permissão, ao lado da tag Organizador |
| Q16 | **Álbum é só o link.** Sem título nem capa própria; o card usa a capa do evento |
| Q17 | **Abas do Explorar com rolagem horizontal.** Ordem: Rolês, Eventos, **Fotos**, Locais, Serviços. A aba ativa rola para ficar visível |
| Q18 | **Estado vazio:** "Nenhum álbum por aqui ainda". Fotógrafo vê **Publicar álbum**; os demais, **É fotógrafo? Peça acesso** |
| Q19 | **Botão do Mapa** (SPEC 085) na aba Fotos abre `/mapa?tipos=eventos` com o raio atual |
| Q20 | O atalho de admin **Passados** continua na aba Eventos |
| Q21 | Teste no **celular real** (skill `testar-celular`) antes de dar como pronto. Sobe para a main só quando o Bruno pedir |

---

## 2. Recorte

### 2.1 O que entra

- Aba **Fotos (X)** no Explorar, terceira, com cards de álbum.
- Abas com rolagem horizontal.
- Permissão `fotografo` no organizador, pedido e aprovação pelo fluxo da SPEC 080.
- Tela `/fotos/publicar`: escolher evento e colar o link.
- Vários fotógrafos por evento, teto 10, remoção pelo autor ou admin.
- Atividade do Início por fotógrafo.
- Selo **Fotógrafo** no perfil público.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Upload de fotos no Rolemoto | Continua link externo (SPEC 065) |
| Álbum em rolê ou local | Só evento, como na SPEC 065 |
| Título, capa ou descrição do álbum | Q16 |
| Push para quem segue o fotógrafo | O card do Início já cobre |
| Fotos do perfil (SPEC 057) na aba | A aba é de álbuns de evento |
| Comentários no card do álbum | Mesmo da SPEC 065 |

---

## 3. Dados

### 3.1 `users/{uid}.organizador.permissoes`

`PermissaoOrganizador` ganha `"fotografo"` no back (`functions/src/types/organizador.ts`) e no front (`src/types/organizador.ts`). `PERMISSOES_ORGANIZADOR` inclui o valor. Docs antigos não mudam.

Helper puro: `ehFotografo(perfil)` → `perfil.organizador?.status === "aprovado" && permissoes.includes("fotografo")`.

### 3.2 `eventos`

```
{
  // …campos atuais…
  ultimoAlbumEm: string | null   // ISO do álbum mais recente; docs antigos = null
}
```

- `adicionarAlbum` grava `ultimoAlbumEm = album.createdAt`.
- `removerAlbum` recalcula: maior `createdAt` dos álbuns que sobraram, ou `null`.
- Índice simples desc em `ultimoAlbumEm` (consulta `where("ultimoAlbumEm", "!=", null).orderBy("ultimoAlbumEm", "desc")`).
- Script de backfill `functions/src/scripts/backfill-ultimo-album.ts` para eventos que já têm álbum.

O array `albuns` continua no doc do evento; não há coleção nova.

### 3.3 Atividade (altera SPEC 065 §3.3)

| Campo | Antes | Agora |
|-------|-------|-------|
| `id` | `album_evento_{eventoId}` | `album_evento_{eventoId}_{uid}` |
| `autorId` | quem publicou primeiro | o fotógrafo |
| `partes` | `[eventoId]` | `[eventoId, uid]` |
| Quando registra | 1º álbum do evento | 1º álbum **daquele uid** no evento |
| Quando remove | evento zerou | o uid ficou sem álbum no evento |

`DELETE /eventos/:id` já remove as atividades do alvo; conferir que pega os ids novos (filtro por `alvoId`). As atividades antigas `album_evento_{eventoId}` continuam válidas na leitura (`atividade-publica.ts`), sem migração.

---

## 4. Lib pura (FT1)

`functions/src/lib/album-evento.ts`:

| Função | Comportamento |
|--------|----------------|
| `TETO_ALBUNS_EVENTO` | `10` |
| `podePublicarAlbum({uid, fotografoId, admin, fotografo, dataEvento, agora})` | admin → true; `uid === fotografoId` → true; `fotografo` e `dataEvento >= agora − 60 dias` → true; senão false |
| `podeRemoverAlbum({uid, album, admin, fotografoAtivo})` | admin → true; `album.criadoPor === uid` **e** (`fotografoAtivo` ou `uid === fotografoId`) → true |
| `primeiroDoAutor(albuns, uid)` | true se nenhum álbum do array é de `uid` |
| `autorFicouSemAlbum(albuns, uid)` | true se, depois de remover, nenhum álbum é de `uid` |
| `JANELA_PUBLICACAO_DIAS` | `60` |

`functions/src/lib/organizador.ts` (ou onde já ficam os helpers da SPEC 080): `ehFotografo(perfil)`.

Testes em `album-evento.test.ts`:

- fotógrafo publica em evento de 59 dias atrás; não publica em um de 61.
- admin publica em evento de 1 ano atrás.
- `fotografoId` publica fora da janela.
- organizador sem a permissão, ou com status `pendente`, não publica.
- autor sem permissão (retirada) não remove; admin remove.
- 11º link → limite.

---

## 5. API

### 5.1 `POST /eventos/:id/albuns` (FT2 — altera SPEC 065 §5.3)

- Permissão por `podePublicarAlbum` novo. Fora da janela: 403 `{ erro: "evento fora da janela de publicação" }`.
- Limite: 400 `{ erro: "limite de 10 álbuns" }`.
- Duplicado continua 400 (mesmo link, qualquer autor).
- Push só quando `deveNotificarAlbum` (regra antiga, por evento).
- Atividade `album_evento_{eventoId}_{uid}` quando `primeiroDoAutor`.
- Grava `ultimoAlbumEm`.

### 5.2 `DELETE /eventos/:id/albuns/:albumId` (FT2)

- Permissão por `podeRemoverAlbum`. Sem permissão: 403 `{ erro: "sem permissão para o álbum" }`.
- Remove a atividade do autor do álbum quando `autorFicouSemAlbum`.
- Recalcula `ultimoAlbumEm`.

### 5.3 `GET /eventos/:id` (FT2 — altera SPEC 065 §3.2)

```
albuns: {
  id, url, createdAt,
  autor: { uid, apelido, fotoUrl } | null,   // novo
  possoRemover: boolean                       // novo, por item
}[],
possoPublicarAlbum: boolean   // passa a considerar a permissão e a janela
```

### 5.4 `GET /fotos` (FT3 — novo, em `feedRouter` ou `fotosRouter` irmão)

Query: `lat`, `lng`, `raioKm`, `busca`, `cursor` (mesma validação das outras abas, sem `quando`/`ritmo`).

1. Busca eventos com `ultimoAlbumEm != null`, desc, em lotes.
2. Filtra raio e busca (título, local, cidade) em memória, como as outras abas.
3. Achata em um item por álbum e ordena por `album.createdAt` desc.
4. Página de 20; `cursor` = `createdAt|albumId` do último item.

Resposta:

```
{
  itens: {
    albumId: string,
    url: string,
    createdAt: string,
    evento: { id, titulo, capaUrl, dataInicio, cidade, distanciaKm | null },
    fotografo: { uid, apelido, fotoUrl } | null
  }[],
  proximoCursor: string | null
}
```

Eventos com `visibilidade = so_membros` seguem a mesma regra de leitura do `GET /eventos`.

### 5.5 `GET /feed/contagens` (FT3)

Ganha `fotos: number` = total de álbuns que passam no raio e na busca. Ignora `quando` e `ritmo`.

### 5.6 `GET /fotos/eventos-publicaveis` (FT4 — novo)

Só para `ehFotografo` ou admin (senão 403). Query: `busca`.

```
{
  passados: EventoPublicavel[],   // últimos 60 dias, mais recente primeiro
  proximos: EventoPublicavel[]    // hoje em diante, mais próximo primeiro
}
EventoPublicavel = { id, titulo, capaUrl, dataInicio, cidade, meusAlbuns: number }
```

Teto de 50 por seção.

### 5.7 Organizador (FT5)

- `POST /perfil/organizador` aceita `"fotografo"` entre as permissões pedidas.
- Rotas de admin da SPEC 080 aceitam ligar e desligar `fotografo`.
- `GET /perfil` devolve `organizador.permissoes` (já devolve); o front lê `fotografo` dali.
- Perfil público (`OrganizadorPublico`) ganha `fotografo: boolean`.

---

## 6. Front

### 6.1 Abas com rolagem (FT6)

- `AbaFeed` ganha `"fotos"`; `ABAS_FEED` na ordem Rolês, Eventos, Fotos, Locais, Serviços; ícone `photo_camera`.
- `useAbaFeed.isAbaFeed` e `lerEstadoFeed` aceitam `"fotos"`.
- `.abas` vira `overflow-x: auto`, sem barra visível, `scroll-snap-type: x proximity`; cada aba com largura do conteúdo.
- Ao trocar de aba, `scrollIntoView({ inline: "nearest" })` na aba ativa.
- `rotuloContagem`: `"1 álbum"` / `"N álbuns"`.
- `publicarContextoExplorar` com aba `fotos` publica `eventos` para o Mapa.

### 6.2 Aba Fotos (FT6)

- `TelaFeed`: com `aba === "fotos"`, esconde os chips (`mostrarQuando`/`mostrarRitmo` falsos) e renderiza `ListaFotos`.
- Topo da lista: `BotaoPublicarAlbum` (fotógrafo/admin) → `/fotos/publicar`; ou link `PecaAcessoFotografo` → formulário de organizador já com **Sou fotógrafo** marcado.
- `AlbumCard`, no layout `CapaCard` (SPEC 085): capa do evento, título, data, cidade e distância; linha do fotógrafo (avatar + apelido, toca → perfil); botão **Acessar** (`target=_blank`, `rel=noopener noreferrer`; no app nativo, o mesmo caminho que o `BlocoAlbumEvento` já usa). Capa/título → `/eventos/{id}`.
- Hook `useListaFotos` no padrão de `useListaEventos` (ativo só na aba, paginação por cursor).
- Estados: carregando, erro com "Tentar de novo", vazio (Q18).

### 6.3 Publicar (FT7)

Página `/fotos/publicar`:

- Campo de busca; seções **Já aconteceram** e **Próximos**.
- Item: capa, título, data, selo **Você publicou N** quando `meusAlbuns > 0`.
- Tocar abre um painel com o campo de link https e **Publicar**. Erros da API aparecem no campo.
- Sucesso: toast "Álbum publicado" e volta para a aba Fotos (recarrega lista e contagem).
- Sem permissão (acesso direto pela URL): mensagem e link **Peça acesso**.

### 6.4 Detalhe do evento (FT7 — altera `BlocoAlbumEvento`)

- Cada álbum mostra o autor (avatar + apelido).
- **Remover** só quando `possoRemover`.
- Formulário de adicionar aparece com `possoPublicarAlbum` (agora inclui a permissão).

### 6.5 Organizador e perfil (FT8)

- Formulário de pedido (SPEC 080): opção **Sou fotógrafo** (`fotografo`).
- `/admin/organizadores`: chip da permissão **Fotógrafo**.
- Perfil público: tag **Fotógrafo** quando `organizador.fotografo`.
- Card do Início para `album_evento` continua igual; passa a vir um por fotógrafo.

---

## 7. Critérios de aceite

### FT1 — lib
- [ ] Todos os casos da seção 4 passam em teste.

### FT2 — álbuns
- [ ] Fotógrafo com permissão publica em evento de 30 dias atrás sem `fotografoId`.
- [ ] Dois fotógrafos publicam no mesmo evento; só o primeiro álbum do evento dispara push.
- [ ] Cada fotógrafo gera sua atividade; remover o último álbum de um deles tira só a dele.
- [ ] Fotógrafo B não remove o álbum de A; admin remove.
- [ ] Permissão retirada: álbum fica, autor não remove.
- [ ] `ultimoAlbumEm` acompanha adicionar e remover.

### FT3 — lista e contagem
- [ ] `GET /fotos` devolve um item por álbum, mais recente primeiro, respeitando raio e busca.
- [ ] `contagens.fotos` bate com a lista.

### FT4 — eventos publicáveis
- [ ] Não-fotógrafo recebe 403.
- [ ] Evento de 61 dias atrás não aparece; o de hoje aparece em Próximos.

### FT5 — organizador
- [ ] Pedido com **Sou fotógrafo** chega ao admin; aprovar libera o botão na aba Fotos.

### FT6 — aba
- [ ] Fotos é a terceira aba; as cinco rolam na horizontal no celular de 360 px.
- [ ] Contagem "(X)" aparece; chips de data e ritmo somem na aba.
- [ ] **Acessar** abre o álbum; capa abre o detalhe.
- [ ] Voltar do detalhe mantém a aba Fotos (`useEstadoRetorno`).

### FT7 — publicar e detalhe
- [ ] Fluxo completo: aba Fotos → Publicar álbum → escolher evento passado → colar link → card aparece na aba.
- [ ] Bloco do detalhe mostra o autor de cada álbum.

### FT8 — selo
- [ ] Tag **Fotógrafo** no perfil público de quem tem a permissão.

---

## 8. Testes e deploy

- Unitários: `album-evento.test.ts` (seção 4), helpers de organizador, montagem do cursor de `/fotos`.
- Rotas: integração no padrão de `album-evento` / `feed` com repos mockados.
- `npm test` (functions), lint e `tsc` do front e das functions.
- Índice novo em `firestore.indexes.json` (`eventos.ultimoAlbumEm` desc) e backfill antes de ligar a aba.
- Celular real: skill `testar-celular` (rolagem das abas, abrir álbum externo no WebView, modo escuro).
- Deploy: functions + índices; front pelo pipeline de sempre. Sobe para a main só quando o Bruno pedir.
