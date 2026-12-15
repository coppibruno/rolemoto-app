# SPEC 084 — Marketplace (classificados de moto com chat próprio)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-14
> **Origem:** a galera já compra e vende moto, capacete, jaqueta e peça entre si, mas faz isso fora do app (OLX, grupos de WhatsApp, Facebook). O Marketplace traz esses classificados para dentro do Rolemoto, como no Facebook Marketplace: o app mostra o anúncio, o comprador toca em "Tenho interesse" e cai num chat próprio com o vendedor. O app não cobra nada nem processa pagamento.
> **Backend:** Cloud Function `api`. Rotas novas `/marketplace/*`. Trigger de moderação por IA (OpenAI) e tarefas agendadas de expiração e limpeza. Script de importação do catálogo FIPE.
> **Coleções:** novas `marketplaceanuncios/{id}`, `marketplaceconversas/{id}`, `marketplaceconversas/{id}/mensagens/{id}`, `marketplacesalvos/{uid}_{anuncioId}`, `marketplacemarcas/{id}`, `marketplacemodelos/{id}`, `marketplacecontadores/{uid}`. Leitura de `usersbloqueio`. Config `config/marketplace`. Storage: `marketplace/anuncios/{id}/{n}.jpg`, `marketplace/conversas/{id}/{msgId}.jpg`
> **Secret:** `OPENAI_API_KEY` (Firebase `defineSecret`)
> **Depende de:** SPEC 069 (denúncia e bloqueio), DM de `/mensagens` (componentes visuais), `/moderacao`, `lib/notificacoes.ts` (push), `lib/deep-link-nativo.ts` + App Links/Universal Links

## 0. Entregas

| Entrega | Escopo |
|---------|--------|
| **E1 — Anúncios** | Criar e editar anúncio, catálogo FIPE de marcas e modelos, moderação por IA, fila de admin, vitrine com busca e filtros, Meus anúncios, Salvos, denúncia, expiração e limpeza |
| **E2 — Chat do marketplace** | "Tenho interesse" com mensagem pronta, caixa separada Comprando / Vendendo, foto no chat, push, bloqueio e denúncia, atalhos de reservado e vendido |
| **E3 — Link mágico** | Página pública `/m/[id]` com preview, `/m/` nos App Links (Android) e Universal Links (iOS). **Exige nova versão do app** |

Tudo fica atrás de `config/marketplace.ativo` (**desligada**, admins sempre veem). Cada entrega termina com teste no celular real (skill `testar-celular`). A chave só é ligada para todos quando o Bruno pedir, depois das três entregas.

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Só classificados.** O app mostra anúncio e chat. Pagamento, entrega e retirada são combinados entre as pessoas. Sem checkout, escrow nem taxa |
| Q2 | Qualquer usuário logado anuncia **como pessoa**. Vitrine de loja fica fora da v1 |
| Q3 | **Grátis.** Até **5 anúncios novos por dia** por pessoa. Sem destaque pago |
| Q4 | Árvore de categorias fixa em 2 níveis (seção 2). Tamanho vale para Capacetes, Vestuário e Proteção |
| Q5 | Marca e modelo de **Motos** vêm da **FIPE** (API Parallelum v2, `motorcycles`), importada para coleções próprias por script mensal. As marcas mais vendidas vêm primeiro na lista, e "Outro (digitar)" serve de escape |
| Q6 | **Chat separado do DM**: caixa própria, uma conversa por **anúncio × comprador**, com o card do anúncio fixo no topo e abas **Comprando / Vendendo**. Reaproveita componentes visuais do DM, mas com coleção e rotas próprias |
| Q7 | **"Tenho interesse"** mostra a mensagem pronta e editável "Olá, ainda está disponível?" e chips rápidos ("Aceita troca?", "Qual o menor preço?", "Onde posso ver?"). Enviar cria a conversa, avisa o vendedor por push e abre o chat. Com a conversa já existente, o botão vira **"Ver conversa"** |
| Q8 | Entradas: **"Vender um item"** na folha ➕ Incluir, atalho **🛒 Marketplace** no topo do Início (com selo de não lidas do chat do marketplace) e rota `/marketplace`. O menu inferior não muda |
| Q9 | O anúncio leva **cidade/UF** e coordenada **arredondada (~1 km)**, nunca o endereço. A vitrine filtra por raio: **100 km** por padrão, com opções 25/50/100/300/Brasil. **"Envio para todo o Brasil"** faz o anúncio aparecer em qualquer raio |
| Q10/Q15 | Sem beta por usuário. A chave global `config/marketplace.ativo` começa desligada em produção, e **admins sempre veem**. Ligar para todos só quando o Bruno pedir, sem novo deploy |
| Q11/Q18 | **Moderação por IA antes de publicar.** O anúncio nasce **Em análise**, a IA aprova ou recusa, e a recusa da IA vai para os **admins** decidirem (detalhes na seção 4) |
| Q12 | Estados: **Em análise, Ativo, Reservado, Vendido, Pausado, Expirado, Recusado**. Expira em **30 dias** sem renovar, com push 3 dias antes e renovação em 1 toque. Ao marcar Vendido, o vendedor pode indicar **para quem** vendeu (uma das conversas), opcionalmente. Avaliação de vendedor fica fora da v1 |
| Q13 | **1 a 10 fotos**, comprimidas no aparelho (~1600 px no maior lado). A primeira é a capa e dá para reordenar. Sem vídeo |
| Q14/Q28 | **Link mágico** `/m/[id]`: abre o app se ele estiver instalado. Sem o app, abre a página pública com preview (foto, título, preço, cidade). "Tenho interesse" no navegador pede login e segue no PWA, ou sugere baixar o app. Anúncio fora de Ativo/Reservado mostra "Anúncio indisponível" (Vendido mostra a tarja por 7 dias, Q30) |
| Q16 | A IA recebe título, descrição, categoria, preço, campos e **fotos** (visão, baixa resolução). Ela verifica: (1) é item de moto/motociclismo; (2) não está na lista de proibidos; (3) foto condiz com o texto; (4) sem telefone, link ou conteúdo ofensivo. **Categoria errada não é motivo de recusa**: a IA só sugere a certa |
| Q17 | A chave fica no secret `OPENAI_API_KEY`, e o modelo em `config/marketplace.modeloIa`, para trocar sem deploy. O padrão é o modelo pequeno/barato atual da OpenAI com visão |
| Q19 | **Edição de anúncio já aprovado publica na hora.** Se título, descrição, fotos ou categoria mudarem, a IA reavalia **em segundo plano**. Se recusar, o anúncio vai para a fila dos admins e **continua no ar** até um admin decidir. Preço e estado não passam pela IA |
| Q20 | A fila de admin fica numa aba **"Marketplace"** em `/moderacao`, com as recusas da IA, as falhas da IA e as **denúncias** de anúncios no ar. Denúncia não auto-oculta: o admin decide |
| Q21 | Limites: **5 novos por dia** e **30 ativos** (Em análise + Ativo + Reservado + Pausado) por pessoa. Reenvio depois de recusa não conta no limite diário |
| Q22 | Campos de **Motos** (seção 3). **Não mostra preço FIPE** em lugar nenhum. A FIPE é só o catálogo de marca e modelo |
| Q23 | Campos dos demais itens: título, preço, condição, cidade, descrição, envio para o Brasil, aceita troca e preço negociável. Tamanho nas categorias de vestir. Marca do item é texto livre opcional |
| Q24 | **Sem campo de telefone ou WhatsApp.** A IA recusa telefone ou link no texto. Dentro do chat, as pessoas trocam o que quiserem |
| Q25 | Chat: texto + **1 foto por mensagem**, sem áudio. Push a cada mensagem, agrupado em sequência. Polling (5 s com a conversa aberta, 30 s na lista). **Bloquear** e **Denunciar** respeitam `usersbloqueio`. Com o anúncio Vendido, Pausado ou Expirado, a conversa segue aberta com faixa de aviso, e novos interessados não conseguem iniciar conversa. O vendedor tem os atalhos "Marcar como reservado/vendido" no chat |
| Q26 | Busca por texto (título, marca, modelo, marca do item) via **palavras-chave normalizadas** no documento, sem Algolia. Filtros: categoria, subcategoria, preço mín/máx, condição, raio e aceita troca. Para Motos, também marca, modelo, ano mín/máx e km máx. Ordenação: mais recentes (padrão), menor preço, mais perto |
| Q27 | ❤️ **Salvar** (lista "Salvos") e tela **Meus anúncios** com abas por estado, editar, renovar, pausar e marcar reservado/vendido. Push de "baixou o preço" fica fora da v1 |
| Q29 | O anúncio mostra o vendedor: foto, nome, cidade, "no Rolemoto desde…", motoclube (se houver), "X anúncios ativos" e link para o perfil. Tempo de resposta fica fora da v1 |
| Q30 | **Reservado** fica na vitrine com tarja. **Vendido, Pausado e Expirado** saem da vitrine na hora. Vendido fica acessível pelo link com a tarja "Vendido" por 7 dias e depois mostra "indisponível" |
| Q31 | Anúncio Vendido, Expirado ou Recusado é **apagado com as fotos 90 dias** depois. Cada pessoa pode **apagar a conversa só para si**. As fotos do chat são apagadas quando os dois lados apagarem a conversa ou depois de 1 ano sem mensagem |
| Q32 | Pushes novos: mensagem do marketplace, anúncio aprovado, anúncio recusado (com motivo), expira em 3 dias e (para admins) novo anúncio para analisar. Interruptor **"Mensagens do marketplace"** nas configurações de notificação |
| Q33 | Entregas E1 → E2 → E3, nessa ordem, atrás da chave global |

## 2. Categorias

Ficam em código (`functions/src/lib/marketplace/categorias.ts`, espelhado em `src/types/marketplace.ts`). Só um deploy muda a lista.

| Categoria (`id`) | Subcategorias | Tamanho |
|---|---|---|
| **Motos** (`motos`) | Street/Naked, Trail/Big Trail, Custom, Esportiva, Touring, Scooter, Motoneta/Cub, Off-road/Cross, Elétrica, Quadriciclo | — |
| **Capacetes** (`capacetes`) | Fechado, Articulado, Aberto/Jet, Off-road, Viseiras e peças | Sim (54–64 ou PP–XXL) |
| **Vestuário** (`vestuario`) | Jaqueta, Calça, Macacão, Luva, Bota, Capa de chuva, Segunda pele, Colete | Sim (PP–XXXL ou número 34–46) |
| **Proteção** (`protecao`) | Joelheira, Cotoveleira, Protetor de coluna, Airbag | Sim |
| **Bagagem** (`bagagem`) | Bauleto/Top case, Baú lateral, Alforje, Mala de tanque, Bolsa de garupa | — |
| **Eletrônicos** (`eletronicos`) | Intercomunicador, GPS, Suporte de celular, Câmera, Carregador USB | — |
| **Peças e acessórios** (`pecas`) | Escapamento, Pneus, Rodas, Protetor de motor/carenagem, Retrovisor, Iluminação, Manopla, Banco, Para-brisa, Slider, Outros | — |
| **Manutenção** (`manutencao`) | Óleo, Kit relação, Pastilha, Bateria, Ferramentas | — |
| **Outros** (`outros`) | Adesivos, Colecionáveis, Trava/Antifurto | — |

**Marcas no topo do seletor de Motos** (ordem fixa, o resto vem em ordem alfabética): Honda, Yamaha, Royal Enfield, Kawasaki, BMW, Triumph, Suzuki, Ducati, Harley-Davidson, KTM, Bajaj, Shineray, Haojue, Mottu, Avelloz, Voge, CFMoto.

**Proibidos** (termo de anúncio + prompt da IA): arma ou munição, droga, peça sem procedência ou com chassi/motor raspado ou adulterado, moto ou peça de origem duvidosa, réplica ou falsificação de marca, documento avulso (CRLV, placa), serviço, imóvel, animal, item sem relação com moto.

## 3. Modelo de dados

### `marketplaceanuncios/{id}`

| Campo | Tipo | Observação |
|-------|------|------------|
| `vendedorId` | string | uid |
| `estado` | enum | `em_analise \| ativo \| reservado \| vendido \| pausado \| expirado \| recusado` |
| `categoria`, `subcategoria` | string | ids da seção 2 |
| `titulo` | string | 5–80. Em Motos é gerado como "Marca Modelo Ano", com complemento opcional |
| `descricao` | string? | até 2000 |
| `preco` | number | centavos, > 0 |
| `negociavel`, `aceitaTroca`, `enviaBrasil` | boolean | |
| `condicao` | enum? | `novo \| usado_otimo \| usado_bom \| com_defeito` (não se aplica a Motos) |
| `tamanho` | string? | só nas categorias com tamanho |
| `marcaItem` | string? | texto livre, até 40 (não Motos) |
| `moto` | objeto? | só em Motos: `{ marcaId, marcaNome, modeloId?, modeloNome, ano, km, cilindrada?, cor?, documentacao: "em_dia" \| "com_debitos" \| "sem_documento", unicoDono?, revisoesConcessionaria? }` |
| `fotos` | `{ url, path, largura, altura }[]` | 1–10, `[0]` = capa |
| `cidade`, `uf` | string | |
| `lat`, `lng` | number | arredondados a ~1 km |
| `geohash` | string | precisão 5 (~5 km), para consulta por área |
| `palavras` | string[] | tokens normalizados (minúsculas, sem acento) de título, marca, modelo e marca do item |
| `moderacao` | objeto | `{ origem: "ia" \| "admin", veredito, motivo?, categoriaSugerida?, modelo?, avaliadoEm, adminId?, pendenteAdmin: boolean, motivoFila?: "ia_recusou" \| "ia_falhou" \| "denuncia" \| "edicao_recusada" }` |
| `motivoRecusa` | string? | o que o vendedor vê no estado Recusado |
| `vendidoPara` | string? | uid (opcional) |
| `qtdSalvos`, `qtdConversas` | number | contadores |
| `criadoEm`, `atualizadoEm`, `publicadoEm`, `expiraEm`, `vendidoEm?`, `apagarEm?` | timestamp | `expiraEm = publicadoEm + 30 d`; `apagarEm` = 90 d após vendido, expirado ou recusado |

Índices compostos: `(estado, geohash, publicadoEm desc)`, `(estado, categoria, publicadoEm desc)`, `(estado, enviaBrasil, publicadoEm desc)`, `(vendedorId, estado, atualizadoEm desc)`, `(moderacao.pendenteAdmin, atualizadoEm)`, `(estado, expiraEm)`. A busca por texto usa `palavras array-contains` com o primeiro termo. Os demais filtros (preço, ano, km, condição, raio exato) rodam em memória sobre a página, como no Mapa.

### `marketplaceconversas/{anuncioId}_{compradorId}`

`{ anuncioId, vendedorId, compradorId, participantes: [vendedorId, compradorId], anuncioResumo: { titulo, preco, capaUrl, estado }, ultimaMensagemTexto, ultimaMensagemEm, ultimaMensagemAutorId, naoLidaPara: string[], apagadaPara: string[], bloqueada: boolean, criadoEm }`

O id determinístico garante uma conversa por anúncio × comprador. `anuncioResumo` é atualizado quando o anúncio muda de estado ou preço.

Índices: `(participantes array-contains, ultimaMensagemEm desc)` com filtro `vendedorId == uid` (Vendendo) ou `compradorId == uid` (Comprando).

### `marketplaceconversas/{id}/mensagens/{msgId}`

`{ autorId, texto?, foto?: { url, path }, tipo: "texto" | "foto" | "sistema", criadoEm }`. O tipo `sistema` serve para avisos como "Anúncio marcado como vendido".

### `marketplacesalvos/{uid}_{anuncioId}`

`{ uid, anuncioId, criadoEm }`

### `marketplacemarcas/{id}` e `marketplacemodelos/{id}`

Marca: `{ fipeCodigo, nome, ordem, ativa }`. Modelo: `{ marcaId, fipeCodigo, nome, nomeNormalizado }`. A importação vem de `functions/src/scripts/importar-fipe-motos.ts` (Parallelum v2, `/motorcycles/brands` e `/brands/{id}/models`), roda **mensalmente** por tarefa agendada e é **idempotente** (upsert por código). Só marcas e modelos: **sem preço FIPE** (Q22). O ano é digitado.

### `marketplacecontadores/{uid}`

`{ dia: "YYYY-MM-DD", criadosNoDia, ativos }`. Atualizado em transação na criação e nas mudanças de estado.

### `config/marketplace`

`{ ativo: false, modeloIa: "<modelo pequeno com visão>", limiteDiario: 5, limiteAtivos: 30, diasExpiracao: 30 }`

## 4. Moderação por IA

**Fluxo da criação**
1. `POST /marketplace/anuncios` grava o anúncio com `estado = em_analise` (visível só para o vendedor, selo "Em análise").
2. O trigger `onDocumentCreated(marketplaceanuncios)` (ou fila de tarefa) chama a OpenAI com timeout de 25 s e uma nova tentativa.
3. **Aprovado** → `estado = ativo`, `publicadoEm`, `expiraEm`, push "Seu anúncio está no ar". Se veio `categoriaSugerida` diferente, ela é gravada em `moderacao` e o admin pode ajustar (a categoria não muda sozinha).
4. **Recusado pela IA** → continua `em_analise`, com `pendenteAdmin = true` e `motivoFila = ia_recusou`, e push para os admins. **O vendedor não sabe da recusa da IA.**
5. **IA falhou** (sem crédito, timeout, resposta inválida) → `pendenteAdmin = true`, `motivoFila = ia_falhou`, e push para os admins.
6. Admin **aprova** → Ativo. Admin **recusa** (motivo obrigatório) → `estado = recusado`, `motivoRecusa`, push com o motivo. O vendedor pode **editar e reenviar**, e volta ao passo 2, sem contar no limite diário.

**Edição de anúncio no ar (Q19).** A edição publica na hora. Se título, descrição, fotos ou categoria mudaram, a IA roda em segundo plano. Se aprovar, nada acontece. Se recusar ou falhar, o anúncio vai para a fila com `motivoFila = edicao_recusada` e **continua no ar** até o admin decidir. A recusa do admin leva o anúncio a `recusado`.

**Chamada à IA.** Saída estruturada (JSON schema):
```json
{ "veredito": "aprovado" | "recusado", "motivo": "string curta em pt-BR", "categoriaSugerida": "id | null" }
```
O prompt de sistema traz a árvore de categorias, a lista de proibidos e as regras "sem telefone/link/ofensa" e "categoria errada não é recusa". As fotos vão como URL assinada de curta duração em `detail: low`. A chave está em `defineSecret("OPENAI_API_KEY")`. Para auditoria, grava o modelo usado e o resultado, mas não o prompt inteiro. Sem a chave configurada, todo anúncio vai direto para a fila dos admins.

**Fila de admin** (`/moderacao`, aba "Marketplace"): lista `pendenteAdmin == true` mais as denúncias, do mais antigo para o mais novo. O card mostra fotos, todos os campos, vendedor, `motivoFila`, veredito e motivo da IA, e as ações **Aprovar**, **Recusar (motivo)** e, para denúncia, **Manter** ou **Tirar do ar (recusar)**.

## 5. API

Todas sob `rateLimitAutenticado` e o middleware novo `marketplaceLiberado` (`config/marketplace.ativo || usuario.admin`), exceto a leitura pública do link.

| Rota | Quem | Regras |
|------|------|--------|
| `GET /marketplace/categorias` | logado | Árvore da seção 2 |
| `GET /marketplace/marcas` | logado | Ordenadas (topo fixo + alfabética) |
| `GET /marketplace/marcas/:id/modelos?q=` | logado | Busca por prefixo normalizado |
| `POST /marketplace/fotos/upload` | logado | URLs assinadas de upload (jpeg/webp, até ~1,5 MB cada) |
| `POST /marketplace/anuncios` | logado | Valida campos por categoria, **≤ 5 criados no dia** e **≤ 30 ativos**. Cria em `em_analise` |
| `PATCH /marketplace/anuncios/:id` | vendedor | Edita. Reanálise conforme seção 4. Recusado editado volta a `em_analise` |
| `POST /marketplace/anuncios/:id/estado` | vendedor | `reservado \| ativo \| pausado \| vendido` (com `vendidoPara?`). Vendido grava a mensagem de sistema nas conversas e atualiza `anuncioResumo` |
| `POST /marketplace/anuncios/:id/renovar` | vendedor | Ativo/Reservado/Expirado → `expiraEm = agora + 30 d`. Expirado volta para Ativo, respeitando o teto de 30 ativos |
| `DELETE /marketplace/anuncios/:id` | vendedor | Apaga anúncio e fotos. As conversas ficam com "Anúncio removido" |
| `GET /marketplace/anuncios?…` | logado | Vitrine: `q, categoria, subcategoria, precoMin, precoMax, condicao, raioKm, lat, lng, aceitaTroca, marcaId, modeloId, anoMin, anoMax, kmMax, ordem, cursor`. Só `ativo` e `reservado`. Esconde vendedor bloqueado ou que bloqueou |
| `GET /marketplace/anuncios/:id` | logado | Detalhe + vendedor (Q29) + `minhaConversaId?` + `salvo` |
| `GET /marketplace/meus-anuncios?estado=` | logado | Todos os estados do próprio usuário |
| `POST/DELETE /marketplace/anuncios/:id/salvar` | logado | |
| `GET /marketplace/salvos` | logado | |
| `POST /denuncias` (existente) | logado | Novos alvos `marketplace_anuncio` e `marketplace_conversa`. O anúncio vai para a fila com `motivoFila = denuncia`, sem auto-ocultar |
| `POST /marketplace/anuncios/:id/interesse` | logado | **E2.** Cria (ou reaproveita) a conversa e envia a primeira mensagem. Recusa o próprio anúncio, estado fora de ativo/reservado, e bloqueio |
| `GET /marketplace/conversas?aba=comprando\|vendendo&cursor=` | logado | **E2** |
| `GET /marketplace/conversas/:id/mensagens?cursor=&depois=` | participante | **E2.** Marca como lida |
| `POST /marketplace/conversas/:id/mensagens` | participante | **E2.** Texto (até 1000) ou foto. Recusa conversa bloqueada |
| `DELETE /marketplace/conversas/:id` | participante | **E2.** Apaga só para si (`apagadaPara`). Uma mensagem nova faz a conversa reaparecer |
| `POST /marketplace/conversas/:id/bloquear` | participante | **E2.** Grava em `usersbloqueio` e marca `bloqueada` |
| `GET /marketplace/nao-lidas` | logado | **E2.** Selo do atalho no Início |
| `GET /publico/marketplace/:id` | público | **E3.** Dados mínimos do anúncio (sem uid do vendedor, só nome e foto). `indisponivel` fora de ativo/reservado/vendido ≤ 7 d |
| `POST /admin/marketplace/:id/decisao` | admin | `aprovar \| recusar (motivo) \| manter \| tirar_do_ar`, `categoria?` |
| `GET /admin/marketplace/fila` | admin | |

Erros em português, no padrão das rotas existentes ("Você já criou 5 anúncios hoje. Tente amanhã.").

## 6. Front

**Rotas** (`src/app/(app)/marketplace/`)
- `/marketplace`: vitrine em grade de 2 colunas (capa, preço, título, cidade · distância, tarja Reservado), busca no topo, chips de categoria, sheet de filtros, ordenação e atalhos **Vender**, **Meus anúncios**, **Salvos** e **Mensagens** (com selo).
- `/marketplace/novo` e `/marketplace/[id]/editar`: formulário em passos: (1) categoria e subcategoria; (2) fotos (câmera ou galeria, reordenar); (3) campos da categoria (Motos: marca → modelo com busca → ano, km, documentação…); (4) preço, opções e localização (GPS → cidade, ou digitada); (5) revisar e o aceite do termo de proibidos → **Publicar**. Ao terminar, mostra "Em análise — avisamos quando estiver no ar".
- `/marketplace/[id]`: carrossel de fotos, preço, título, tarjas, campos, descrição, cidade (sem mapa exato), card do vendedor, ❤️ Salvar, Compartilhar (link `/m/[id]`), Denunciar e a caixa **"Tenho interesse"** com mensagem editável e chips (E2). Para o vendedor: Editar, Marcar reservado/vendido, Pausar, Renovar.
- `/marketplace/meus-anuncios`: abas Ativos · Em análise · Pausados · Vendidos · Expirados · Recusados (com o motivo e "Editar e reenviar").
- `/marketplace/salvos`.
- `/marketplace/mensagens` (E2): abas **Comprando / Vendendo**, linha com capa do anúncio, nome da pessoa, última mensagem e não lida.
- `/marketplace/mensagens/[conversaId]` (E2): card do anúncio fixo no topo (toca para abrir), faixa quando vendido/pausado/expirado, balões e caixa de envio reaproveitados de `mensagens/components` (com botão de foto), menu ⋮ Bloquear · Denunciar · Apagar conversa, e para o vendedor os atalhos Reservado/Vendido.

**Entradas**
- `src/components/menu-inferior/itens-menu-incluir.ts`: item **"Vender um item"** → `/marketplace/novo`, visível quando liberado.
- Início: atalho **🛒 Marketplace** com selo de não lidas (`useMarketplaceNaoLidas`, polling 30 s).
- Configurações de notificação: interruptor "Mensagens do marketplace".

**Hooks**: `useVitrine` (filtros e paginação), `useAnuncio`, `useFormAnuncio` (passos, validação por categoria, compressão de fotos), `useMeusAnuncios`, `useConversasMarketplace` (polling 30 s), `useConversaMarketplace` (polling 5 s em primeiro plano).

**Moderação**: aba "Marketplace" em `src/app/(app)/moderacao/` com `CardModeracaoAnuncio`.

**Tipos**: `src/types/marketplace.ts` (anúncio, estado, categoria, conversa, mensagem, filtros).

## 7. E3 — Link mágico

- Página pública `src/app/(publico)/m/[id]/page.tsx` com `generateMetadata` (og:image = capa, og:title = título + preço, og:description = cidade). Mostra o anúncio em modo leitura e o botão "Tenho interesse" → login/cadastro (preservando o retorno para `/marketplace/[id]`) ou "Baixar o app".
- `android/app/src/main/AndroidManifest.xml`: `<data android:pathPrefix="/m/" />` no intent-filter `autoVerify`.
- iOS: incluir `/m/*` no `apple-app-site-association` servido pelo site.
- `src/lib/deep-link-nativo.ts`: mapear `/m/{id}` → `/marketplace/{id}`.
- **Nova versão do app** (versionCode/versionName) para os App Links valerem. Até lá, o link abre no navegador.

## 8. Notificações

Novos tipos em `src/types/notificacao.ts` e `lib/notificacoes.ts`:

| Tipo | Para | Texto |
|------|------|-------|
| `marketplace_mensagem` | participante | "Fulano: ainda está disponível?" (agrupa em sequência) → abre a conversa |
| `marketplace_aprovado` | vendedor | "Seu anúncio está no ar: [título]" |
| `marketplace_recusado` | vendedor | "Seu anúncio não foi aprovado: [motivo]" |
| `marketplace_expirando` | vendedor | "[título] expira em 3 dias. Toque para renovar" |
| `marketplace_analise_admin` | admins | "Anúncio para analisar: [título] ([motivoFila])" |

`marketplace_mensagem` respeita o interruptor "Mensagens do marketplace". Os demais sempre saem.

## 9. Privacidade e segurança

- Coordenada do anúncio arredondada (~1 km). O endereço nunca é pedido.
- Sem telefone ou WhatsApp no anúncio (a IA barra no texto).
- Bloqueio (`usersbloqueio`) esconde anúncios, impede iniciar conversa e corta a conversa existente.
- Página pública não expõe uid nem dados de contato do vendedor.
- Fotos do anúncio saem do Storage por URL pública só depois de aprovado. Em análise ou recusado, só o vendedor e os admins acessam (URL assinada).
- Termo de anúncio aceito no envio, com a lista de proibidos. O app é só intermediário de anúncios (aviso na tela do anúncio: "Combine pessoalmente em local público. O Rolemoto não participa da negociação nem do pagamento").
- Exclusão de conta apaga anúncios, fotos, salvos e a participação nas conversas.

## 10. Tarefas agendadas

| Tarefa | Frequência | Faz |
|--------|------------|-----|
| `marketplaceExpirar` | a cada hora | `ativo/reservado` com `expiraEm < agora` → `expirado`, `apagarEm = +90 d`. Push `marketplace_expirando` para quem expira em 3 dias (uma vez) |
| `marketplaceLimpeza` | diária | Apaga anúncios e fotos com `apagarEm < agora`. Apaga as fotos de conversas apagadas pelos dois lados ou sem mensagem há 1 ano |
| `marketplaceImportarFipe` | mensal | Upsert de marcas e modelos de motos |
| `marketplaceReprocessarIa` | a cada 15 min | Reenvia para a IA os `em_analise` sem veredito há mais de 10 min (trigger perdido) |

## 11. Critérios de teste

**E1 — Anúncios**
1. Com `config/marketplace.ativo = false`, o usuário comum não vê as entradas e as rotas devolvem 403. O admin vê e usa tudo.
2. Criar anúncio de Motos exige marca, modelo (FIPE ou "Outro"), ano, km, documentação, preço, cidade e ≥ 1 foto. Os outros itens exigem título, condição, preço, cidade e foto. Tamanho só aparece nas categorias certas.
3. O seletor de marcas mostra as marcas do topo primeiro, e a busca de modelo filtra por prefixo sem acento.
4. O sexto anúncio no dia é recusado com a mensagem certa. O 31º ativo também. Reenviar depois de recusa não conta.
5. O anúncio nasce Em análise, só o vendedor vê, e não aparece na vitrine.
6. IA aprova (ex.: capacete LS2) → vira Ativo e o vendedor recebe push.
7. IA recusa (ex.: foto de geladeira, texto com telefone) → o vendedor segue vendo "Em análise", e o anúncio aparece na fila do admin com o motivo da IA.
8. Sem chave ou com erro da OpenAI → vai para a fila com `ia_falhou`, e nada quebra para o vendedor.
9. Admin aprova → Ativo. Admin recusa → Recusado com motivo e push, e o vendedor edita e reenvia.
10. Editar título ou foto de anúncio no ar mantém o anúncio no ar. Se a IA recusar, ele entra na fila como `edicao_recusada` e o admin pode tirar do ar. Mudar só o preço não chama a IA.
11. Vitrine: busca por "cg 160" e "jaqueta" acha os certos. Os filtros de categoria, preço, condição, raio, troca e (Motos) marca, modelo, ano e km funcionam. "Envio para o Brasil" aparece fora do raio. As três ordenações funcionam.
12. Reservado aparece com tarja. Vendido, Pausado e Expirado somem da vitrine.
13. Salvar e remover dos salvos. A lista Salvos esconde o que saiu do ar, com o aviso.
14. Denúncia de anúncio vai para a fila sem ocultar.
15. Expiração em 30 dias, push 3 dias antes, renovar em 1 toque. A limpeza apaga em 90 dias.
16. O preço FIPE não aparece em nenhuma tela.
17. Celular real (skill `testar-celular`): câmera e galeria com várias fotos, reordenar, compressão, GPS → cidade, segundo plano no meio do upload.

**E2 — Chat**
18. "Tenho interesse" com o texto padrão e com chip cria a conversa, o vendedor recebe push, e o comprador cai no chat. Com a conversa já existente, o botão vira "Ver conversa".
19. Não dá para ter interesse no próprio anúncio, em anúncio fora do ar, nem com bloqueio.
20. A conversa aparece em **Comprando** para o comprador e em **Vendendo** para o vendedor, **e não** aparece em `/mensagens` (DM).
21. Texto e foto chegam ao outro lado em até ~5 s com a conversa aberta. Não lidas atualizam o selo do Início.
22. Marcar vendido pelo chat grava a mensagem de sistema, mostra a faixa em todas as conversas do anúncio e impede novos interessados.
23. Bloquear corta o envio dos dois lados. Apagar a conversa some só para quem apagou e volta com uma mensagem nova.
24. O interruptor "Mensagens do marketplace" desligado não manda push de mensagem.
25. Celular real: push com o app fechado abre a conversa certa, e foto da câmera no chat funciona.

**E3 — Link mágico**
26. `/m/[id]` no WhatsApp mostra o preview (capa, título + preço, cidade).
27. Com o app instalado (nova versão), o link abre direto no anúncio. Sem o app, abre a página pública, e "Tenho interesse" leva ao login e volta para o anúncio.
28. Anúncio em análise, recusado, pausado, expirado ou vendido há mais de 7 dias mostra "Anúncio indisponível". Vendido há até 7 dias mostra a tarja.

## 12. Fora da v1

Pagamento no app, escrow ou taxa; vitrine de loja; destaque ou impulsionamento pago; preço FIPE e selo "abaixo da FIPE"; avaliação de vendedor ou comprador; tempo médio de resposta; push de "baixou o preço"; vídeo no anúncio; áudio no chat; resposta automática por IA ao "ainda está disponível?"; busca full-text externa (Algolia/Typesense); websocket em tempo real; anúncio de serviços.
