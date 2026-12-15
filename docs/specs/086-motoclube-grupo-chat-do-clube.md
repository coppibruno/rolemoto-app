# SPEC 086 — Motoclube e Grupo, chat do clube e AVISO

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-15
> **Origem:** o motoclube (SPEC 078 / 080) só tem entrada por convite e não tem canal de comunicação. Agora ele se divide em **Motoclube** (só por convite, como hoje) e **Grupo** (a pessoa pode solicitar entrada), e todo clube ganha um **chat fixo** com modo aberto/fechado e mensagens do tipo **AVISO**, que geram uma notificação chamativa. O objetivo é centralizar os comunicados de rolês e do clube.
> **Estende:** SPEC 078 (Motoclube) e SPEC 080 (Organizador).
> **Backend:** Cloud Function `api` (rotas `motoclubes`, nova `clubechat`), `lib/notificacoes.ts`, script de migração.
> **App nativo:** não precisa de versão nova. O AVISO usa o canal de push atual, `rolemoto_push`.

Nesta spec, **clube** é o termo genérico para Motoclube ou Grupo.

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Uma entidade só:** a coleção `motoclubes` ganha `tipo: "motoclube" \| "grupo"`. Telas, cargos, vínculo com rolês e eventos são reaproveitados |
| Q2 | **Migração:** todos os clubes atuais viram `tipo: "motoclube"`, exceto **Clube \| Off-Road / Trilha** e **RidersBnu**, que viram `grupo` pelo script desta spec (seção 9) |
| Q3 | **O líder pode trocar o tipo** nas configurações. Ao passar de Grupo para Motoclube, as solicitações pendentes são recusadas automaticamente |
| Q4 | **Uma pessoa pode estar em no máximo 1 Motoclube e em quantos Grupos quiser** |
| Q5 | **No Grupo, toda solicitação precisa ser aprovada** pelo líder ou por um admin. Não existe grupo de entrada livre |
| Q6 | **O Grupo também aceita convite** do líder e dos admins, além da solicitação |
| Q7 | **Os dois tipos aparecem na busca.** O Motoclube mostra "Entrada só por convite", sem botão. O Grupo mostra o botão "Solicitar participação" |
| Q8 | **Chat, modo aberto/fechado e AVISO valem para os dois tipos** |
| Q9 | **Chat fixo:** os chats de clube ficam no topo de Mensagens, com o Motoclube antes dos Grupos e os Grupos ordenados pela última mensagem. Enquanto a pessoa for membro, ela não consegue apagar nem arquivar esse chat |
| Q10 | **Chat fechado:** só o líder e os admins escrevem. Os outros membros veem a faixa "Só a diretoria envia mensagens aqui" no lugar do campo de texto |
| Q11 | **AVISO:** só o líder e os admins enviam, mesmo com o chat aberto |
| Q12 | **O chat começa fechado**, tanto nos clubes novos quanto nos que já existem |
| Q13 | **Quem entra vê o histórico inteiro.** Quem sai perde o acesso na hora |
| Q14 | **Papel novo `admin`** no clube. Os papéis ficam `lider` (único), `admin` e `membro`. O líder promove e rebaixa admins. O `cargo` continua sendo só um rótulo |
| Q15 | **O chat do clube usa uma coleção própria** e não mexe em `conversas` (1:1) |
| Q16 | **Sem canal Android novo.** O AVISO usa o `rolemoto_push` com o título chamativo `Alerta (NomeDoClube)` |
| Q17 | **Qualquer piloto cria Grupo**, com limite de 3 Grupos como líder. Para criar Motoclube continua sendo preciso ter `criarMotoclube` |
| Q18 | **Trocar Grupo → Motoclube** exige `criarMotoclube` e fica bloqueado se algum membro já estiver em outro Motoclube. A tela lista quem está impedindo |
| Q19 | **Texto do push.** AVISO: título `Alerta (RidersBnu)`, corpo com o texto. Mensagem normal: título `RidersBnu`, corpo `Fulano: texto` |
| Q20 | **AVISO no chat:** balão de largura total, cor de alerta, ícone ⚠️ e etiqueta "AVISO". O último aviso fica numa faixa fixa no topo do chat por 7 dias, e tocar nela rola até ele |
| Q21 | **Botão "Ciente 👍" só no AVISO.** O líder e os admins veem "Ciente: 18 de 32" e a lista de quem confirmou e de quem não confirmou. Mensagem normal não tem reação na primeira versão |
| Q22 | **O membro pode silenciar o chat do clube.** Isso corta o push das mensagens normais, mas o **AVISO sempre notifica** |
| Q23 | **Push agrupado:** as mensagens normais do mesmo clube substituem a notificação anterior ("RidersBnu · 5 novas mensagens") |
| Q24 | **O AVISO entra no inbox de Notificações.** A mensagem normal não entra |
| Q25 | **O AVISO pode ter um rolê ou evento do clube anexado** (opcional), que aparece como card clicável |
| Q26 | **Mensagens de sistema** (linha cinza, sem push): rolê ou evento do clube criado, membro entrou ou saiu, chat aberto ou fechado |
| Q27 | **Só texto na primeira versão**, até 1000 caracteres. Sem foto, áudio ou resposta a mensagem |
| Q28 | **Apagar:** o autor apaga a própria mensagem e o líder ou admin apaga qualquer uma. No lugar fica "Mensagem apagada". Não há edição |
| Q29 | **Solicitação:** mensagem opcional de até 200 caracteres. O líder e os admins recebem push e respondem na tela "Solicitações". A solicitação expira em 30 dias. Quem foi recusado espera 7 dias para pedir de novo. O solicitante recebe push só se for aprovado |
| Q30 | **Navegação:** "Motoclubes" vira **"Clubes"**, com as abas Motoclubes \| Grupos. Ao criar, primeiro se escolhe o tipo. No perfil, o Motoclube continua em destaque e os Grupos aparecem numa lista menor |
| Q31 | **O Grupo herda tudo o que o Motoclube tem** (rolês e eventos do clube, "só membros", pushes, cargo, liderança, fotos, km). Muda só a forma de entrar e o selo "Grupo" |
| Q32 | **No chat do clube, o bloqueio não esconde mensagens.** Ele continua valendo para o 1:1 e o perfil |
| Q33 | **Clube arquivado:** o chat vira somente leitura e sai do topo. **Sem líder:** ninguém manda AVISO, e os admins continuam escrevendo |
| Q34 | **Limite de 10 AVISOs por dia por clube.** O 11º é recusado com mensagem clara |
| Q35 | **Tocar no push** abre o chat do clube. No AVISO, a tela já rola até ele |
| Q36 | **Migração por script** com `--dry-run` (seção 9). Ninguém vira admin automaticamente |

## 2. Recorte

### 2.1 O que entra
- Campo `tipo` no clube, troca de tipo e regras de entrada (convite × solicitação).
- Papel `admin` no clube.
- Solicitação de entrada no Grupo (criar, aprovar, recusar, cancelar, expirar).
- Pessoa em 1 Motoclube e em N Grupos (`users.grupos`).
- Chat do clube: mensagens normais, AVISO, mensagens de sistema, modo aberto/fechado, "Ciente", silenciar, apagar, não lidas e chats fixados em Mensagens.
- Push e inbox do AVISO e da mensagem normal, além dos pushes da solicitação.
- Tela "Clubes" com abas, criação com escolha de tipo e perfil com os Grupos.
- Script de migração.

### 2.2 O que não entra
- Fotos, áudio, resposta a mensagem, reações em mensagens normais e edição.
- Grupo de entrada livre (sem aprovação).
- Link de convite.
- Canal Android novo.
- Chat de rolê.

## 3. Dados

### 3.1 `motoclubes` (alteração)
| Campo | Tipo | Observação |
|---|---|---|
| `tipo` | `"motoclube" \| "grupo"` | obrigatório; leituras sem o campo tratam como `motoclube` até a migração rodar |
| `chatAberto` | `boolean` | padrão `false` |
| `totalAdmins` | `number` | opcional, para exibição |

### 3.2 `membrosmotoclube` (alteração)
- `papel: "lider" | "admin" | "membro"`.
- `chatSilenciado: boolean` (padrão `false`).
- `ultimaLeituraChatEm: Timestamp | null`. As não lidas são calculadas comparando com `motoclubes/{id}/chat.ultimaMensagemEm` (seção 3.5).

### 3.3 `users` (alteração)
- `users.motoclube` continua guardando o resumo do **único** Motoclube (id, slug, nome, sigla, brasaoUrl, papel, cargo).
- Novo: `users.grupos: ResumoClube[]`, com o mesmo formato do resumo, um item por Grupo.
- `tenhoClube` passa a significar "estou em um Motoclube". Para Grupos, conta `users.grupos.length`.
- Todos os pontos que sincronizam `users.motoclube` (entrada, saída, cargo, liderança, edição do clube, arquivamento, apagar conta) passam a sincronizar também `users.grupos` quando `tipo === "grupo"`. Centralizar numa função `sincronizarResumoClube(uid)`.

### 3.4 `solicitacoesclube` (nova)
Id do doc: `{clubeId}_{usuarioId}`, para garantir no máximo uma solicitação ativa por pessoa.
| Campo | Tipo |
|---|---|
| `clubeId`, `usuarioId` | `string` |
| `mensagem` | `string \| null` (≤ 200) |
| `status` | `"pendente" \| "aprovada" \| "recusada" \| "cancelada" \| "expirada"` |
| `respondidaPor` | `string \| null` |
| `criadaEm`, `respondidaEm`, `expiraEm` | `Timestamp` (`expiraEm` = criada + 30 dias) |

Para respeitar a carência de 7 dias depois de uma recusa, verificar `respondidaEm` do doc com `status: "recusada"`.

### 3.5 Chat do clube (nova)
- `motoclubes/{clubeId}/chat/estado` (doc único): `ultimaMensagemEm`, `ultimaMensagemTexto`, `ultimaMensagemAutorId`, `ultimaMensagemTipo`, `ultimoAvisoId`, `ultimoAvisoEm`, `avisosHoje: {data: "YYYY-MM-DD", total: number}`.
- `motoclubes/{clubeId}/mensagens/{id}`:

| Campo | Tipo | Observação |
|---|---|---|
| `tipo` | `"normal" \| "aviso" \| "sistema"` | |
| `autorId` | `string \| null` | `null` em `sistema` |
| `texto` | `string` | ≤ 1000; em `sistema`, o texto já pronto |
| `evento` | `{tipo: "role_criado" \| "evento_criado" \| "entrou" \| "saiu" \| "chat_aberto" \| "chat_fechado", refId?: string} \| null` | só em `sistema` |
| `anexo` | `{tipo: "role" \| "evento", id: string, titulo: string, capaUrl: string \| null, data: Timestamp} \| null` | só em `aviso` |
| `cientes` | `string[]` | só em `aviso`; uids |
| `apagada` | `boolean` | quando `true`, o texto e o anexo são apagados no servidor |
| `apagadaPor` | `string \| null` | |
| `criadaEm` | `Timestamp` | |

Índice: `mensagens` por `criadaEm desc`.

As regras do Firestore continuam negando acesso direto ao cliente. Tudo passa pela API, como hoje.

## 4. Regras

### 4.1 Permissões
| Ação | Líder | Admin | Membro |
|---|---|---|---|
| Convidar | ✔ | ✔ | — |
| Aprovar ou recusar solicitação (Grupo) | ✔ | ✔ | — |
| Remover membro | ✔ | ✔ (só membros, não admins) | — |
| Promover ou rebaixar admin | ✔ | — | — |
| Editar dados do clube, trocar tipo, abrir ou fechar chat | ✔ | — | — |
| Passar liderança | ✔ | — | — |
| Escrever com o chat fechado | ✔ | ✔ | — |
| Escrever com o chat aberto | ✔ | ✔ | ✔ |
| Enviar AVISO | ✔ | ✔ (não se `semLider`, ver Q33) | — |
| Ver a lista de "Ciente" | ✔ | ✔ | só o próprio estado |
| Apagar mensagem de outra pessoa | ✔ | ✔ | — |

Hoje `PATCH /:slug/membros/:uid`, `DELETE /:slug/membros/:uid` e `POST /:slug/convites` checam "é líder". Essa checagem passa a usar uma função `podeGerirMembros(papel)` (`lider` ou `admin`).

### 4.2 Entrada
- **Motoclube:** só por convite (como hoje). Aceitar o convite falha com 409 se a pessoa já estiver em outro Motoclube.
- **Grupo:** convite ou solicitação. Se a pessoa tiver solicitação pendente e for convidada, aceitar o convite fecha a solicitação como `aprovada`.
- **Limites:** 1 Motoclube, Grupos ilimitados como membro, até 3 Grupos como líder (`LIMITE_GRUPOS_LIDER = 3`).
- Ao entrar ou sair: mensagem de sistema no chat, sincronização do resumo e `totalMembros` atualizado.

### 4.3 Solicitação
- Não pode solicitar quem já é membro, quem já tem solicitação pendente ou quem foi recusado há menos de 7 dias (a resposta traz a data a partir da qual pode pedir de novo).
- Não pode solicitar entrada em clube arquivado ou do tipo `motoclube`.
- Uma rotina agendada diária marca como `expirada` as pendentes com `expiraEm` no passado. Na leitura, a pendente vencida também é tratada como expirada.
- Ao trocar Grupo → Motoclube, as pendentes viram `recusada` sem push.

### 4.4 Troca de tipo
- **Grupo → Motoclube:** exige `criarMotoclube` no líder. Fica bloqueada (409, com a lista `{uid, nome}` dos impedimentos) se algum membro já tiver `users.motoclube` de outro clube, incluindo o próprio líder. Se passar, cada membro tem o resumo movido de `users.grupos` para `users.motoclube`.
- **Motoclube → Grupo:** sempre permitida. Cada membro tem o resumo movido de `users.motoclube` para `users.grupos`.
- Tudo numa transação ou em lotes. Se algo falhar no meio, rodar a função de sincronização de novo resolve, porque ela é idempotente.

### 4.5 Chat
- **Enviar:** valida o papel × `chatAberto` (Q10), o texto (1 a 1000 caracteres, sem só espaços) e o status do clube (arquivado → 409). Atualiza `chat/estado`.
- **AVISO:** valida o papel (Q11 e Q33) e o limite diário (Q34, contado em `chat/estado.avisosHoje`, com o dia no fuso `America/Sao_Paulo`). Um anexo, se houver, precisa ser rolê ou evento com `motoclubeId` igual ao do clube. Grava `ultimoAvisoId` e `ultimoAvisoEm`.
- **Faixa do último aviso:** aparece se `ultimoAvisoEm` tiver menos de 7 dias e a mensagem não tiver sido apagada.
- **Ciente:** idempotente (`arrayUnion`). Só membros ativos e só em mensagens `aviso`.
- **Apagar:** pelo autor, pelo líder ou pelo admin. Zera `texto` e `anexo` e marca `apagada`. Se for o último aviso, a faixa some.
- **Abrir ou fechar:** só o líder. Gera uma mensagem de sistema.
- **Mensagens de sistema automáticas:** criar rolê ou evento com `motoclubeId` (o push `role_motoclube`/`evento_motoclube` atual continua o mesmo), entrar, sair (inclui removido) e abrir ou fechar.
- **Bloqueio:** ignorado no chat do clube (Q32).
- **Arquivado:** leitura permitida aos ex-membros com `motivoEncerramento: "arquivado"`, sem envio. O chat sai do topo e vai para o fim da lista como "Arquivado".
- **Acesso:** só membro com `status: "ativo"` (ou o caso arquivado acima). Quem saiu recebe 403.

### 4.6 Não lidas
- O chat do clube conta como não lido quando `chat/estado.ultimaMensagemEm > membro.ultimaLeituraChatEm` e a última mensagem não é do próprio usuário.
- A contagem "N novas" usa uma consulta `count()` em `mensagens` com `criadaEm > ultimaLeituraChatEm`, limitada a 99+.
- `GET /conversas/nao-lidas` passa a somar os chats de clube não lidos (inclusive os silenciados), para o selo do menu ficar coerente.
- Abrir o chat grava `ultimaLeituraChatEm = agora`.

## 5. API

### 5.1 Clube (`routes/motoclubes.ts`)
| Método | Rota | Observação |
|---|---|---|
| `POST` | `/motoclubes` | aceita `tipo`. `motoclube` exige `criarMotoclube`. `grupo` é liberado a qualquer piloto, respeitando `LIMITE_GRUPOS_LIDER` |
| `PATCH` | `/motoclubes/:slug` | aceita `tipo` e `chatAberto` (só o líder) |
| `PATCH` | `/motoclubes/:slug/membros/:uid` | aceita `papel: "admin" \| "membro"` (só o líder) |
| `POST` | `/motoclubes/:slug/solicitacoes` | `{mensagem?}` |
| `GET` | `/motoclubes/:slug/solicitacoes` | pendentes; líder e admin |
| `PATCH` | `/motoclubes/:slug/solicitacoes/:uid` | `{acao: "aprovar" \| "recusar"}`; líder e admin |
| `DELETE` | `/meu-motoclube/solicitacoes/:clubeId` | o solicitante cancela |
| `GET` | `/motoclubes?tipo=motoclube\|grupo` | lista por aba |
| `GET` | `/motoclubes/:slug` | passa a devolver `tipo`, `chatAberto`, `meuPapel` e `minhaSolicitacao: {status, podeSolicitarEm?} \| null` |

### 5.2 Chat do clube (`routes/clube-chat.ts`, montado em `/clubes/:clubeId/chat`)
| Método | Rota | Observação |
|---|---|---|
| `GET` | `/` | estado: `chatAberto`, `podeEscrever`, `podeAvisar`, `silenciado`, `ultimoAviso` (para a faixa) |
| `GET` | `/mensagens?antes=<cursor>` | 30 por página, da mais nova para a mais antiga; inclui `autor` (nome, foto, cargo) e, nos avisos, `cienteEu` e `totalCientes` |
| `POST` | `/mensagens` | `{tipo: "normal" \| "aviso", texto, anexo?: {tipo, id}}` |
| `DELETE` | `/mensagens/:id` | apagar |
| `POST` | `/mensagens/:id/ciente` | |
| `GET` | `/mensagens/:id/cientes` | líder e admin: `{cientes: Usuario[], pendentes: Usuario[]}` |
| `POST` | `/lido` | grava `ultimaLeituraChatEm` |
| `PATCH` | `/silenciar` | `{silenciado: boolean}` |

### 5.3 Mensagens (`routes/conversas.ts`)
- `GET /conversas` passa a devolver, **só na primeira página**, um bloco `clubes: ChatClubeResumo[]` antes das conversas 1:1. O Motoclube vem primeiro, depois os Grupos ordenados por `ultimaMensagemEm desc` e, por último, os arquivados.
- `ChatClubeResumo`: `clubeId`, `slug`, `nome`, `sigla`, `brasaoUrl`, `tipo`, `ultimaMensagemTexto` (prefixo "⚠️ AVISO: " quando for aviso), `ultimaMensagemEm`, `naoLidas`, `silenciado`, `arquivado`.
- `GET /conversas/nao-lidas`: soma os chats de clube (seção 4.6).

## 6. Push e inbox

Novos valores de `TipoPush`: `clube_aviso`, `clube_mensagem`, `clube_solicitacao`, `clube_solicitacao_aprovada`.

| Tipo | Para quem | Título | Corpo | Inbox | Observação |
|---|---|---|---|---|---|
| `clube_aviso` | todos os membros ativos menos o autor, **inclusive quem silenciou** | `Alerta ({nome})` | texto do aviso (cortado em ~180 caracteres); com anexo: `… · Rolê: {titulo}` | ✔ | `rolemoto_push`, `priority: high`, sem `tag` (cada aviso é uma notificação separada) |
| `clube_mensagem` | membros ativos menos o autor, **exceto os silenciados** | `{nome}` | `{Autor}: {texto}`; a partir da 2ª não lida: `{n} novas mensagens` | — | `android.notification.tag` e `apns-collapse-id` = `clube_{clubeId}`, para substituir a anterior; `n` = não lidas do destinatário |
| `clube_solicitacao` | líder e admins | `{nome}` | `{Fulano} quer entrar no grupo` | ✔ | |
| `clube_solicitacao_aprovada` | solicitante | `{nome}` | `Sua entrada no grupo foi aprovada` | ✔ | |

- `data` do push: `{tipo, clubeId, mensagemId}`. O toque abre `/clubes/{clubeId}/chat`, e no aviso inclui `?mensagem={id}` (Q35).
- Envio em lote com `sendEachForMulticast`, separando os tokens dos membros em blocos de 500.
- Mensagens de sistema não geram push.
- `clube_mensagem` não manda push para quem está com o chat aberto naquele momento, se houver jeito barato de saber. Se não houver, manda e o próprio app descarta a notificação em primeiro plano quando a rota atual for a do chat.

## 7. Front

### 7.1 Clubes (`/motoclubes` → rótulo "Clubes")
- A rota continua `/motoclubes` (para não quebrar links). O título e o menu passam a dizer "Clubes".
- Abas **Motoclubes | Grupos** (`?tipo=`). O botão "Criar" abre a escolha de tipo: Motoclube (só aparece com `criarMotoclube`) ou Grupo.
- `TelaNovoClube` recebe `tipo`. No Grupo, o brasão é opcional e o texto fala em "grupo".

### 7.2 Página do clube (`/motoclubes/[slug]`)
- Selo "Motoclube" ou "Grupo" junto ao nome.
- Para quem não é membro:
  - Motoclube: texto "Entrada só por convite".
  - Grupo, sem solicitação: botão "Solicitar participação", que abre um sheet com campo opcional de 200 caracteres.
  - Grupo, com solicitação pendente: "Solicitação enviada · Cancelar".
  - Grupo, recusado há menos de 7 dias: "Você poderá solicitar de novo em {data}".
- Para membros: botão **"Chat do clube"**.
- Para líder e admins: atalho **"Solicitações (n)"** no Grupo e no menu de gestão.
- Configurações (líder): tipo (com o erro da Q18 listando nomes), chat aberto ou fechado.

### 7.3 Membros (`/motoclubes/[slug]/membros`)
- Selo "Admin" no membro. No menu do membro (líder): "Tornar admin" ou "Remover admin".
- Admin vê "Remover", mas não para o líder nem para outros admins.

### 7.4 Solicitações (`/motoclubes/[slug]/solicitacoes`)
- Lista com foto, nome, moto, mensagem, data e os botões Aprovar e Recusar.

### 7.5 Mensagens (`/mensagens`)
- Seção fixa no topo com os chats de clube: brasão, nome, selo do tipo, prévia, hora, contador "N novas" e ícone de sino cortado quando silenciado. Os arquivados vão para o fim, esmaecidos.
- Esses itens não têm ação de apagar ou arquivar.

### 7.6 Chat do clube (`/clubes/[clubeId]/chat`)
- Cabeçalho com brasão, nome, total de membros e menu (Silenciar/Reativar, Ver clube).
- **Faixa do último aviso** (Q20) abaixo do cabeçalho, com ⚠️ e o início do texto. O toque rola até o aviso.
- Balões:
  - **Normal:** como o 1:1, com o nome do autor e o cargo/selo nas mensagens dos outros.
  - **AVISO:** largura total, fundo de alerta (token de cor de alerta do tema, que precisa funcionar nos modos claro e escuro), ⚠️ e a etiqueta "AVISO". Card do rolê ou evento se houver. Botão "Ciente 👍" (vira "Você está ciente ✓"). Líder e admins veem "Ciente: x de y", que abre a lista.
  - **Sistema:** linha centralizada cinza.
  - **Apagada:** "Mensagem apagada" em itálico.
- Toque longo na mensagem → "Apagar" (quando permitido).
- **Rodapé:**
  - Chat fechado e sem permissão: faixa "Só a diretoria envia mensagens aqui".
  - Líder e admins: campo de texto com o seletor **Mensagem | AVISO**. No AVISO, o campo muda de cor, aparece "Anexar rolê/evento" (lista os rolês e eventos futuros do clube) e o botão vira "Enviar aviso". Antes de enviar, uma confirmação: "Todos os membros vão receber um alerta."
  - Arquivado: "Este clube foi arquivado".
- Atualização por consulta periódica com o mesmo esquema de `useConversa` (intervalo e `visibilitychange`).
- Abrir com `?mensagem=` rola até ela e a destaca.
- Ao abrir e ao receber mensagens novas com a tela visível: `POST /lido`.

### 7.7 Perfil
- O Motoclube continua em destaque (brasão e cargo), como hoje.
- Abaixo dele, a lista "Grupos" com mini brasão e nome, que levam à página do grupo.

### 7.8 Notificações
- O inbox mostra `clube_aviso` com ícone ⚠️ e destaque. O toque segue a Q35.
- `useNotificacaoPush` / o roteamento do toque passa a tratar os 4 tipos novos.

## 8. Critérios de aceite

1. Clube criado como Grupo mostra "Solicitar participação" para quem não é membro. Motoclube mostra "Entrada só por convite".
2. Solicitar entrada num Grupo avisa o líder e os admins. Aprovar coloca a pessoa no grupo, em `users.grupos`, e gera uma mensagem de sistema no chat.
3. Recusar não manda push. Solicitar de novo antes de 7 dias mostra a data liberada.
4. Uma pessoa num Motoclube consegue entrar em 2 Grupos. Aceitar convite de um segundo Motoclube falha com mensagem clara.
5. O líder promove um admin. O admin convida, aprova, escreve com o chat fechado e manda AVISO, mas não muda as configurações.
6. Com o chat fechado, o membro vê a faixa e não consegue enviar (API devolve 403). Com o chat aberto, ele envia.
7. O AVISO chega com o título `Alerta ({nome})` mesmo para quem silenciou e aparece no inbox. A mensagem normal não chega para quem silenciou.
8. Três mensagens normais seguidas resultam em uma notificação só na bandeja, com "3 novas mensagens".
9. O AVISO aparece destacado, com a faixa no topo por 7 dias. "Ciente" atualiza o contador, que o líder vê com a lista de pendentes.
10. O 11º AVISO do dia é recusado.
11. O chat do clube aparece no topo de Mensagens, com o Motoclube primeiro, e não pode ser apagado.
12. Criar um rolê do clube gera a linha de sistema no chat e mantém o push `role_motoclube`.
13. Quem sai do clube não abre mais o chat (403) e o chat sai da lista dele.
14. A troca Grupo → Motoclube com um membro que já é de outro Motoclube é bloqueada e lista o nome dele.
15. Clube arquivado: chat somente leitura, no fim da lista.
16. Depois da migração, **Clube | Off-Road / Trilha** e **RidersBnu** aparecem na aba Grupos, os membros deles têm o clube em `users.grupos` e não em `users.motoclube`, e todos os chats começam fechados e vazios.
17. Modos claro e escuro, fonte grande e safe-area conferidos no **celular real** (skill `testar-celular`), incluindo receber o AVISO com o app em segundo plano e com a tela apagada.

## 9. Migração (`scripts/migrar-clube-tipo-grupo.mjs`)

- Parâmetros: `--dry-run` (padrão: só imprime) e `--executar`. Usa as mesmas credenciais dos outros scripts em `scripts/`.
- Passos:
  1. Em todos os `motoclubes` sem `tipo`: `tipo: "motoclube"`, `chatAberto: false`.
  2. Procura por `nome` exato **"Clube | Off-Road / Trilha"** e **"RidersBnu"**. Se algum nome não tiver **exatamente 1** resultado, o script para sem gravar nada e imprime o que encontrou.
  3. Nesses dois: `tipo: "grupo"`. Para cada membro ativo, move o resumo de `users.motoclube` para `users.grupos` (se `users.motoclube.id` for esse clube). Se o mesmo usuário estiver nos dois, os dois entram em `users.grupos`.
  4. Para cada clube, cria `chat/estado` vazio se ainda não existir.
  5. Ninguém vira `admin`.
- É idempotente: rodar duas vezes não duplica nada.
- O relatório final mostra quantos clubes foram marcados, os dois convertidos (id, slug, membros) e os usuários alterados.
- Ordem de deploy: functions e front novos primeiro (eles tratam clube sem `tipo` como `motoclube`), depois o script com `--dry-run`, e o `--executar` só depois da revisão.

## 10. Ordem e arquivos previstos

1. **Tipos e repositório:** `functions/src/types/motoclube.ts` (`tipo`, `chatAberto`, `PapelMotoclube` com `admin`, `SolicitacaoClube`, `MensagemClube`), `types/usuario.ts` (`grupos`), `types/notificacao.ts` (novos `TipoPush`), `repositories/firestore/firestore-motoclube.repository.ts`, novo `firestore-clube-chat.repository.ts`, novo `firestore-solicitacao-clube.repository.ts`.
2. **Regras de negócio:** `lib/motoclube.ts` (permissões, limites, validação de tipo), `lib/motoclube-servico.ts` (`sincronizarResumoClube`, troca de tipo, entrada por solicitação, mensagens de sistema), novo `lib/clube-chat.ts` (validações e limite de avisos), com testes unitários.
3. **Rotas:** `routes/motoclubes.ts`, novo `routes/clube-chat.ts`, `routes/conversas.ts` (bloco `clubes` e não lidas).
4. **Push:** `lib/notificacoes.ts` (os 4 tipos, `tag` e collapse do `clube_mensagem`), `lib/notificacao-inbox.ts`.
5. **Rotina agendada:** expiração das solicitações (junto das rotinas diárias que já existem).
6. **Índices:** `firestore.indexes.json` (`mensagens` por `criadaEm`; `solicitacoesclube` por `clubeId + status + criadaEm`).
7. **Front:** `src/app/(app)/motoclubes/*` (abas, tipo, solicitações, membros, configurações), novo `src/app/(app)/clubes/[clubeId]/chat`, `src/app/(app)/mensagens/components/TelaMensagens.tsx`, perfil, roteamento do toque no push e inbox.
8. **Script de migração** (seção 9).
9. Testes unitários e de rota. Teste no celular real. Sobe para a main só quando o Bruno pedir.
