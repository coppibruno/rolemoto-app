# SPEC 092 — Ajustes da auditoria por persona (severidade média)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-18
> **Origem:** auditoria de usabilidade por persona. Relatórios em `docs/ux-personas/relatorios/` (`00-backlog-ajustes.md` e `01` a `05`). Esta SPEC cobre os itens de **severidade média**, com as decisões do Bruno de 2026-12-18.
> **Depende de:** SPEC 091 (severidade alta), SPEC 076 (rolê ao vivo), SPEC 078 (motoclube), SPEC 080 (organizador), SPEC 085 (cards do Explorar)
> **Nota de vocabulário:** o botão central do app deixa de ser "+" e passa a se chamar **Atalhos** (SPEC 093, AB5). Onde esta SPEC diz "+", leia "menu Atalhos".
> **QA:** IDs **AM1**–**AM17**, um PR por ID

---

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Aviso do evento vai para toda a base** com o app, enquanto a base é pequena. O envio não muda. Só o texto do formulário passa a dizer isso. Rever quando a base crescer |
| Q2 | **Horário de encerramento do evento é opcional de verdade.** E quem chega depois do início ainda entra no rolê ou no evento (comboio ao vivo, ver onde os outros estão). **Sem encerramento, o evento vale até o fim do dia da abertura** |
| Q13 | **Líder de clube escolhe:** evento aberto da cidade ou do clube, e rolê aberto ou fechado. A escolha é dele |
| Q16 | **Tipos novos de evento:** "Festival / Moto fest", "Beneficente" e "Festa de clube". **Recorrência só semanal**: o encontro mensal fica fora |
| Q14 | **"Rolê" vira "Organizar rolê"** no menu Atalhos |
| Q15 | **Foto ampliada: só zoom e fechar.** Sem salvar nem compartilhar |
| Q3 | **O pedido de papel não é só para evento.** Cobre organizador de evento, fotógrafo, local e serviço. O rótulo e o lugar no Perfil refletem isso |
| Q4 | **Foto do perfil abre ampliada com zoom** ao tocar na bolinha, no próprio perfil e no de outros. O visualizador com zoom já existe (`VisualizadorFotos`, `FotoComZoom`) |
| Q5 | **Câmera e Galeria** como dois botões em foto de perfil, do passeio e do local |
| Q6 | **Hotel e concessionária entram como serviço**, não como local. Café, padaria e pousada entram como local |
| Q18 | **Push de álbum limitado a 1 por evento, por pessoa, por dia.** Os outros autores entram só na caixa de notificações e no card do Início. Os lembretes de 24 h e 2 h antes do evento não mudam |
| Q17 | **O contador de visitas dos negócios começa agora para todos**, antes do painel completo existir |
| Q19 | **Painel completo liberado, sem validade, a todos os donos de negócio que já existem** na data do deploy. Um script marca `plano.ativo = true` em cada negócio com dono, sem `ate`. Donos novos, depois disso, seguem a regra normal (admin libera) |
| Q7 | **Painel do negócio com parte paga no futuro.** Os blocos avançados já ficam **com cadeado**, restritos a assinantes. Hoje não há cobrança: o admin **libera à mão**, negócio a negócio. O mecanismo de liberação já entra agora |
| Q8 | **Foto publicada num motoclube não mostra curtir nem comentar para quem não é do clube**, no feed e em qualquer outra tela. O Bruno vê o botão hoje; a causa ainda precisa ser reproduzida (ver AM16) |
| Q9 | **Notificar a cada novo autor de álbum**, não só no primeiro |
| Q10 | **Ranking de trecho continua só entre seguidos.** Envolve velocidade, então fica assim por decisão. D5 do backlog descartado |
| Q11 | **Baixa do cupom com PIN (D4) fica fora desta SPEC**, até o Bruno decidir se vai além de "mostrar o código" |
| Q12 | Teste no **celular real** (skill `testar-celular`) antes de dar como pronto. Sobe para a main só quando o Bruno pedir |

---

## 2. Recorte

### 2.1 O que entra

| ID | Item do backlog | Resumo |
|----|-----------------|--------|
| AM1 | B8 | Texto do aviso do evento passa a dizer a verdade |
| AM2 | B9 | Encerramento opcional e entrada depois do início |
| AM3 | B6 | Líder de clube cria evento aberto |
| AM4 | B7 | Texto de entrada em rolê aberto |
| AM5 | B10 | GPS do Criar local |
| AM6 | B11 | Dono não avalia o próprio negócio |
| AM7 | B15 | Cancelar evento com aviso |
| AM8 | B16 | Mapa abre sem herdar filtro |
| AM9 | R3, R6 | Textos e lugar do pedido de papel |
| AM10 | N1, N9 | Rótulo do relâmpago e "Organizar rolê" (menu central na 093, AB5) |
| AM11 | N6, N7 | Atalho do papel no Perfil, Configurações e tema único |
| AM12 | N8 | Caixa única de mensagens |
| AM13 | K6 | Câmera, Galeria e foto de perfil ampliada |
| AM14 | K7, K8 | Categorias e encontro semanal |
| AM15 | M3 | Painel do negócio |
| AM16 | M6 | Álbum de rolê, novos autores e curtir no feed |
| AM17 | B12 | Confirmar remover álbum (resto de B12 já está no AP1) |

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| D4 baixa do cupom com PIN | Q11 |
| D5 ranking geral da região | Q10 |
| Resposta pública do dono à avaliação | Fica para quando o painel tiver plano pago |
| Push de proximidade de cupom | Precisa de limite de frequência, fora da SPEC 091 também |
| Itens já cobertos na SPEC 091: B9 (validação de campo), B13, B14, R5, K2, K5, K9, M7 | Evitar duplicar |

---

## 3. Detalhe por ID

### AM1 — Texto do aviso do evento (B8)
O formulário diz "Todos os pilotos em um raio de 40 km receberão notificação". O envio vai 24 h antes para **toda a base** com dispositivo (`envio-lembrete.ts:62`). Decisão: manter o envio.
- Texto novo: "Na véspera, os pilotos do app recebem um aviso deste evento."
- Comentário no código ao lado do envio: "Toda a base enquanto o app é pequeno (SPEC 092 Q1); rever com base maior."
**Arquivos:** `criar-evento/constants.ts:35-36`, `envio-lembrete.ts:62`.

### AM2 — Encerramento opcional e entrar depois do início (B9)
**Hoje:**
- O formulário marca "Opcional", mas barra com "Informe o horário de encerramento" (`validar-criar-evento.ts:102-103`).
- **Rolê:** quem chega atrasado já entra, e só o rolê encerrado fecha (`participacao.ts:99-102`, SPEC 076).
- **Evento:** a inscrição fecha quando `agora > (encerramento ?? abertura)` (`inscricao-evento.ts:84-87`). Sem encerramento, fecha **na hora do início**, ao contrário do que o Bruno quer.

**Regra:**
1. O horário de encerramento deixa de ser obrigatório no formulário e na API.
2. **Sem encerramento**, o evento aceita inscrição e continua visível até o **fim do dia da abertura** (23:59 no fuso do evento). Decidido pelo Bruno (Q2)
3. **Com encerramento**, vale o encerramento, como hoje.
4. Quem entra com o evento em andamento enxerga o comboio ao vivo e a posição dos outros, como no rolê.
5. A regra de "evento encerrado" fica em um único lugar e é usada por inscrição, Mapa (`mapa.test.ts` já trata `dataHoraEncerramento: null`) e cupom (`cupom-evento.ts`).
6. A mensagem de erro, se houver outra, aparece junto ao campo.

**Arquivos:** `validar-criar-evento.ts:78-174`, `inscricao-evento.ts:84-87`, `functions/src/types/evento.ts:90`, `cupom-evento.ts:30`.

### AM3 — Líder cria evento aberto (B6)
- Em `CampoMotoclubeEvento.tsx`, o líder que também tem `criarEvento` vê **Sem clube (evento aberto)**.
- `resolverClubeDoEvento` (`permissao-evento.ts:65-75`) respeita o `null` nesse caso.
- Evento aberto avisa a base como qualquer evento (AM1). Evento do clube avisa só os membros.
- **Rolê:** o líder também escolhe se o rolê é aberto ou fechado (restrito ao clube). O padrão não é imposto (Q13).
- Decidido pelo Bruno (Q13).

### AM4 — Texto de entrada em rolê aberto (B7)
- Entrou direto: "Você entrou no rolê!" e botão **Sair do rolê**. Contagem real de confirmados.
- Rolê com aprovação: "Pedido enviado" e **Cancelar pedido**.
- Tira "O organizador @Lider confirmou sua vaga" quando ninguém confirmou.
**Arquivos:** `roles/[id]/participar/constants.ts:36-38`, `BotaoCancelarPedido.tsx`.

### AM5 — GPS do Criar local (B10)
- `maximumAge` de 1 a 2 min e tempo limite maior (`useCampoEnderecoLocal.ts:18-22`).
- Mensagens separadas: timeout → "Demorou para achar o sinal. Tente de novo."; permissão negada → "Autorize a localização".

### AM6 — Dono não avalia o próprio negócio (B11)
- `avaliacao-local.ts:93` recusa quando `uid === donoId` ou `criadorId`.
- `BlocoAvaliacaoLocal.tsx` esconde "Avaliar este ponto" para o dono e troca o convite "Seja o primeiro a publicar um relato".
- Vale para serviço também. Depende do AP3 da SPEC 091 (dono automático).

### AM7 — Cancelar evento com aviso (B15)
1. Botão **Cancelar evento** no detalhe, para quem gerencia. Marca `cancelada`, como a série já faz (`serie-evento-operacao.ts:200`).
2. Push para os inscritos: "O evento X foi cancelado".
3. **Apagar** fica só para evento que nunca teve inscrito.
4. Mudar data ou horário também avisa os inscritos.
**Arquivos:** `eventos.ts:805`, `apagar-catalogo.ts:120-139`, `TelaDetalheEvento.tsx:42`, `notificacoes.ts`.

### AM8 — Mapa sem filtro herdado (B16)
- O Mapa abre com **todos os tipos ligados**, qualquer que seja a aba de origem.
- Chip ligado × desligado com contraste claro (preenchido × só contorno cinza).
- Vazio por causa do filtro mostra **Mostrar tudo**.
**Arquivo:** `src/app/(app)/mapa/`.

### AM9 — Pedido de papel (R3, R6)
**Movido para a SPEC 091 (AP5).** O pedido ganhou o nome **Publicar no app**, chips por permissão, prazo de 1 hora e segundo canal por WhatsApp. Esta SPEC não repete o texto.

### AM10 — Menu central e relâmpago (N1, N9)
**A estrutura do botão central ("Atalhos") está na SPEC 093 (AB5).** Esta SPEC mantém só o que é daqui:
- "Rolê" vira **Organizar rolê** (Q14).
- Botão ⚡ do Mapa ganha o rótulo **Relâmpago** (`TelaMapa.tsx:514-524`).
**Arquivo:** `itens-menu-incluir.ts`.

### AM11 — Perfil (N6, N7)
**Espaço de atalho do papel** logo abaixo do cartão e de "Editar perfil". É um espaço só, que mostra o que serve à pessoa:

| Quem é | O que aparece |
|--------|---------------|
| Sem papel | **Quero publicar no app** (SPEC 091, AP5) |
| Pendente | Pedido em análise, "até 1 hora" |
| Dono de local ou serviço | **Meu negócio** (antes "Meus pontos") |
| Organizador de evento | **Meus eventos** (SPEC 091, AP12) |
| Mais de um papel | Os atalhos lado a lado, no máximo três |

**Configurações** (engrenagem) fica com: SOS, aviso de relâmpago, mochilinha, motoclubes, bloqueados, instalar app, criar senha, **Aparência**, sair e excluir conta.
- **Tema:** "Aparência" fica só nas Configurações. O ícone de tema sai do cabeçalho, que hoje carrega 5 ícones em toda tela (`CabecalhoFeed.tsx`).
- **Links de admin saem do Perfil** e vão para o bloco Administração do menu Atalhos (SPEC 093, AB5).
**Arquivos:** `VisaoPerfil.tsx:52-57`, `FaixaMeusPontos.tsx`, `LinkOrganizador.tsx`, `BotaoTema.tsx`, `CabecalhoFeed.tsx`.

### AM12 — Caixa única de mensagens (N8)
- Mensagens do marketplace entram em `/mensagens`, na seção **Anúncios**.
- O contador do topo soma as duas caixas (`useMensagensNaoLidas` e `useMarketplaceNaoLidas`).
- `/marketplace/mensagens` redireciona para a seção.

### AM13 — Câmera, Galeria e foto ampliada (K6)
1. Em foto de perfil, do passeio e do local: dois botões, **Câmera** (`capture`) e **Galeria**. Sem exigir "Concluir" quando só uma foto é aceita.
2. Tocar na **bolinha da foto de perfil** abre `VisualizadorFotos` com zoom (pinça, duplo toque, roda do mouse), no próprio perfil e em `/perfil/[uid]`. Fechar com X e com voltar do Android.
3. Se a pessoa não tem foto, a bolinha com a inicial não é clicável.
4. O visualizador tem só **zoom e fechar**, sem salvar nem compartilhar (Q15).
5. Limite do WebView: a câmera só funciona com `capture`.
**Arquivos:** `FotoPerfil.tsx`, `CartaoIdentidade.tsx`, `src/components/fotos/BotaoFotoAmpliavel.tsx`, `VisualizadorFotos.tsx`, `FotoComZoom.tsx`.

### AM14 — Categorias e encontro semanal (K7, K8)
| Tipo | Novas categorias |
|------|------------------|
| Local | Café, Padaria, Pousada |
| Serviço | Hotel, Concessionária |
| Evento | **Festival / Moto fest**, **Beneficente**, **Festa de clube** (nomes confirmados pelo Bruno, Q16) |

- **Acréscimo puro:** nenhum dado existente migra.
- **Local** (`CATEGORIAS_LOCAL`, hoje `posto`, `bar_moto_point`, `restaurante_estrada`, `mirante`): afeta `tipo-local.ts`, o ícone e o rótulo em `locais/constants.ts`, o filtro do Mapa e o padrão de check-in, que hoje assume `posto` (`checkin-local.ts:157`).
- **Serviço** (`CATEGORIAS_SERVICO`): ganha `hotel` e `concessionaria`.
- **Evento** (`TipoEvento`): afeta `criar-evento/constants.ts`, a página pública do convite (`/e/[id]/constants.ts`), `avaliar/constants.ts`, o ícone de cada tipo e a leitura do flyer (SPEC 091, AP10).
- **Alinhar o tipo:** a leitura antiga devolve `moto_point_semanal` e o formulário usa `moto_point`. O encontro semanal é uma **série** (flag), não um tipo, e a leitura do flyer devolve `moto_point`.
- **Encontro semanal:** estado vazio de `/series-evento` com o botão **Criar encontro semanal** (`TelaListaSeries.tsx:85`), e o atalho no menu Atalhos (SPEC 093, AB5). **Só semanal** (Q16): a série entende só dia da semana, e o encontro mensal (por exemplo, "1º sábado do mês") **não entra**.
**Arquivos:** `functions/src/types/local.ts:114-119`, `criar-evento/constants.ts:48-61`, `ler-cartaz-instagram.ts:5-10`, `types/evento.ts:6`.

### AM15 — Painel do negócio (M3)
Parte do painel fica **com cadeado**, para assinantes. Hoje o admin libera à mão (Q7).

| Bloco | Conteúdo | Acesso |
|-------|----------|--------|
| **Básico** | Hoje, 7 e 30 dias: cupons abertos, check-ins, nota e avaliações novas | Livre para todo dono |
| **Atalhos** | Editar, Nova oferta, Ver como cliente, Compartilhar | Livre |
| **Aviso de avaliação nova** | Push "Nova avaliação no Café…" | Livre (o dono precisa saber que há avaliação) |
| 🔒 **Visitas e favoritos** | Visitas ao detalhe e favoritos, por dia | Assinante |
| 🔒 **Qual oferta rendeu mais** | Cupons abertos por oferta, comparativo entre ofertas | Assinante |
| 🔒 **Histórico** | Semanas e meses anteriores, não só os 30 dias | Assinante |
| 🔒 **Resumo semanal** | Push e tela: "12 pilotos abriram seu cupom" | Assinante |

**Por que estes ficam travados:** são os números que mostram retorno do investimento (visita, comparativo e histórico), que é o que justifica pagar. O básico fica livre porque é o mínimo para o dono ver que o app funciona.

**Liberação manual:**
0. **Donos atuais:** liberados de uma vez, para sempre, por um script na data do deploy (Q19). O script grava `liberadoPor: "migracao"`. Quem se tornar dono depois não recebe isso sozinho.
1. Campo `plano` no negócio (local ou serviço): `{ativo: boolean, liberadoPor, liberadoEm, ate?: data}`. Fica no negócio e não na pessoa, porque um dono pode ter vários.
2. Tela do admin com o interruptor **Liberar painel completo**, no detalhe do negócio (ao lado do bloco "Dono do balcão"), com validade opcional.
3. Para o dono, bloco travado mostra o cadeado, o que tem lá dentro (um exemplo borrado) e **Quero liberar**, que abre um pedido para o admin. Sem cobrança nem pagamento no app agora.
4. A API devolve os blocos travados **sem os números**, e não só escondidos na tela.
5. Quando houver cobrança, só muda quem liga o campo (admin hoje, pagamento depois). A tela e a API não mudam.
6. **Visitas ao detalhe:** contador novo, 1 por usuário e dia, gravado **desde já para todos os negócios**, mesmo antes do painel completo existir (Q17), para o histórico já existir quando o dono assinar.
7. **O histórico dos outros números já existe nos dados:** cupons abertos (`usuarioOfertaCupom`, com data e `ymd`), check-ins (`usuarioLocalCheckin`) e avaliações guardam data. O Balcão hoje só os soma por semana (`contarPorLocalDesde`), então "Histórico" e "Qual oferta rendeu mais" valem desde o primeiro dia.
8. Reaproveita o componente de gráfico e a liberação manual do painel do organizador (SPEC 091, AP13).
9. Resposta pública do dono à avaliação fica fora.

**Arquivos:** `oferta-local.ts:313-335`, `src/app/(app)/locais/[id]/balcao/**`, `notificacao-inbox.ts`, `notificacoes.ts`, `functions/src/types/local.ts`, tela admin do local.

### AM16 — Álbum de rolê, autores e curtir no feed (M6)
1. Álbum de rolê passa a gerar atividade no Início e aviso aos confirmados (`album-role.ts:56-70`), como o evento.
2. Notifica quando é o **primeiro álbum daquele fotógrafo** no evento (já existe `primeiroDoAutor`), e não só o primeiro do evento (`album-evento.ts:32-36`).
   - **Os lembretes de 24 h e 2 h antes do evento não mudam.** São outra coisa e seguem como estão.
   - **Risco de spam do álbum:** com 3 fotógrafos no mesmo evento, o mesmo inscrito receberia 3 avisos de álbum. Proposta: no máximo **1 push de álbum por evento, por pessoa, por dia**. Os outros autores entram só na caixa de notificações e no card do Início. Decidido pelo Bruno (Q18).
3. **Bug do feed (foto de motoclube):** quem não é do clube vê curtir e comentar numa foto publicada no clube, e a ação falha. **Reprodução:** conta A publica foto com a marca do motoclube; conta B (fora do clube) abre o Início.
4. **O que o código já faz:** `montarItem` (`atividade-publica.ts:378`) manda `podeInteragir = false` para foto de clube de quem não é membro, e `BarraAcoesAtividade` esconde o curtir. A API recusa com 403 (`atividades.ts:145`). Então o bug está em outro ponto. **Hipóteses a testar, nessa ordem:**
   - `estaNoClube(ctx.meuClubeId, …)` compara com **um** clube, enquanto a API usa `clubesDoUsuario` (vários). Quem está em mais de um clube fica inconsistente.
   - O item chega ao feed por outro caminho (feed público ou cache) que não passa por `montarItem`.
   - Outra tela mostra o botão sem olhar `podeInteragir`: `perfil/[uid]/fotos/[postId]`, `atividades/[id]` ou a folha de curtidas.
   - Foto agrupada (`grupo`) entre vários autores.
   Primeiro passo do PR: **teste de integração que reproduz** e só depois a correção. Regra final: nenhum caminho mostra curtir ou comentar para quem a API recusa.
5. Preferência **Fotos dos meus eventos** em notificações, para o aumento de avisos não virar ruído.
**Arquivos:** `album-role.ts:56-70`, `album-evento.ts:32-36,181-208`, `atividade-publica.ts:378-392`, `CardConteudoAtividade.tsx:88-89`, `BarraAcoesAtividade.tsx`, `atividades.ts:145,192`, `motoclube-servico.ts:266`.

### AM17 — Confirmar remover álbum (B12, resto)
Confirmação ao remover álbum de evento e de rolê. A parte da gravação (Descartar e Encerrar) está no AP1.
**Arquivos:** `BlocoAlbumEvento.tsx:155-164`, `BlocoAlbumRole.tsx`.

---

## 4. Ordem de entrega sugerida
1. **Correções pequenas:** AM1, AM4, AM5, AM6, AM8, AM17
2. **Evento:** AM2, AM3, AM7, AM14
3. **Perfil e menu:** AM9, AM10, AM11, AM13
4. **Mensagens e álbum:** AM12, AM16
5. **Painel:** AM15, depois do AP13 da SPEC 091

**Relacionada:** SPEC 094 (CP1) padroniza o compartilhar de rolê, evento, local e serviço.

## 5. Perguntas

Nenhuma pendente. A última (liberar o painel completo aos donos atuais) foi respondida em Q19.
