# SPEC 078 — Motoclube (página do clube e vínculo do membro)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-06
> **Origem:** muitos pilotos participam de motoclube. Eles querem mostrar no perfil, com destaque, a que clube pertencem, e o clube quer uma página própria com membros, líder, rolês, km rodados e fotos
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — rotas novas `motoclubesRouter` e `adminMotoclubesRouter`; ajustes em `usuariosRouter`, `perfilRouter`, `rolesRouter`, `postsRouter`, `atividadesRouter`, `moderacaoRouter`
> **Coleções:** `motoclubes` (**nova**), `membrosmotoclube` (**nova**), `convitesmotoclube` (**nova**), `users` (campo novo `motoclube`), `roles` (campos novos), `userspostfoto` (marca nova), `atividades` (tipos novos), `usersnotificacao` (tipo novo), `usersdenuncia` (alvo novo)
> **Depende de:** SPEC 053 (busca de piloto), SPEC 054 (convite de evento — padrão de convite), SPEC 057 (post de foto e comentários), SPEC 068 (inbox), SPEC 069 (bloqueio e denúncia), SPEC 070 (mochilinha — padrão de vínculo), SPEC 006 / 039 (apagar conta)
> **QA:** IDs **MC1**–**MC20**, um PR por ID

O admin do app cadastra o motoclube e define o líder. O líder convida as pessoas, e só se entra por convite. Cada usuário tem no máximo um clube, que aparece em destaque no perfil e com um brasão pequeno ao lado do nome nas listas. O clube tem página pública com números, líder, membros, rolês e uma galeria de fotos publicada pelos membros.

---

## 1. Objetivo

Entrega em 4 fases. Cada fase deixa algo usável.

| ID | Entrega | Camada | Fase |
|----|---------|--------|------|
| **MC1** | Lib pura: slug, validações (sigla, cargo, descrição, Instagram), máquina de estados do convite, ordenação de membros | Back (lib) | 1 |
| **MC2** | Coleções `motoclubes` e `membrosmotoclube` + repositórios; campo `users.motoclube` (resumo denormalizado) | Back | 1 |
| **MC3** | Admin: rotas para criar, editar (nome, sigla, líder), arquivar, listar e buscar; alerta "sem líder" | Back | 1 |
| **MC4** | Rotas públicas: `GET /motoclubes/:slug` (página), `GET /motoclubes/:slug/membros` (lista paginada com filtros) | Back | 1 |
| **MC5** | Tela admin `/admin/motoclubes` (lista, cadastro, edição, arquivar) | Front | 1 |
| **MC6** | Página `/motoclubes/[slug]` somente leitura (cabeçalho, números, líder, amostra de membros, sobre, compartilhar) e lista completa `/motoclubes/[slug]/membros` | Front | 1 |
| **MC7** | Coleção `convitesmotoclube` + rotas: convidar, cancelar, aceitar, recusar, listar | Back | 2 |
| **MC8** | Gestão de membros: sair, remover, editar cargo, transferir liderança; arquivamento automático do último membro; edição do clube pelo líder | Back | 2 |
| **MC9** | Push e inbox `convite_motoclube` (convite recebido, convite aceito, liderança transferida) | Back | 2 |
| **MC10** | Front: botão "Convidar para o clube" no perfil público, tela `/motoclubes/[slug]/convidar`, convites recebidos em `/perfil/motoclube`, ações do líder (menu ⋮ do membro, editar clube) e "Sair do clube" | Front | 2 |
| **MC11** | Apagar conta: encerra o vínculo e os convites; líder apagado deixa o clube "sem líder" | Back | 2 |
| **MC12** | Selo do clube no perfil (`CartaoPiloto` e perfil próprio) e brasão pequeno ao lado do nome nas listas da §7.3 | Front + Back (DTOs) | 3 |
| **MC13** | Atividade `entrada_motoclube` no feed dos seguidores | Back + Front | 3 |
| **MC14** | Tela `/motoclubes` (busca e ordenação por distância), card de entrada em `/pilotos` e atalho no Perfil | Back + Front | 3 |
| **MC15** | Galeria: post de foto com marca `motoclube`, feed paginado do clube, permissões de curtir, comentar e story só para membros | Back | 3 |
| **MC16** | Galeria no front: seção de fotos na página, "Publicar foto no clube", tela da foto reaproveitando `TelaPostFoto` | Front | 3 |
| **MC17** | Denúncia de clube (alvo `motoclube`) e fila na moderação | Back + Front | 3 |
| **MC18** | Rolê do clube: campos `motoclubeId` e `soMembros` em `roles`, regras de visibilidade, saída do membro remove a confirmação | Back | 4 |
| **MC19** | Estatísticas do clube (rolês realizados, km juntos) e push "novo rolê do clube" para os membros | Back | 4 |
| **MC20** | Front do rolê do clube: opção ao criar e editar (só o líder), brasão no card e no feed, aviso "Rolê exclusivo", seções de rolês na página do clube | Front | 4 |

---

## 2. Recorte

### 2.1 O que entra

- Cadastro do clube **só pelo admin** do app, com o líder escolhido na busca de usuários.
- Página pública do clube, aberta a todo usuário logado e compartilhável por link.
- Vínculo de membro, com no máximo **1 clube por usuário**. Vale para contas `piloto` e `mochilinha`.
- Entrada **só por convite do líder**.
- Cargo em texto livre, só para exibição.
- Saída livre do membro, remoção pelo líder, transferência de liderança.
- Selo do clube no perfil (sempre visível, não há como ocultar) e brasão pequeno nas listas.
- Galeria de fotos publicada pelos membros, com curtir, comentar e enviar para o story só para membros.
- Rolê do clube, opcionalmente exclusivo para membros, com estatísticas e push.
- Tela de descoberta `/motoclubes`.
- Denúncia de clube.

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Usuário pedir para entrar no clube | Decidido: entrada só por convite, para manter a exclusividade |
| Link de convite compartilhável | Vaza fácil e quebra a exclusividade |
| Criação de clube por usuário comum | Evita clube falso ou duplicado; o admin cadastra |
| Cargos com permissão (vice que convida etc.) | Na V1 só o líder tem poder. O cargo é texto |
| Ocultar o vínculo do perfil | Decidido: o vínculo é sempre visível |
| Galeria de fotos por rolê | O app não tem; vira outra spec |
| Capas dos rolês dentro da galeria | Já aparecem nos cards de rolê da página |
| Imagem de story da página do clube (como a do evento) | Compartilhar só copia o link na V1 |
| Chat do clube | Fora do escopo |
| Aba "Clubes" no Explorar | Decidido: o Explorar fica focado em rolê, evento, local e serviço |

### 2.3 Decisões travadas

| Decisão | Escolha |
|---------|---------|
| Quem cria | Só o admin (`users.admin = true`) |
| Campos do cadastro | Obrigatórios: nome, sigla, brasão, cidade/UF da sede, líder. Opcionais: capa, ano de fundação, descrição, Instagram |
| Quem edita o quê | Líder: brasão, capa, descrição, Instagram. Admin: tudo, inclusive nome, sigla e líder |
| Cardinalidade | Usuário: no máximo 1 vínculo ativo. Clube: sem limite de membros |
| Tipos de conta | `piloto` e `mochilinha` podem ser membros. A mochilinha aparece com o selo dela na lista |
| Papéis | `lider` e `membro`. Cargo: texto livre, opcional, até 30 caracteres, editado pelo líder |
| Entrada | Só por convite do líder |
| Quem pode ser convidado | Usuário sem clube ativo, sem bloqueio em nenhum dos dois sentidos (SPEC 069), que não seja o próprio líder |
| Convite | Expira em 30 dias. O líder pode cancelar. Depois de uma recusa, o líder pode convidar de novo **sem espera** |
| Convites simultâneos | Um usuário pode ter convites pendentes de vários clubes. Aceitar um cancela os outros |
| Saída | O membro sai quando quiser (com confirmação). Sem notificação |
| Remoção | O líder remove qualquer membro. Sem notificação ao removido |
| Liderança | O líder só sai depois de transferir a liderança. Se for o último membro, sair arquiva o clube |
| Líder apaga a conta | O clube fica `semLider = true`, com alerta no painel admin para reatribuir |
| Arquivar (admin) | A página sai do ar (404), todos os vínculos e convites são encerrados e os selos somem. Rolês passados ficam, sem o brasão |
| Visibilidade da página | Todo usuário logado. Bloqueio (069) esconde o bloqueado nas listas de membros de quem bloqueou |
| URL | `/motoclubes/[slug]`, slug gerado da sigla ou do nome, único, estável depois de criado (o admin pode mudar) |
| Rolê do clube | Só o líder marca, ao criar ou ao editar. Visibilidade normal, com brasão. Opção `soMembros` |
| Rolê "só membros" | Some do feed e da busca para quem não é membro. Pelo link, quem é de fora vê "Rolê exclusivo do {sigla}". Membro que sai tem a confirmação removida dos rolês `soMembros` futuros |
| Rolê realizado | Rolê do clube com data de saída no passado (ou `encerrado`) e pelo menos 1 membro com participação aceita |
| Km juntos | Soma de `distanciaViagemKm(role)` (a mesma distância de rota usada no histórico), uma vez por rolê realizado |
| Motociclistas | Total de membros ativos, incluindo o líder |
| Galeria | Qualquer membro publica. O membro apaga as próprias fotos e o líder apaga qualquer uma. Sem limite, feed paginado |
| Interação nas fotos | Curtir, comentar e enviar para o story: só membros. Quem não é membro vê a foto, a contagem de curtidas e os comentários |
| Notificações | Convite recebido (push + inbox), convite aceito (líder), liderança transferida (novo líder, push), novo rolê do clube (push para os membros). Curtida e comentário em foto: igual ao post de perfil. Foto nova: sem push |
| Feed | Atividade "Fulano entrou no {nome}". Foto no clube gera atividade de foto, como hoje, com o clube como marca. Rolê do clube aparece com o brasão |
| Brasão pequeno | Aparece em card de piloto (busca, `/pilotos`, seguidores, seguindo), participantes do rolê, autor no feed e stories. Não aparece em comentários nem mensagens |
| Descoberta | Tela `/motoclubes` com busca por nome ou sigla, ordenada pela distância da sede até a cidade do usuário e depois por número de membros. Entrada por card no topo de `/pilotos` e atalho no Perfil |
| Denúncia | Menu ⋮ da página, "Denunciar clube", alvo `motoclube` na fila da moderação |

---

## 3. Dados

### 3.1 `motoclubes`

Id auto. Índices: `slug` (único na escrita, via transação), `status + uf`, `status + nomeBusca`.

```
{
  id: string,
  slug: string,                 // ex.: "abutres-mc"
  nome: string,                 // ex.: "Abutres Moto Clube"
  nomeBusca: string,            // normalizado, para prefixo
  sigla: string,                // ex.: "AMC", até 10 caracteres
  siglaBusca: string,
  brasaoUrl: string,            // obrigatório, quadrado
  capaUrl: string | null,
  cidade: string,
  uf: string,
  sedeLat: number | null,       // geocode da cidade, para ordenar por distância
  sedeLng: number | null,
  anoFundacao: number | null,
  descricao: string,            // até 500 caracteres
  instagram: string | null,     // só o @
  liderId: string | null,       // null quando semLider
  semLider: boolean,
  totalMembros: number,         // contador mantido em transação
  totalRolesRealizados: number, // mantido pela MC19
  kmJuntos: number,             // mantido pela MC19
  status: 'ativo' | 'arquivado',
  criadoPor: string,            // admin
  createdAt, updatedAt, arquivadoEm: timestamp | null
}
```

### 3.2 `membrosmotoclube`

Id fixo `{motoclubeId}_{usuarioId}`. Índices: `motoclubeId + status + papel`, `motoclubeId + status + entrouEm`, `usuarioId + status`.

```
{
  id: string,
  motoclubeId: string,
  usuarioId: string,
  papel: 'lider' | 'membro',
  cargo: string | null,         // até 30 caracteres
  status: 'ativo' | 'encerrado',
  motivoEncerramento: 'saiu' | 'removido' | 'arquivado' | 'conta_apagada' | null,
  entrouEm: timestamp,
  encerradoEm: timestamp | null,
  nomeBusca: string             // cópia do usuário, para a busca dentro da lista
}
```

### 3.3 `convitesmotoclube`

Id auto. Índices: `convidadoId + status`, `motoclubeId + status`.

```
{
  id: string,
  motoclubeId: string,
  convidadoId: string,
  convidadoPor: string,         // o líder no momento
  status: 'pendente' | 'aceito' | 'recusado' | 'cancelado' | 'expirado',
  expiraEm: timestamp,          // createdAt + 30 dias
  createdAt, respondidoEm: timestamp | null
}
```

`expirado` é calculado na leitura (`expiraEm < agora`) e gravado de forma preguiçosa. Não precisa de job.

### 3.4 `users`

Campo novo `motoclube: { id, slug, nome, sigla, brasaoUrl, papel, cargo } | null`. É um resumo denormalizado, atualizado na mesma transação de entrada, saída, edição de cargo, transferência, arquivamento e edição do brasão, nome ou sigla. Ele alimenta o selo e o brasão das listas sem leitura extra.

### 3.5 `roles`

Campos novos: `motoclubeId: string | null` e `soMembros: boolean` (default `false`, só vale com `motoclubeId`). Não mexe em `acesso` (`aberto` | `fechado`): as duas regras se somam.

### 3.6 `userspostfoto`

`TipoMarcaPost` ganha `'motoclube'`. A foto do clube é um post de foto do autor com `marcaTipo = 'motoclube'` e `marcaId = motoclubeId`. Segue o padrão das marcas de local e evento.

### 3.7 Outros tipos

- `TipoNotificacaoInbox` ganha `convite_motoclube` (subtipo no `body`: `convite`, `aceito`, `lideranca`) e `role_motoclube`.
- `TipoAtividade` ganha `entrada_motoclube` (compacto). `AlvoTipoAtividade` ganha `motoclube`.
- `ALVOS_DENUNCIA` ganha `motoclube`.

---

## 4. Regras

### 4.1 Convite

- Só o líder ativo do clube cria. O clube precisa estar `ativo`.
- O convidado não pode ter vínculo ativo (409 "Já é membro de {nome}"), nem bloqueio com o líder (404) ou convite `pendente` válido do mesmo clube (409).
- Aceitar, em transação: o convite segue `pendente` e não expirado, o usuário continua sem clube. Cria `membrosmotoclube` ativo, incrementa `totalMembros`, grava `users.motoclube`, cancela os outros convites pendentes do usuário e gera a atividade `entrada_motoclube`.
- Recusar não bloqueia convites futuros.

### 4.2 Membros e liderança

- Sair: o membro comum encerra o próprio vínculo. Se o líder tenta sair com outros membros ativos, recebe 409 "Transfira a liderança antes de sair". O líder como único membro arquiva o clube ao sair.
- Remover: só o líder, nunca a si mesmo.
- Transferir: só o líder, para um membro ativo. Em transação: troca os papéis, atualiza `liderId`, atualiza `users.motoclube` dos dois e notifica o novo líder.
- Ao sair ou ser removido: decrementa `totalMembros`, limpa `users.motoclube` e apaga a participação em rolês do clube `soMembros` com saída futura.
- O admin pode trocar o líder para qualquer membro ativo ou para um usuário sem clube, que entra já como líder.

### 4.3 Galeria

- Publicar com marca `motoclube` exige vínculo ativo com aquele clube.
- Curtir, comentar e enviar para o story um post com marca `motoclube` exige vínculo ativo com o clube. Quem não é membro recebe 403, e o front esconde os botões.
- O autor apaga o próprio post (como hoje). O líder do clube também pode apagar qualquer post com a marca do clube.
- Se o autor sai do clube, as fotos continuam na galeria. Ele pode apagá-las pelo perfil.

### 4.4 Rolê do clube

- Só o líder ativo grava `motoclubeId` (o do próprio clube) e `soMembros`.
- `soMembros = true`: o rolê sai de feed, busca, atividade e listas públicas para quem não é membro. Participar exige vínculo ativo. `GET /roles/:id` para quem não é membro devolve um resumo mínimo com `exclusivoMotoclube: { sigla, brasaoUrl, slug }`.
- Se o líder perde a liderança, os rolês continuam do clube.

### 4.5 Estatísticas

- `totalRolesRealizados` e `kmJuntos` são recalculados de forma idempotente para o clube quando um rolê do clube vira realizado (saída no passado ou `encerrado`), quando é editado ou apagado, e quando uma participação aceita muda. O recálculo varre os rolês do clube, que são poucos. Não há incremento cego.
- O rolê do clube que já foi realizado mantém a contagem mesmo se os membros saírem depois.

### 4.6 Apagar conta (006 / 039)

- Encerra o vínculo (`conta_apagada`), cancela os convites recebidos e enviados e decrementa `totalMembros`.
- Se era o líder: `liderId = null`, `semLider = true`. Se não sobra membro, o clube fica `semLider` com 0 membros, aguardando o admin.

### 4.7 Arquivar

- Só o admin. Encerra todos os vínculos (`arquivado`), cancela os convites, limpa `users.motoclube` de todos e devolve 404 na página. Rolês mantêm `motoclubeId`, mas o front não mostra o brasão de clube arquivado. Os posts da galeria continuam no perfil dos autores.

---

## 5. API

Todas com `autenticar`. Uid só do token. As rotas admin passam também por `exigirAdmin`.

### 5.1 Admin

| Rota | Efeito |
|------|--------|
| `GET /admin/motoclubes?busca=&status=&semLider=` | Lista paginada (`{itens, proximoCursor}`) |
| `POST /admin/motoclubes` `{ nome, sigla, brasaoUrl, cidade, uf, liderId, capaUrl?, anoFundacao?, descricao?, instagram? }` | Cria, gera o slug, cria o vínculo do líder. 409 se o líder já tem clube |
| `PATCH /admin/motoclubes/:id` | Edita qualquer campo, inclusive `slug` e `liderId` |
| `POST /admin/motoclubes/:id/arquivar` | Arquiva (§4.7) |

### 5.2 Clube

| Rota | Quem | Efeito |
|------|------|--------|
| `GET /motoclubes?busca=&cursor=` | Logado | Lista de clubes ativos ordenada por distância da cidade do usuário, depois por `totalMembros` |
| `GET /motoclubes/:slug` | Logado | Página: dados, números, líder hidratado (com `seguidoPorMim`), 8 membros de amostra, próximos 3 rolês do clube, `meuPapel` (`lider` \| `membro` \| null) |
| `GET /motoclubes/:slug/membros?busca=&filtro=todos\|sigo\|nao_sigo&cursor=` | Logado | Lista de 30 em 30. Ordem: líder, com cargo, `entrouEm` asc |
| `GET /motoclubes/:slug/roles?tipo=proximos\|realizados&cursor=` | Logado | Rolês do clube (respeita `soMembros`) |
| `GET /motoclubes/:slug/fotos?cursor=` | Logado | Posts com marca do clube, paginados |
| `PATCH /motoclubes/:slug` `{ brasaoUrl?, capaUrl?, descricao?, instagram? }` | Líder | Edita |
| `POST /motoclubes/:slug/convites` `{ usuarioId }` | Líder | Convida (§4.1) |
| `GET /motoclubes/:slug/convites` | Líder | Convites pendentes |
| `DELETE /motoclubes/:slug/convites/:id` | Líder | Cancela |
| `GET /motoclubes/:slug/convidaveis?busca=` | Líder | Busca de usuários (053) marcando `membroDe` e quem o líder segue primeiro |
| `PATCH /motoclubes/:slug/membros/:uid` `{ cargo }` | Líder | Edita o cargo |
| `DELETE /motoclubes/:slug/membros/:uid` | Líder (outro) ou o próprio (sair) | Remove ou sai (§4.2) |
| `POST /motoclubes/:slug/lideranca` `{ usuarioId }` | Líder | Transfere |

### 5.3 Convites do usuário

| Rota | Efeito |
|------|--------|
| `GET /motoclube/convites` | Meus convites pendentes, com o clube hidratado |
| `PATCH /motoclube/convites/:id` `{ acao: 'aceitar' \| 'recusar' }` | Responde |

### 5.4 Ajustes em rotas existentes

- `GET /perfil` e `GET /usuarios/:uid`: campo `motoclube` (resumo da §3.4).
- DTOs de autor e participante (`AutorPost`, `RoleCriadorResumo`, participantes, card de piloto, autor de story): campo `motoclube: { slug, sigla, brasaoUrl } | null`.
- `POST /roles` e `PATCH /roles/:id`: aceitam `motoclubeId` e `soMembros` (§4.4).
- `POST /posts`: aceita marca `motoclube` (§4.3). Curtir, comentar e story checam o vínculo.
- `POST /moderacao/denuncias`: aceita `alvoTipo = 'motoclube'`.

---

## 6. Push e inbox

| Evento | Para quem | Push | Inbox | `url` |
|--------|-----------|------|-------|-------|
| Convite recebido | Convidado | Sim | Sim | `/perfil/motoclube` |
| Convite aceito | Líder | Sim | Sim | `/motoclubes/[slug]/membros` |
| Liderança transferida | Novo líder | Sim | Sim | `/motoclubes/[slug]` |
| Novo rolê do clube | Membros (menos o líder) | Sim | Sim | `/roles/[id]` |
| Curtida ou comentário em foto do clube | Autor | Como no post de perfil (057) | Como hoje | Tela da foto |
| Saída, remoção, foto nova | — | Não | Não | — |

Os tipos novos entram na allowlist da inbox (068).

---

## 7. Front

### 7.1 Página `/motoclubes/[slug]`

De cima para baixo:

1. Capa, brasão, nome, sigla, cidade/UF, "Fundado em {ano}".
2. Números: **motociclistas · rolês realizados · km juntos**.
3. **Card do líder** em destaque: avatar, nome, moto, selo "Líder", botão Seguir. O toque leva ao perfil.
4. **Membros:** grade com 8 avatares e o botão "Ver todos ({N})".
5. **Próximos rolês do clube** (até 3) e o link "Ver rolês realizados".
6. **Fotos:** grade paginada. Para membros, o botão "Publicar foto".
7. **Sobre:** descrição e Instagram.
8. Botão **Compartilhar** (copia o link).

Ações por papel:
- Líder: "Convidar membros", "Editar clube", "Gerenciar membros" (abre a lista completa com o menu ⋮).
- Membro: "Sair do clube" no menu ⋮ do cabeçalho.
- Todos: "Denunciar clube" no menu ⋮.

`semLider`: o card do líder vira "Clube sem líder no momento".

### 7.2 Lista de membros `/motoclubes/[slug]/membros`

- Campo de busca (nome, apelido) e chips **Todos / Quem eu sigo / Quem não sigo**.
- Linha: avatar, nome, moto (ou selo Mochilinha), cargo, "membro desde {mês/ano}", botão Seguir.
- Menu ⋮ por membro, só para o líder: editar cargo, remover, transferir liderança.
- Paginação infinita de 30.

### 7.3 Selo e brasão

- **Perfil** (`CartaoPiloto` e perfil próprio): selo grande abaixo do nome, com brasão, nome do clube e cargo (ou "Líder"). O toque leva à página do clube.
- **Brasão pequeno ao lado do nome:**
  - **aparece:** card de piloto (busca, `/pilotos`, seguidores, seguindo), participantes do rolê, autor no feed e stories;
  - **não aparece:** comentários e mensagens.

### 7.4 Convites

- Perfil público de usuário sem clube, visto pelo líder: botão "Convidar para o {sigla}". Para quem já tem clube, o botão não aparece.
- `/motoclubes/[slug]/convidar`: busca de pilotos com quem o líder segue primeiro. Quem já tem clube aparece como "Membro de {sigla}", com o botão desabilitado. Lista de convites pendentes com "Cancelar".
- `/perfil/motoclube`: meus convites (aceitar, recusar, com o clube em destaque). Se houver mais de um, um aviso explica que aceitar um cancela os outros. Para quem já é membro, a tela mostra o clube atual e "Sair do clube".

### 7.5 Descoberta

- `/motoclubes`: busca por nome ou sigla e lista de cards (brasão, nome, cidade/UF, membros, distância).
- Card "Motoclubes perto de você" no topo de `/pilotos`.
- Atalho "Motoclubes" no Perfil.

### 7.6 Rolê do clube

- Criar e editar rolê: só para o líder, o switch "Rolê do {sigla}" e, ligado, o switch "Só membros".
- O card do rolê e o feed mostram o brasão. Rolê exclusivo aberto por quem é de fora mostra "Rolê exclusivo do {sigla}", com link para a página do clube.

### 7.7 Galeria

- "Publicar foto" reaproveita o fluxo de `perfil/fotos/nova`, com a marca do clube já preenchida.
- A tela da foto reaproveita `TelaPostFoto`. `AcoesPost` esconde curtir, comentar e story para quem não é membro. O `ChipMarcaPost` leva à página do clube.

### 7.8 Admin `/admin/motoclubes`

- Lista com busca, filtros por status e "sem líder" (com alerta).
- Formulário de cadastro e edição com upload de brasão e capa, busca de usuário para o líder e botão "Arquivar" com confirmação.

### 7.9 Storage

- `motoclubes/{motoclubeId}/brasao.jpg` e `motoclubes/{motoclubeId}/capa.jpg`, redimensionados no navegador como o avatar. Upload pela API ou com regra que só aceita o líder ou o admin.
- As fotos da galeria seguem `posts/{uid}/` (são posts do autor).

---

## 8. Critérios de aceite

| ID | Critério |
|----|----------|
| **MC1** | Testes sem rede cobrem slug (acentos, colisão), limites de sigla, cargo, descrição e Instagram, todas as transições de convite e a ordenação de membros |
| **MC2** | Repositórios criam, leem e listam. `users.motoclube` e `totalMembros` ficam coerentes depois de cada transação |
| **MC3** | Não admin recebe 403. Criar com líder que já tem clube dá 409. Arquivar encerra vínculos e limpa os selos |
| **MC4** | Clube arquivado dá 404. A lista de membros respeita busca, filtro, ordem, paginação e bloqueio |
| **MC5** | O admin cadastra o clube com brasão e líder e vê o alerta "sem líder" |
| **MC6** | A página mostra números, líder, 8 membros e "Ver todos". O compartilhar copia o link |
| **MC7** | Convidar quem tem clube dá 409. Recusar e convidar de novo funciona. Convite de mais de 30 dias não aceita. Aceitar cancela os outros convites |
| **MC8** | O líder não sai sem transferir. Último membro saindo arquiva. A transferência troca os papéis dos dois. Não líder não remove nem edita |
| **MC9** | Convite, aceite e transferência geram push e linha na inbox, mesmo sem token |
| **MC10** | Os fluxos de convidar, aceitar, recusar, sair, remover, cargo e transferir funcionam ponta a ponta no app |
| **MC11** | Apagar conta de membro decrementa o total. Apagar conta do líder marca `semLider` |
| **MC12** | O selo aparece no perfil e o brasão nas listas da §7.3, e não em comentários nem mensagens |
| **MC13** | Entrar no clube gera atividade para os seguidores |
| **MC14** | `/motoclubes` ordena por distância e busca por sigla. Os cards de entrada levam à tela |
| **MC15** | Quem não é membro não publica, não curte, não comenta nem manda para o story (403). O líder apaga foto de outro membro |
| **MC16** | Membro publica foto e ela aparece na galeria. Quem não é membro vê a foto sem os botões |
| **MC17** | A denúncia de clube cai na fila da moderação |
| **MC18** | Só o líder marca rolê do clube. Rolê `soMembros` some para quem é de fora e mostra "Rolê exclusivo" pelo link. Membro que sai perde a confirmação nos rolês exclusivos futuros |
| **MC19** | Rolês realizados e km juntos batem com a regra da §4.5, inclusive depois de editar ou apagar um rolê. Novo rolê do clube manda push para os membros |
| **MC20** | Switches só para o líder. Brasão no card e no feed. As seções de rolês da página funcionam |

---

## 9. Ordem e arquivos previstos

Ordem:
- **Fase 1:** MC1 → MC2 → MC3 → MC4 → MC5 → MC6
- **Fase 2:** MC7 → MC8 → MC9 → MC10 → MC11
- **Fase 3:** MC12 → MC13 → MC14 → MC15 → MC16 → MC17
- **Fase 4:** MC18 → MC19 → MC20

Arquivos:
- **Back:**
  - `functions/src/types/motoclube.ts`;
  - `lib/motoclube.ts`, `lib/convite-motoclube.ts`, `lib/estatisticas-motoclube.ts`;
  - `repositories/{interfaces,firestore}/*motoclube*`;
  - `routes/{motoclubes,admin-motoclubes}.ts`;
  - ajustes em `routes/{perfil,usuarios,roles,posts,atividades,moderacao}.ts`, `lib/notificacoes.ts`, `types/{notificacao-inbox,atividade,post-foto,moderacao,role,usuario}.ts`;
  - `firestore.indexes.json`.
- **Front:**
  - `src/app/(app)/motoclubes/{page.tsx,[slug]/{page.tsx,membros,convidar}}`;
  - `src/app/(app)/perfil/motoclube`;
  - `src/app/(app)/admin/motoclubes` (ou junto às telas admin existentes);
  - `CartaoPiloto.tsx`, `AcoesPost.tsx`, `ChipMarcaPost.tsx`, `RoleCard.tsx`;
  - criar e editar rolê;
  - `/pilotos`;
  - componente novo `BrasaoMotoclube`.
- **Storage:** `storage.rules` para `motoclubes/`.

---

## 10. Pontos a confirmar na implementação

- **Foto da galeria no perfil do autor:** como é um post de foto com marca, ela também aparece nas fotos do perfil do autor, como as fotos marcadas em local ou evento. Se não for desejado, filtrar a marca `motoclube` da grade do perfil.
- **Onde fica o admin:** conferir se as telas admin existentes (`metricas`, `moderacao`, `aprovacoes`) têm um menu comum para incluir "Motoclubes".
- **Geocode da sede:** usar a rota `geocode` existente no cadastro. Clubes sem coordenada vão para o fim da lista de `/motoclubes`.
- **Privacidade:** a política de privacidade (`/privacidade`) precisa citar o vínculo com o clube como dado público.
