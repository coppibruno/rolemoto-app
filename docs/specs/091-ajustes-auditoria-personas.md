# SPEC 091 — Ajustes da auditoria por persona (severidade alta)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-18
> **Origem:** auditoria de usabilidade por persona (piloto, fotógrafo, estabelecimento, organizador) e teste no celular real. Relatórios em `docs/ux-personas/relatorios/` (`00-backlog-ajustes.md` e `01` a `05`). Esta SPEC cobre os itens de **severidade alta**, já com as decisões do Bruno de 2026-12-18.
> **Depende de:** SPEC 065 (álbum do evento), SPEC 080 (organizador), SPEC 087 (aba Fotos e permissão de fotógrafo), SPEC 085 (cards do Explorar), SPEC 089 (evento impulsionado)
> **Altera:** SPEC 065 e SPEC 087 (some a autorização de fotógrafo por evento); SPEC 080 (local passa a ter dono automático e pedido de dono)
> **Nota de vocabulário:** o botão central do app deixa de ser "+" e passa a se chamar **Atalhos** (SPEC 093, AB5). Onde esta SPEC diz "+", leia "menu Atalhos".
> **QA:** IDs **AP1**–**AP15**, um PR por ID

---

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Entrada de negócio continua com aprovação prévia.** Ninguém cria local ou serviço sem a permissão `criarLocal` / `criarServico` dada pelo admin. Não existe papel "Negócio" separado (item R2 do backlog descartado) |
| Q2 | **Quem cria local ou serviço vira dono na hora** (`donoId = uid`). O serviço já faz isso; o local passa a fazer. Sem passo extra do admin |
| Q3 | **Botão de criar no Explorar**, no topo da lista, como o "Publicar álbum" da aba Fotos: aba **Locais** mostra **Criar local** para quem tem `criarLocal`; aba **Serviços** mostra **Criar serviço** para quem tem `criarServico`. Admin vê os dois. Hoje só o admin vê "Cadastrar serviço", e só no estado vazio |
| Q4 | **Fotógrafo não precisa de autorização por evento.** Organizador aprovado com a permissão `fotografo` publica álbum em qualquer evento ou rolê aberto. Fim do `fotografoId` no evento: some a rota, a tela do admin e a checagem nas regras de álbum |
| Q5 | **Um dono por negócio.** O pedido "É o meu negócio" só aparece se o local ou serviço **não tem dono**. O admin aprova **um** pedido; ao aprovar, os outros pendentes do mesmo negócio são recusados. Se já tem dono, o botão não aparece e a API recusa |
| Q6 | **Pedido de dono exige permissão.** Só quem já é organizador aprovado com `criarLocal` / `criarServico` (negócio) ou `criarEvento` (evento) pode pedir. Coerente com Q1. O mesmo mecanismo vale para o "Este evento é seu?" (R8) |
| Q7 | **Publicar álbum:** novo item no **+** para quem tem `fotografo`. O botão **Publicar álbum** dentro de **Explorar › Fotos** continua |
| Q8 | **"Sou fotógrafo" é caminho próprio** no cadastro e no perfil, com formulário curto (nome artístico e Instagram, sem "empresa"). O dado continua em `organizador.permissoes = ["fotografo"]` |
| Q15 | **O pedido de papel se chama "Publicar no app"**, com a explicação "Fotógrafo, organizador de evento ou dono de estabelecimento". O código e a coleção continuam `organizador`; muda só a linguagem |
| Q16 | **Prazo prometido na tela: até 1 hora, a qualquer hora**, sem ressalva de horário comercial. Vale para o cartão de pendente e para o item desabilitado do +. O compromisso é da equipe: o push aos admins (`avisarAdmins`) é o que o sustenta |
| Q17 | **Depois de aprovado, a pessoa pode pedir mais permissões.** `pedeFotografo` é trocado por uma lista `pedePermissoes`. O admin aprova só o que foi pedido |
| Q18 | **Segundo canal de aprovação: WhatsApp** do Rolê Moto, **(47) 99691-3897**, ao lado do Direct do Instagram. A mensagem já vai preenchida, sem copiar e colar |
| Q20 | **A leitura do flyer usa a API da OpenAI**, com a chave do Bruno. O Gemini continua nas sugestões de eventos e locais |
| Q21 | **Limite de 10 leituras de flyer por pessoa por dia** |
| Q22 | **A regra do Sul (SC, PR, RS) continua** no cadastro de evento, porque o mapa tem essa limitação. A leitura do flyer avisa cedo quando o estado é de fora |
| Q23 | **Campo opcional "Colar a legenda do Instagram"** no Criar evento, para o app achar o link do ingresso |
| Q24 | **Flyer inteiro com fundo desfocado** em todos os espaços 16:9. Sem capa separada |
| Q25 | **Instagram no perfil público só com consentimento:** caixa **"Mostrar no meu perfil"** no "Publicar no app", **ligada por padrão**. Quem já preencheu antes continua sem mostrar até marcar a caixa. Vale para todo papel, não só fotógrafo |
| Q26 | **Contagem da página pública `/e/[id]` é feita no navegador e é aproximada.** Serve para o painel |
| Q27 | **O painel do organizador é grátis até certo ponto, com dois blocos "apenas assinantes".** O admin libera à mão, pessoa a pessoa. Não há cobrança agora. O mecanismo é o mesmo do painel do negócio (SPEC 092, AM15) |
| Q28 | **Contador de visitas dos negócios começa agora, para todos**, mesmo antes do painel completo existir |
| Q29 | **A janela de 60 dias para publicar álbum continua**, para todo fotógrafo. Só o admin publica fora dela |
| Q30 | **Dono edita o negócio, com limites:** nome 1 vez por mês; endereço e coordenada só por pedido ao admin. Vale para local e serviço |
| Q31 | **Sem "Pedir destaque".** O destaque do evento (SPEC 089) continua só do admin. Nada de botão ou fila de pedido para o organizador |
| Q19 | **"Este evento é seu?"** reaproveita o pedido de dono dos negócios: um dono por evento, só em evento vindo da fila de sugestões e ainda sem dono. O dono do evento é `organizadorId`, separado de `criadorId` |
| Q9 | **O pedido de papel pergunta o que a pessoa quer** (chips). O card do admin chega com as permissões marcadas |
| Q10 | **Perfil do fotógrafo:** aba **Álbuns** e Instagram em destaque. **Capa opcional e sem upload novo:** o card usa a capa do evento ou do rolê. Contador de aberturas por álbum, só para o dono do álbum |
| Q11 | **Painel do organizador, versão básica:** só o que o próprio sistema consegue contar, sem serviço externo. Vale a partir do deploy para os contadores novos; inscritos, convites e avaliações já têm histórico |
| Q12 | **Cupom não exige check-in.** O piloto abre o cupom e mostra o código no caixa. "Estou aqui" segue separado |
| Q13 | **Fora desta SPEC, por decisão:** feed público do Início (D1) e aba "Fim de semana" no Explorar (D2) ficam como estão |
| Q14 | Teste no **celular real** (skill `testar-celular`) antes de dar como pronto. Sobe para a main só quando o Bruno pedir |

---

## 2. Recorte

### 2.1 O que entra

| ID | Item do backlog | Resumo |
|----|-----------------|--------|
| AP1 | B1, B2 | Gravar com "durante o uso" e gravação presa à conta |
| AP2 | B3 | Menu inferior some com o teclado aberto |
| AP3 | B4 | Local com dono automático e botão de criar no Explorar |
| AP4 | B5, R9, R10 | Fim da autorização de fotógrafo por evento e textos de aprovação |
| AP5 | R1, R4 | "Sou fotógrafo" próprio e pedido com chips |
| AP6 | R7, R8 | Pedido "É o meu negócio", "Este evento é seu?" e alerta de duplicado |
| AP7 | K4 | Editar meu negócio |
| AP8 | N2 | Publicar álbum no menu Atalhos |
| AP9 | N4 | Agenda no lugar de Meus Rolês |
| AP10 | K1 | Ler o flyer e preencher o evento |
| AP11 | K3 | Depois de publicar, ir para o item criado |
| AP12 | M1 | Meus eventos (pílula "Organizo") |
| AP13 | M2 | Painel básico do organizador |
| AP14 | M4 | Perfil do fotógrafo |
| AP15 | D3 | Cupom visível e Meus cupons |

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| Papel "Negócio" sem aprovação (R2) | Q1 |
| Convite tipo "Collab" para fotógrafo (R9, parte G) | Q4 |
| Pedir destaque dentro do app (R9) | Q31: não haverá. Só o admin impulsiona (SPEC 089) |
| Feed do Início em duas camadas (D1) | Q13 |
| Aba "Tudo / Fim de semana" e raio único (D2) | Q13 |
| Painel com cliques de outros serviços, alcance, stories no Instagram | Q11: só o que o sistema capta |
| Painel do negócio (M3), destaque de negócio (M5), baixa do cupom com PIN (D4) | Severidade média ou baixa; próxima rodada |
| Upload de capa de álbum | Q10 |

---

## 3. Detalhe por ID

### AP1 — Gravação (B1, B2)

**Problema:** com a localização "durante o uso", "Iniciar gravação" joga o app para a tela inicial do Android e nada grava (2 de 2 tentativas). E a gravação guardada no aparelho é de quem a iniciou, mas a conta nova que abre depois a herda e a salva (`rolemoto.telemetria.sessao`, `rolemoto.telemetria.resumo` e `rolemoto.gravacao.estado`, sem uid e sem limpeza no logout).

**Regra:**
1. Gravar com a tela ligada usa a permissão "durante o uso". Só a gravação com a tela apagada ou em segundo plano pede "o tempo todo".
2. Antes de abrir as configurações do Android, o app mostra uma tela própria: por que pedir "o tempo todo" e qual opção tocar.
3. Se a pessoa não liberar, a gravação começa mesmo assim com o aviso "Mantenha o app aberto durante a gravação".
4. As três chaves passam a levar o uid. No logout, se há gravação pendente, o app pergunta "Salvar na sua conta ou descartar?" antes de sair. Gravação de outro uid nunca abre na conta atual.
5. Abrir uma gravação grande mostra indicador de carregamento (hoje ~8 s sem sinal; C5).
6. "Descartar" e "Encerrar e ver rota" pedem confirmação (C6).

**Arquivos:** `src/lib/telemetria/telemetria-gps.native.ts:51-52`, `estado-gravacao.ts:16`, `src/lib/auth.ts:151-157`, `TelaGravarRole.tsx:166-168`.

### AP2 — Menu e teclado (B3)

Quando o teclado está aberto, o menu inferior (com o +) não aparece. Vale para todos os formulários. **Arquivo:** `src/components/menu-inferior/`.

### AP3 — Dono automático e botão de criar (B4)

**Regra:**
1. `POST /locais` grava `donoId = uid` quando quem cria não é admin, igual ao serviço (`servicos.ts:108-112`).
2. Script único para os locais já criados por organizador sem dono: `donoId = criadorId`.
3. Depois de salvar, ir para o detalhe do negócio com o cartão "Próximo passo: crie sua primeira oferta" (ver AP11).
4. Botão **Criar local** (aba Locais) e **Criar serviço** (aba Serviços) no topo da lista do Explorar, no mesmo lugar e estilo do **Publicar álbum**. Aparece só para quem tem a permissão, e para admin.
5. O link atual "Cadastrar serviço" do estado vazio (só admin) sai, porque o botão do topo o substitui.
6. O item **Local** e **Serviço** do menu Atalhos continuam.

**Arquivos:** `functions/src/routes/locais.ts:164-168`, `ListaLocais.tsx`, `ListaServicos.tsx`, `TelaFeed.tsx`.

### AP4 — Fotógrafo sem autorização por evento (B5, R9, R10)

**Regra:**
1. Quem é organizador aprovado com `fotografo` publica em **qualquer** evento ou rolê aberto, sem autorização (Q4). A **janela de 60 dias** da SPEC 087 (Q6) **continua**, agora para todo fotógrafo; só o admin publica fora dela (Q29). O `fotografoId` deixa de existir, então não há mais exceção por evento.
2. Removem-se: `POST` e `DELETE /eventos/:id/fotografo` (`album-evento.ts`), a tela `/eventos/[id]/fotografo`, o bloco "Autorizar fotógrafo" e `possoGerenciarFotografo` (`eventos.ts:474`).
3. **Quem foi autorizado antes pelo `fotografoId` e não tem a permissão `fotografo`:** o álbum que publicou **continua no ar**. Remove quem **publicou o álbum** ou o admin (regra geral, item 6). Para publicar de novo, a pessoa pede a permissão pelo "Publicar no app" (AP5).
4. O campo `fotografoId` dos eventos antigos fica no banco e é ignorado. Um script opcional limpa.
5. **Texto da aprovação por permissão** (R10). O push e a tela do papel dizem o que foi liberado e levam ao lugar certo, e o "Use o botão + da barra de baixo" sai:

| Permissão liberada | Texto do push | Abre |
|--------------------|---------------|------|
| `fotografo` | "Você já pode publicar álbuns" | `/fotos/publicar` |
| `criarLocal` | "Seu local já pode entrar no app" | Explorar, aba Locais (botão **Criar local**, AP3) |
| `criarServico` | "Seu serviço já pode entrar no app" | Explorar, aba Serviços (botão **Criar serviço**, AP3) |
| `criarEvento` | "Você já pode criar eventos" | `/criar-evento` |
| `criarMotoclube` | "Você já pode criar um motoclube" | `/motoclubes/novo` |
| Mais de uma | Lista curta, um link por item | Tela "Publicar no app" |

6. **Quem pode remover um álbum:** o **autor do registro** (`criadoPor`) e o admin, tenha o autor o papel ou não. Ninguém mais, nem o dono do evento nem o antigo `fotografoId`. Álbuns de quem perde o papel continuam no ar (SPEC 087, Q12). A regra de `album-evento.ts:76-80` passa a checar só `criadoPor` ou admin.

**Arquivos:** `album-evento.ts:52-118`, `fotos.ts:136-196`, `organizador-servico.ts:108-112`, `TelaOrganizador.tsx:114-116`, `TelaAutorizarFotografo.tsx`.

### AP5 — "Publicar no app": fotógrafo próprio e pedido com chips (R1, R3, R4, R5, R6)

**Hoje (código):** `users.organizador` guarda **um** `status`, **uma** `empresa` (obrigatória, 2 a 60 caracteres) e a lista `permissoes`. Quem já é aprovado só consegue pedir a permissão `fotografo` (flag `pedeFotografo`); qualquer outro pedido volta 409 (`organizador-servico.ts:40-43`). Quem tem evento e depois abre um café não tem como pedir `criarLocal` pelo app.

**Regra:**
1. **Nome e lugar (Q15).** A área se chama **Publicar no app**, com a frase "Fotógrafo, organizador de evento ou dono de estabelecimento". No Perfil fica logo abaixo de "Editar perfil", com o rótulo "Quero publicar no app". A tela deixa de se chamar "Organizador". O selo público continua "Organizador · nome" para quem tem `criarEvento`.
2. **Chips do que a pessoa quer.** Um formulário só, com mais de um chip possível:

| Chip | Permissão | Campo de nome |
|------|-----------|---------------|
| Fotografar eventos | `fotografo` | Nome artístico |
| Divulgar um local (café, posto, restaurante, pousada, padaria) | `criarLocal` | Nome do negócio |
| Divulgar um serviço (oficina, loja, hotel, concessionária) | `criarServico` | Nome do negócio |
| Organizar eventos | `criarEvento` | Nome do evento ou marca |
| Criar um motoclube | `criarMotoclube` | Nome do clube |

   O nome vai para `empresa`. Fotógrafo não precisa de "empresa": o campo vira "Nome artístico". Instagram opcional.
3. **Pedir mais depois de aprovado (Q17).** `pedeFotografo` é trocado por `pedePermissoes: PermissaoOrganizador[]`, também no primeiro pedido pendente. A tela de aprovado mostra **Quero publicar também…** com os chips que ainda faltam. O dado antigo `pedeFotografo: true` é lido como `["fotografo"]`. Se todas as permissões pedidas já existem, a API continua devolvendo 409.
4. **Admin.** O card chega com as permissões marcadas conforme `pedePermissoes`. O admin aprova só o que foi pedido, ou ajusta.
5. **Prazo (Q16).** O cartão de pendente e o item desabilitado do + dizem "A equipe responde em até 1 hora" e o que a pessoa vai poder fazer. O push aos admins já existe (`avisarAdmins`).
6. **Dois canais para agilizar a aprovação (Q18):**
   - **Instagram:** como hoje, copia a mensagem e abre `@rolemotobr`.
   - **WhatsApp:** botão **Enviar no WhatsApp** que abre `https://wa.me/5547996913897?text=…` com a mensagem já preenchida. O WhatsApp aceita texto pronto, então não precisa copiar e colar. O número fica em constante em `src/lib/organizador.ts`.
   - A mensagem deixa de falar só de "organizador" e cita o nome e o que foi pedido: "Olá! Fiz meu pedido para publicar no Rolê Moto (fotógrafo · Júlia Moto Fotos) e gostaria da aprovação."
7. **Cadastro (primeiro acesso).** Nova opção **Sou fotógrafo de eventos**. "Sou organizador" vira "Tenho um negócio ou organizo eventos", com os exemplos "Café da Serra, Oficina do Zé", como link discreto abaixo de "Tenho moto" e "Sou mochilinha".
8. **Selo e título.** Quem só tem `fotografo` mostra "Fotógrafo · @insta" no selo principal, e a tela se chama "Perfil", não "Perfil do piloto".
9. **Pendente no +:** itens que a pessoa pediu aparecem desabilitados com "aguardando aprovação" (por exemplo, "Evento · aguardando aprovação").
10. **Instagram público (Q25).** O formulário ganha a caixa **Mostrar no meu perfil** (ligada por padrão) ao lado do campo Instagram. Campo novo `organizador.instagramPublico`. `organizadorPublico` só devolve o `instagram` quando a caixa está marcada. Quem já preencheu antes fica como `false` até marcar.

**Arquivos:** `primeiro-acesso/constants.ts:40-54`, `TelaOrganizador.tsx`, `LinkOrganizador.tsx`, `TagOrganizador.tsx`, `BotaoDirectOrganizador.tsx`, `src/lib/organizador.ts` (mensagem e número), `functions/src/types/organizador.ts` (`pedePermissoes`), `functions/src/lib/organizador.ts:62-78`, `organizador-servico.ts:34-73`, `CardOrganizadorAdmin.tsx:30`.

### AP6 — "É o meu negócio" e "Este evento é seu?" (R7, R8)

**Regra:**
1. Botão **É o meu negócio** no detalhe de local ou serviço **sem dono** (`donoId` vazio), para quem tem a permissão correspondente (Q6). Se a pessoa ainda não tem a permissão, o botão leva ao "Publicar no app" (AP5) com o chip já marcado.
2. Botão **Este evento é seu?** no detalhe de evento **vindo da fila de sugestões** e **sem `organizadorId`**, para quem tem `criarEvento` (Q19).
3. Se o negócio ou evento **tem dono**, o botão não aparece, e a API responde 409.
4. O pedido vai para uma fila do admin (tela nova ao lado de `/admin/organizadores`) com o item anexado. Para evento, o card mostra a prova que a sugestão já guarda: o Instagram que postou o cartaz.
5. O admin aprova **um** pedido: define `donoId` (negócio) ou `organizadorId` (evento), avisa a pessoa e recusa os demais pendentes do mesmo item. Um usuário só tem um pedido pendente por item.
6. **Evento:** `organizadorId` é separado de `criadorId` (que continua sendo o admin). `podeGerenciarEvento` passa a aceitar o `organizadorId` (`permissao-evento.ts:78-92`). A mesma regra de AB4 vale: o dono sempre gerencia o que é dele.
7. Se o dono apaga a conta ou perde a permissão, o item volta a ficar sem dono e o botão reaparece. *(proposta minha)*
8. Alerta no cadastro de local: "Já existe *Café Mirante da Serra* a 300 m. É o seu?", usando `buscarPontoProximo` (`locais.ts:108-129`). Escolher "É o meu" abre o pedido do item 4 em vez de criar duplicado. "Não é, criar novo" segue.

**Dados:** coleção nova `pedidosDono` (`tipo`: local, servico ou evento; `itemId`; `usuarioId`; `status`: pendente, aprovado ou recusado; `criadoEm`; `decididoPor`). Campo novo `organizadorId` em `eventos`.
**Arquivos:** `functions/src/routes/oferta-local.ts:85-127` (dono hoje só pelo admin), `locais.ts`, `servicos.ts`, `sugestoes-eventos.ts:45,221`, `permissao-evento.ts`, telas de detalhe.

### AP7 — Editar meu negócio (K4)

**Regra:**
1. `PUT /locais/:id` espelha `PUT /servicos/:id` e é liberado para o **dono** e o admin.
2. Tela de edição reaproveita `FormularioCriarLocal` e o de serviço em modo edição. Botão **Editar** no detalhe do negócio e no Balcão.
3. Campos editáveis: horário, fotos, facilidades, descrição, contato. ****Nome:** o dono altera, no máximo **1 vez por mês**, com registro de quem mudou e quando (`nomeAlteradoEm`). **Endereço e coordenada:** o dono **não** altera. O botão **Mudar endereço** abre um pedido ao admin (`pedidosDono`, tipo `endereco`), que aprova. Motivo: a coordenada move check-ins, avaliações, o raio do "Perto de você" e eventos que guardam o endereço (Q30). O `PUT /servicos/:id` que hoje deixa o criador editar tudo passa a seguir a mesma regra.
4. Horário ganha "repetir para todos os dias" (K5) para não custar 40 toques.

**Arquivos:** `functions/src/routes/locais.ts`, `servicos.service.ts:39` (já existe, sem uso), `TelaDetalheLocal.tsx`.

### AP8 — Publicar álbum no menu Atalhos (N2)

Item **Publicar álbum** em `itens-menu-incluir.ts`, com `permissao: "fotografo"` e `href: "/fotos/publicar"`, no bloco **Publicar** do menu Atalhos (SPEC 093, AB5), em primeiro lugar. O botão da aba Fotos do Explorar fica como está.

### AP9 — Agenda (N4)

**Regra:**
1. "Meus Rolês" vira **Agenda**: uma lista por data com rolês confirmados, rolês aguardando, eventos inscritos e ingressos. Cada linha com selo do tipo.
2. Histórico, favoritos e gravados ficam abaixo, em seções.
3. Os números repetidos (placar e contadores das abas) viram um só.
4. O vazio deixa de dizer "Nenhum comboio na garagem" e passa a "Você ainda não tem rolês marcados", com botão **Ver rolês**.
5. O Marketplace, quando liberado, **não** ocupa o lugar da Agenda no menu. Ele fica no menu Atalhos (SPEC 093, AB5), e o menu inferior é o mesmo para todos: Início · Explorar · Atalhos · Agenda · Perfil.

**Arquivos:** `src/app/(app)/meus-roles/components/TelaMeusRoles.tsx`, `ListaMeusEventos.tsx`, `ListaMeusRoles.tsx`, `meus-roles/constants.ts:79`, `MenuInferior.tsx:36-40`.

### AP10 — Ler o flyer e preencher o evento (K1, K2, B9)

**Hoje:** o organizador digita tudo que já está no flyer (~21 toques, 4 a 5 min). O leitor de cartaz que existe (`classificar-post-instagram.ts`, Gemini) foi feito para filtrar posts do Instagram na fila do admin e **não serve como está** (ver "Por que um pedido novo").

**Decisões do Bruno (Q20 a Q23):**
- A leitura usa a **API da OpenAI** (visão), com chave do próprio Bruno.
- Limite de **10 leituras por pessoa por dia**.
- A regra do **Sul** (SC, PR e RS) continua, porque o mapa tem essa limitação.
- Campo opcional **Colar a legenda do Instagram** para achar o link do ingresso.

**Regra:**
1. **Flyer como primeiro campo** do Criar evento, com o título "Tenho o flyer?".
2. **Fluxo:**
   1. A pessoa escolhe a imagem. Ela sobe para o Storage na hora (`uploadFotoCapaEvento`) e a prévia aparece.
   2. O app chama `POST /eventos/ler-flyer` com o **endereço da imagem** no Storage e a legenda opcional. A imagem **não** vai no corpo da requisição, porque `express.json()` aceita só 100 KB por padrão (`index.ts:200`).
   3. A API baixa a imagem com a credencial do servidor, converte em base64 e envia à OpenAI. Assim a imagem não precisa ser pública.
   4. A API devolve um rascunho e o formulário se preenche.
   5. No Publicar, o `useFotoFlyer.enviar` reaproveita a URL já enviada, sem subir de novo.
3. **Por que um pedido novo:** o atual manda `eEvento: false` quando o cartaz não tem data futura. O organizador já sabe que é um evento, então a leitura **preenche o que achar e deixa o resto vazio**. A estrutura da resposta é a mesma de `CartazInstagram`.
4. **O que a leitura preenche (todos marcados "confira"):**

| Da leitura | Do formulário |
|------------|---------------|
| `titulo` | Nome |
| `abertura` | Data e hora de abertura |
| `encerramento` | Data e hora de encerramento (opcional) |
| `tipo` | Tipo |
| `acesso` | Grátis ou ingresso |
| `lugar` e `cidade` | **Busca de endereço**: preenche o texto, mas **não** define a coordenada |
| `linkIngresso` | Só se a legenda foi colada (o link na bio não conta) |
| Atrações e informações | Não lê nesta versão |

5. **Endereço:** a pessoa confirma a sugestão da lista, como hoje. O formulário continua exigindo coordenada válida (`coordsValidas`), então a leitura nunca grava local sozinha.
6. **Fora do Sul:** se a leitura devolve um estado fora de SC, PR ou RS, a tela mostra o aviso do `ERRO_FORA_DO_SUL` logo depois da leitura, em vez de só na hora de publicar.
7. **Limites herdados do leitor de posts que não valem aqui:** o corte de 7 dias no encerramento e a lista fixa de 4 tipos. O novo pedido usa os tipos do formulário, incluindo os da SPEC 092 (AM14).
8. **Falhas:** leitura que falha, estoura a cota ou passa de 20 s abre o formulário vazio com "Não consegui ler o flyer. Preencha à mão." O fluxo atual continua funcionando.
9. **Limite diário (Q21):** 10 leituras por pessoa por dia, contadas por uid e data (`leiturasFlyer/{uid}_{yyyy-mm-dd}`, com incremento atômico). Ao passar, a API responde 429 e a tela diz "Você usou as 10 leituras de hoje. Preencha à mão." Só falhas de leitura que chegaram à OpenAI contam. Falha de rede antes disso não conta.
10. **Quem usa:** quem tem `criarEvento`, líder de clube e admin.
11. **Nada é publicado sem a pessoa tocar em Publicar.**
12. **Flyer inteiro (K2, Q24):** em todos os espaços de proporção 16:9 (prévia do formulário, topo do evento, cards do Explorar e do Início e arte de story) a imagem aparece **inteira, sobre um fundo desfocado da própria imagem** (`object-fit: contain`). O texto da dica passa a "Pode ser o flyer do Instagram". Não há capa separada.
13. **Encerramento opcional** (B9, SPEC 092 AM2).
14. **Imagens soltas:** quem escolhe um flyer e desiste deixa um arquivo no Storage. Uma limpeza periódica remove uploads de flyer sem evento depois de 7 dias.
15. **Medição:** registrar no log, por leitura, o tempo, o resultado e quais campos a pessoa corrigiu antes de publicar, para saber se vale manter.

**Meta:** de ~21 toques e 4 a 5 min para ~9 toques e ~1 min.

**Chave da API (OpenAI):**
- Variável `OPENAI_API_KEY` em `functions/.env` (o arquivo é ignorado pelo git, `functions/.gitignore:11`) e uma linha de exemplo, sem valor, em `functions/.env.example`.
- Variável opcional `OPENAI_MODEL` para trocar o modelo sem novo deploy de código. O padrão é um modelo de visão de custo baixo, a confirmar na hora de implementar contra a documentação da OpenAI.
- Sem a chave, a rota responde que a leitura está indisponível e o formulário abre vazio (item 8).
- Chamada por `fetch` direto, com `AbortSignal.timeout(20000)`, sem pacote novo, igual ao padrão do Gemini. A resposta usa saída estruturada (JSON) para o texto vir no formato do rascunho.
- O Gemini continua nas outras rotinas (sugestões de eventos e locais). São dois provedores, cada um com a sua chave.

**Arquivos:** `functions/src/lib/sugestoes-evento/ler-cartaz-instagram.ts` (validação reaproveitada), nova `functions/src/lib/ler-flyer-evento.ts` (chamada à OpenAI), `functions/src/routes/eventos.ts` (rota nova), `functions/.env.example`, `useFotoFlyer.ts`, `FormularioCriarEvento.tsx:164`, `FotoFlyer.tsx:39`, `HeroEvento.tsx`, `EventoCard`, `useCompartilharImagemEvento.ts`, `validar-criar-evento.ts`.

### AP11 — Depois de publicar, ir para o item criado (K3)

| Criou | Vai para |
|-------|----------|
| Evento | `/eventos/<id>`, com a folha "Evento no ar! Compartilhar no story · Convidar amigos" |
| Local ou serviço | Detalhe do negócio, com o cartão "Próximo passo: crie sua primeira oferta" |
| Álbum | O evento (`?album=1`) |

Junto, limpar a posição de rolagem e a aba do Explorar guardadas quando a conta troca (B13).
**Arquivos:** `useFormularioCriarEvento.ts:251-253`, `useFormularioCriarLocal.ts:130`, `TelaPublicarAlbum.tsx:70-75`, `src/lib/retorno-tela.ts`.

### AP12 — Meus eventos (M1)

**Regra:**
1. Rota nova `GET /meus-roles/eventos-organizados`. O repositório de eventos **não tem** consulta por criador (o de rolês tem `listarPorCriador`), então ganha:
   - `listarPorCriador(uid)`, com índice em `criadorId`;
   - `listarPorOrganizador(uid)`, para o `organizadorId` do AP6;
   - as séries do clube que a pessoa lidera (`listarPorSerie`).
2. **Uma série aparece em uma linha só**, com a próxima data, e não uma linha por semana.
3. Cada linha mostra nome, data, número de inscritos (`contarPorEventos`) e o atalho **Ver painel** (AP13). Evento cancelado aparece com o selo "Cancelado" (SPEC 092, AM7), não some.
4. Em Agenda (AP9), a pílula **Organizo** aparece só para quem tem papel. Mostra próximos, encontros semanais e passados. Vazio: botão **Criar evento**.
5. Sem inscrição automática do criador no evento.
6. No detalhe do evento, quem gerencia vê a barra "Você organiza · Editar · Compartilhar · Convidar" no topo e **não** vê "Inscreva-se" (K9).

**Arquivos:** `functions/src/routes/meus-roles.ts:272`, `evento.repository.ts`, `TelaDetalheEvento.tsx:95-112`, `BlocoPresencasEvento.tsx:40`.

### AP13 — Painel do organizador (M2)

Tela por evento, só para quem gerencia, a partir da barra do AP12. Mostra **só o que o sistema capta sozinho**, sem serviço externo.

| Número | Fonte | Histórico | Acesso |
|--------|-------|-----------|--------|
| Inscritos, total e por dia | `usersevento.createdAt` | Sempre | Livre |
| Pendentes de aprovação (evento fechado) | Já existe | Sempre | Livre |
| Convites enviados | Coleção de convites | Sempre | Livre |
| Convites aceitos | **Derivado:** convidado que depois virou inscrito | Sempre | Livre |
| Avaliações e nota | Já existe | Sempre | Livre |
| Álbuns publicados | `eventos.albuns` | Sempre | Livre |
| Visualizações no app, total | Contador novo | Do deploy | Livre |
| 🔒 **Gráfico por dia e funil** (visualizações → inscritos, com a porcentagem) | Contador novo | Do deploy | Apenas assinantes |
| 🔒 **Origem do público:** aberturas do link `/e/[id]`, cliques em "Comprar ingresso" e compartilhamentos | Contador novo | Do deploy | Apenas assinantes |

**Contagem (Q26):**
1. Um documento por dia, `eventos/{id}/metricas/{yyyy-mm-dd}`, com `FieldValue.increment`. Rota `POST /eventos/:id/metrica` com tipo fixo: `visualizacao`, `link`, `ingresso`, `compartilhou`.
2. **Quem está logado:** 1 contagem por pessoa, tipo e dia. A API grava um documento de controle com id `uid_tipo_evento_dia` e só incrementa se ele ainda não existia (cerca de 2 escritas por contagem).
3. **Quem não está logado** (página pública): contado no navegador, com um identificador no `localStorage` por dia. É **aproximado** e a tela avisa isso.
4. **Rastreadores de prévia** (WhatsApp, Instagram) não contam: a página pública é renderizada no servidor e a contagem só acontece **depois** que o navegador carrega.
5. **Não conta** a visualização de quem gerencia o evento.
6. **Clique no ingresso:** aviso por `sendBeacon` no toque, antes de abrir o site externo (`BlocoDataEvento.tsx:71`).
7. **Compartilhamento:** conta quando conclui (`useCompartilharImagemEvento` já distingue "compartilhado" e "salvo").
8. Estado honesto nos números de contador novo: "Contando desde {data do deploy}".
9. **Convites aceitos** pedem uma consulta por evento no repositório de convites, que hoje só tem `presentes` e `criar`.

**Blocos "Apenas assinantes" (Q27):**
- O bloco travado mostra o cadeado, um exemplo borrado e o texto **Apenas assinantes**, com o botão **Quero liberar**, que avisa os admins.
- A API devolve os blocos travados **sem os números**, e não só escondidos na tela.
- **Liberação manual pelo admin**, pessoa a pessoa: campo `organizador.plano = {ativo, liberadoPor, liberadoEm, ate?}`, com um interruptor **Painel completo** no card do admin (`CardOrganizadorAdmin`), com validade opcional.
- Sem cobrança agora. Quando houver, só muda quem liga o campo.
- **O mecanismo é o mesmo do painel do negócio** (SPEC 092, AM15): um tipo `Liberacao` compartilhado e uma tela de admin que lista quem tem painel completo, por pessoa e por negócio.
- O mesmo componente de gráfico e cartões serve aos dois painéis.

**Arquivos:** `eventos.ts`, nova rota de métricas, `BlocoDataEvento.tsx`, `useCompartilharImagemEvento.ts`, `src/app/(publico)/e/[id]/components/`, `convite-evento.repository.ts`, `CardOrganizadorAdmin.tsx`, `functions/src/types/organizador.ts`.

### AP14 — Perfil do fotógrafo (M4, M7)

**Regra:**
1. Perfil público de quem tem `fotografo`: aba **Álbuns** com a grade de álbuns (capa do evento ou do rolê, nome, data) e o **Instagram** em destaque, com link, quando a caixa "Mostrar no meu perfil" está marcada (Q25).
2. **Instagram em todo perfil de organizador** (negócio, evento, fotógrafo) que marcou a caixa, ao lado do selo (`TagOrganizador`).
3. **Capa sem upload:** usa sempre a capa do evento ou do rolê (Q10).
4. **Os álbuns hoje moram dentro do evento ou do rolê**, num array (`eventos.albuns`, `roles.albuns`), e o Firestore não busca "todos os álbuns do autor X" dentro de um array de objetos. Solução: coleção de apoio `albuns`, um documento por álbum (`autorId`, `eventoId` ou `roleId`, `url`, `createdAt`), gravada ao publicar e apagada ao remover. Os álbuns já publicados entram por um **script de preenchimento**.
5. **Contador de aberturas:** o card e o botão "Acessar" passam a abrir `/a/<albumId>`, que soma 1 e redireciona para o link externo. Robôs que se identificam como tal não somam. O número aparece **só para o autor**: "seus álbuns foram abertos 132 vezes esta semana".
6. O aviso a cada novo autor no evento está na SPEC 092 (AM16).

**Arquivos:** `CartaoPiloto.tsx`, `TagOrganizador.tsx`, `AbasConteudoPerfil.tsx`, `functions/src/lib/organizador.ts:168-177` (`organizadorPublico`), `AlbumCard.tsx:58-68`, `album-evento.ts`, `album-role.ts`, nova rota `/a/[id]`, script de preenchimento.

### AP15 — Cupom visível e Meus cupons (D3)

**Hoje:** o card de local e o de serviço já têm selo de parceiro e faixa da oferta (`LocalCard.tsx:90,137`, `ServicoCard.tsx`) e o detalhe já lista as ofertas (`BlocoOfertasLocal.tsx`). Faltam o Mapa, a linha-resumo no detalhe e a tela de cupons.

**Regra:**
1. **Mapa:** selo e faixa da oferta **só no card de prévia** (`CardPreviaMapa.tsx`), sem mexer no pino. A API do mapa passa a devolver `ofertaVigente`.
2. **Detalhe do local:** linha no topo "Tem desconto para piloto" com o rótulo da oferta (ex.: "10% no café").
3. **Meus cupons:** pílula **Cupons** na Agenda (AP9), com duas abas:
   - **Disponíveis:** ofertas no ar agora em locais e serviços, das mais perto para as mais longe. Tocar abre o cupom com o código.
   - **Já abri:** histórico de todos os cupons abertos, **sem limite de data**, do mais recente para o mais antigo, com rolagem contínua (20 por vez). Filtros: busca por nome do negócio e chips Tudo, 30 dias, 6 meses.
4. **"Abri", não "usei":** sem baixa com PIN (Q11), o app não sabe se o cupom foi usado no caixa. O rótulo é "Já abri".
5. **Histórico não quebra:** ao abrir, o cupom grava uma cópia do título, do rótulo e do nome do negócio. Cupons antigos mostram o que ainda existir e, se a oferta sumiu, "Oferta encerrada". Cupom de oferta que acabou fica no histórico, sem reabrir o código.
6. Cupom de **evento** não entra nesta tela agora.
7. Repositório de cupons ganha `listarPorUsuario` (paginado, com índice em `usuarioId` e data).
8. Push ao chegar num local parceiro: **fora desta rodada**.
9. O cupom **não exige check-in** (Q12). Nenhuma checagem de distância.

**Arquivos:** `CardPreviaMapa.tsx`, `functions/src/lib/catalogo-local.ts`, `BlocoOfertasLocal.tsx`, `oferta-local.ts:263-311`, `usuario-oferta-cupom.repository.ts`, `TelaMeusRoles` (Agenda), `functions/src/types/oferta-local.ts`.

---

## 4. Ordem de entrega sugerida

1. **Falhas:** AP1, AP2, AP3
2. **Fotógrafo:** AP4, AP8, AP5 (parte fotógrafo), AP14
3. **Negócio:** AP6, AP7, AP11, AP15
4. **Organizador:** AP10, AP12, AP13
5. **Agenda:** AP9

**Relacionada:** SPEC 094 (CP1) concentra o botão e a contagem de compartilhamentos usados no AP13.

## 5. Perguntas em aberto

1. **Aceite de convites no painel** (AP13): resolvido, o aceite é derivado (convidado que virou inscrito).

Nenhuma pergunta pendente.
