# SPEC 081 — Compartilhar no story pela timeline

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-09
> **Origem:** o aviãozinho da timeline só abre o menu nativo do celular. A ideia é levar rolê, evento, foto e telemetria para o story do Rolemoto, e quem vê a story toca e cai direto no conteúdo.
> **Backend:** Cloud Function `api`. Rota nova `POST /stories/compartilhar`. Ajustes em `lib/story-local.ts` (listagem e player) e em `routes/posts.ts` (notificação do autor)
> **Coleções:** `storieslocal` ganha o campo `conteudo`; `usersnotificacao` ganha o tipo `story_compartilhado`
> **Depende de:** stories de perfil (encaminhar foto para o story, `POST /posts/:id/story`), SPEC 068 (caixa de notificações), SPEC 078 (foto de motoclube)

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | "Story" é o story **do Rolemoto**, não o do Instagram |
| Q2 | O aviãozinho abre uma folha com só duas opções: **Compartilhar no meu story** e **Copiar link**. O menu nativo do celular (WhatsApp, Instagram…) sai da timeline |
| Q3 | Ganham "Compartilhar no meu story": **rolê, evento (incluindo álbum de evento), foto e telemetria**. Avaliação e local ficam só com "Copiar link" |
| Q4 | Rolê, evento e telemetria viram um **card ao vivo**: a story guarda só `{ tipo, id }` e o player desenha o card com os dados atuais. Foto continua como hoje, com a imagem copiada para o story |
| Q5 | Antes de postar há só uma **prévia** do card e o botão **Publicar**. Sem texto, figurinha nem ajuste de posição |
| Q6 | Qualquer card que a pessoa vê na timeline pode ir para o story dela, inclusive conteúdo de outras pessoas. O autor recebe push e inbox "Fulano compartilhou seu {rolê/evento/foto/traçado} no story" (não notifica quando o autor é quem compartilha) |
| Q7 | Conteúdo restrito (rolê fechado, evento restrito) pode ir para o story. O card mostra o mesmo que o feed mostra para quem não tem acesso, e o toque leva à página que já trata o acesso |
| Q8 | A story vai para o story de **perfil** (álbum `perfil`), com o mesmo público dos stories normais. Botão por tipo: **Ver rolê** → `/roles/[id]`, **Ver evento** → `/eventos/[id]`, **Ver publicação** → foto, **Ver traçado** → `/telemetria/[id]` |
| Q9 | Rolê ou evento cancelado, foto apagada ou telemetria apagada: a story é **pulada** no player, sem tela de erro. Rolê ou evento que só já aconteceu continua aparecendo, com o selo **Encerrado** |
| Q10 | Sem duplicar: se o item já está no story da pessoa (últimas 24h), não cria outra. Mostra "Já está no seu story" e oferece **Ver story** |
| Q11 | Álbum de evento: no story vira o card do **evento** com "Ver evento". Em "Copiar link", continua copiando a URL do álbum externo |

### Ajustes às regras que já existem

- **Foto de motoclube vista por quem não é membro (SPEC 078):** continua **sem** a opção de story (hoje o `POST /posts/:id/story` responde 403). A Q7 vale para rolê e evento restritos, não para a foto de clube. Na folha, a pessoa vê só "Copiar link".
- **Limite diário:** o teto de 5 stories de perfil por dia (`TETO_FOTOS`) vale para o total, somando foto e card.

## 2. Folha do aviãozinho (front)

`BarraAcoesAtividade` deixa de chamar `compartilharConteudo` direto. O `onCompartilhar` abre a nova `FolhaCompartilharAtividade`:

| Opção | Quando aparece | Ação |
|-------|----------------|------|
| Compartilhar no meu story | tipos da Q3, e `podeInteragir !== false` na foto | abre a prévia (Q5) |
| Copiar link | sempre que `urlDiretaAtividade(item)` existe | copia a URL e mostra o toast "Link copiado" |

Se o item já estiver no story da pessoa, a primeira opção vira **"Já está no seu story · Ver story"** e abre o player na story dela.

**Prévia:** renderiza o mesmo componente que o player usa (`CardConteudoStory`) em 9:16 e mostra o botão **Publicar**. Depois de publicar, aparece o toast "Adicionado ao seu story" e a folha fecha.

**Foto de carrossel:** vai a imagem que estava na tela (mesmo `indice` que o `AcoesPost` já manda).

## 3. Modelo

`storieslocal` ganha:

```ts
conteudo: { tipo: "role" | "evento" | "telemetria"; id: string } | null;
```

- Card de rolê, evento ou telemetria: `conteudo` preenchido, `fotoUrl` e `storagePath` vazios, `postId: null`.
- Foto: como hoje (`postId` preenchido, imagem copiada, `conteudo: null`).
- Álbum de evento grava `conteudo.tipo = "evento"`.

`StoryPublica` (front e functions) ganha:

```ts
conteudo:
  | { tipo: "role"; id: string; titulo: string; fotoCapaUrl: string; dataHora: string;
      saidaNome: string | null; destinoNome: string; saidaOculta: boolean; encerrado: boolean }
  | { tipo: "evento"; id: string; titulo: string; fotoCapaUrl: string; dataHora: string | null;
      localNome: string; encerrado: boolean }
  | { tipo: "telemetria"; id: string; titulo: string; tracadoResumo: string;
      distanciaKm: number; tempoMovimentoSegundos: number; velocidadeMediaKmh: number }
  | null;
```

Os dados são montados **na listagem** (`paraPublica`), lidos do documento atual. O que fica escondido para quem assiste segue a mesma regra do feed: `saidaOculta` em rolê fechado e `dataHora: null` em evento restrito.

## 4. API

### `POST /stories/compartilhar`

Body: `{ tipo: "role" | "evento" | "telemetria", id: string }`. A foto continua em `POST /posts/:id/story`.

| Caso | Resposta |
|------|----------|
| criada | `201 { storyId }` |
| já no story (24h) | `200 { storyId }` (o front mostra Q10) |
| item não existe ou cancelado | `404` |
| quem pede não enxerga o item no feed | `403` |
| teto diário | `429 { erro: "Você já postou 5 stories no seu perfil hoje" }` |

Sem GPS e sem push `story_local`, igual ao encaminhamento de foto.

A notificação ao autor (Q6) é disparada aqui e também em `POST /posts/:id/story`, só quando a story é **criada** (não no 200 de duplicada) e quando quem compartilha não é o autor.

### Listagem e player

- `listarStoriesUsuario`, `ativasDoUsuario` e as listas de pessoas filtram as stories com `conteudo` cujo item foi apagado ou cancelado (Q9). Se a pessoa ficar sem nenhuma story válida, a bolinha some.
- Na foto, `publicacao` continua igual. O botão "Ver publicação" agora aparece também para foto de outra pessoa encaminhada.

## 5. Player (front)

- `PlayerStories` escolhe o palco: `PalcoFotoStory` (como hoje) ou o novo `PalcoCardStory` quando `story.conteudo` existe.
- `PalcoCardStory` desenha o card em tela cheia, sobre o fundo com a capa desfocada (o traçado na telemetria), e mostra o selo **Encerrado** quando `encerrado`.
- O botão de destino usa o rótulo e a rota da Q8 e mantém o `stopPropagation` do "Ver publicação" atual, para o toque não passar a story.

## 6. Notificação

| Campo | Valor |
|-------|-------|
| tipo | `story_compartilhado` (push e inbox) |
| texto | "{apelido} compartilhou seu {rolê / evento / foto / traçado} no story" |
| abre | o story de quem compartilhou |
| destinatário | autor da foto ou telemetria; criador do rolê; organizador do evento |

## 7. Fora de escopo

- Story do Instagram com link clicável. O Instagram não deixa o app pôr o sticker de link sozinho.
- Texto, figurinha ou ajuste de posição na story compartilhada.
- Story de avaliação e de local.
- Opção para o autor não aceitar ser compartilhado.

## 8. Testes

- **Unit (functions):** `POST /stories/compartilhar` cobre criação, duplicada, 404 (apagado ou cancelado), 403 (sem acesso), 429 (teto somando foto e card) e notificação só quando criada e com autor diferente.
- **Unit:** `paraPublica` esconde a saída em rolê fechado e a hora em evento restrito, e a listagem filtra conteúdo cancelado ou apagado.
- **Front:** a folha mostra as opções certas por tipo, inclusive a foto de clube vista por quem não é membro; "Copiar link" do álbum de evento copia a URL do álbum.
- **E2E:** compartilhar um rolê de outra pessoa no story, abrir o story com outra conta, tocar em "Ver rolê" e cair em `/roles/[id]`. Depois cancelar o rolê e conferir que a story é pulada.
